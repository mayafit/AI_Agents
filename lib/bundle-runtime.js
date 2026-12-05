'use strict';
/**
 * The offline runtime acquired into the bundle (Story 39.1 AC2, FR282, P5-11.6).
 *
 * Story 36.2 produced the runtime by hand and wrote down the procedure in
 * `docs/on-prem-runtime.md`. This module turns that procedure into a step of
 * `bundle build`: for each target platform it downloads uv and a
 * python-build-standalone CPython 3.11, verifies each archive against a
 * SHA-256 pinned here, and extracts it into the bundle under uv's own managed
 * layout so that `python-preference = "only-managed"` finds it.
 *
 * Why the interpreter is downloaded directly rather than through
 * `uv python install`: the bundle carries BOTH platforms, and a build host can
 * only install its own. Downloading the published archive by URL makes the step
 * host-independent and gives the manifest something to verify (AC2 requires a
 * recorded URL, version and SHA-256; `uv python install` exposes none of them).
 * The directory name below is uv's managed-interpreter naming, so uv discovers
 * a hand-extracted interpreter exactly as it would one it installed itself.
 *
 * The pins are release artefacts, so their hashes never change; a hash mismatch
 * means the download was corrupted or the artefact was replaced, and either way
 * the build must stop rather than bundle an unverified interpreter.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

/** Platform keys, the same ones `scripts/build-wheelhouse.py` uses (D4). */
const PLATFORMS = Object.freeze(['linux-x64', 'win-x64']);

const UV_VERSION = '0.13.8';
const CPYTHON_VERSION = '3.11.18';
/** python-build-standalone release tag the CPython archives come from. */
const CPYTHON_RELEASE = '20261110';

const UV_BASE = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}`;
const CPYTHON_BASE = `https://github.com/astral-sh/python-build-standalone/releases/download/${CPYTHON_RELEASE}`;

/**
 * The pinned runtime artefacts. `dir` is the folder the archive is extracted
 * into, relative to `<runtime>/<platform>/`; for CPython it is uv's managed
 * naming, which is what makes the interpreter discoverable.
 */
const RUNTIME_PINS = Object.freeze({
  'linux-x64': Object.freeze({
    uv: Object.freeze({
      item: 'uv',
      version: UV_VERSION,
      archive: 'uv-x86_64-unknown-linux-gnu.tar.gz',
      url: `${UV_BASE}/uv-x86_64-unknown-linux-gnu.tar.gz`,
      sha256: '5acfd9177cfecf0bf87578f059728215ccc884388988f55f7a65041b57387d91',
      kind: 'tar.gz',
      dir: 'bin',
      strip: 1,
      binary: 'uv',
    }),
    cpython: Object.freeze({
      item: 'cpython',
      version: CPYTHON_VERSION,
      release: CPYTHON_RELEASE,
      archive: `cpython-${CPYTHON_VERSION}+${CPYTHON_RELEASE}-x86_64-unknown-linux-gnu-install_only.tar.gz`,
      url: `${CPYTHON_BASE}/cpython-${CPYTHON_VERSION}+${CPYTHON_RELEASE}-x86_64-unknown-linux-gnu-install_only.tar.gz`,
      sha256: 'ac0b758b6ae4ba1cb87f7091eb6bb17c9a383a9bcdb5c18493cdd4f34e35ae8c',
      kind: 'tar.gz',
      dir: `python/cpython-${CPYTHON_VERSION}-linux-x86_64-gnu`,
      strip: 1,
      binary: 'bin/python3.11',
    }),
  }),
  'win-x64': Object.freeze({
    uv: Object.freeze({
      item: 'uv',
      version: UV_VERSION,
      archive: 'uv-x86_64-pc-windows-msvc.zip',
      url: `${UV_BASE}/uv-x86_64-pc-windows-msvc.zip`,
      sha256: '529e78a9cec6cd7e3e014f7ecd8bda0c113969d4ed0f2efeedb85c30943325b8',
      kind: 'zip',
      dir: 'bin',
      strip: 0,
      binary: 'uv.exe',
    }),
    cpython: Object.freeze({
      item: 'cpython',
      version: CPYTHON_VERSION,
      release: CPYTHON_RELEASE,
      archive: `cpython-${CPYTHON_VERSION}+${CPYTHON_RELEASE}-x86_64-pc-windows-msvc-install_only.tar.gz`,
      url: `${CPYTHON_BASE}/cpython-${CPYTHON_VERSION}+${CPYTHON_RELEASE}-x86_64-pc-windows-msvc-install_only.tar.gz`,
      sha256: '5ca7e23bbcc8933a75f4ae9c3a5e5d1ffae5fd143aec9a9d77cf5124cc6e0eef',
      kind: 'tar.gz',
      dir: `python/cpython-${CPYTHON_VERSION}-windows-x86_64-none`,
      strip: 1,
      binary: 'python.exe',
    }),
  }),
});

/** The platform this build host runs on, or '' when it is neither target. */
function hostPlatform() {
  if (process.arch !== 'x64') return '';
  if (process.platform === 'linux') return 'linux-x64';
  if (process.platform === 'win32') return 'win-x64';
  return '';
}

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/**
 * Download `url` to `dest`. Separated so tests can hand the acquisition step a
 * local fixture instead of reaching the network; the real one is curl, which is
 * present on every platform the builder supports and follows redirects to the
 * release CDN.
 */
function downloadFile(url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = spawnSync('curl', ['-sS', '--fail', '--location', '--max-time', '600', '--output', dest, url], {
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (r.error) throw new Error(`download ${url}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`download ${url} failed (curl exit ${r.status}): ${(r.stderr || '').trim()}`);
}

/**
 * Extract `archive` into `dest`.
 *
 * `.tar.gz` goes through `tar` everywhere. `.zip` goes through `tar` too where
 * it is bsdtar (Windows 10+, macOS), and falls back to `unzip` on hosts whose
 * `tar` is GNU tar and cannot read a zip. A host with neither fails with a
 * message naming both, because a silent partial extraction would produce a
 * bundle that looks complete and is not.
 */
function extractArchive(archive, dest, kind, strip) {
  const abs = path.resolve(archive);
  const out = path.resolve(dest);
  fs.mkdirSync(out, { recursive: true });
  // GNU tar reads `host:path` in the `-f` argument as a REMOTE archive, so an
  // absolute Windows path fails with "Cannot connect to C: resolve failed".
  // That is not hypothetical: `bundle build --platform win-x64` could not run
  // on Windows at all until this, and CI never saw it because CI builds on
  // Linux. Naming the archive RELATIVE to its own directory has no colon in
  // it, needs no flag, and works the same with GNU tar, bsdtar and Windows'
  // own tar.exe. `-C` takes a directory and is never parsed that way, so it
  // stays absolute.
  const name = path.basename(abs);
  // `-C <windows path>` is mangled the same way by GNU tar under MSYS, so the
  // destination is not passed as an argument at all: tar runs WITH the
  // destination as its working directory and names the archive relative to it.
  // Neither argument then contains a colon or a backslash. A relative name is
  // only possible when both sit on one drive, so the absolute form is kept as
  // the fallback for the case where they do not.
  const rel = path.relative(out, abs);
  let staged = null;
  let local;
  if (rel && !path.isAbsolute(rel) && !/^[A-Za-z]:/.test(rel)) {
    local = { cwd: out, archive: rel.split(path.sep).join('/') };
  } else {
    // Different drives (the download cache under %TEMP% on C:, the bundle on
    // D:), so no relative name exists. Stage a copy inside the destination
    // and extract that, rather than hand tar a path it will mangle. The copy
    // is removed in the `finally` below, success or not.
    staged = path.join(out, `.extract-${process.pid}-${name}`);
    fs.copyFileSync(abs, staged);
    local = { cwd: out, archive: path.basename(staged) };
  }

  const attempts = [];
  if (kind === 'tar.gz') {
    attempts.push(['tar', ['-xzf', local.archive, ...(strip ? ['--strip-components', String(strip)] : [])]]);
  } else if (kind === 'zip') {
    // Neither extractor below implements --strip-components for zip, so a pin
    // that asked for one would be silently ignored and the layout would be
    // wrong in a way nothing downstream checks. Refuse instead.
    if (strip) throw new Error(`zip archives cannot strip leading components (${name} asks for ${strip})`);
    attempts.push(['tar', ['-xf', local.archive]]);
    attempts.push(['unzip', ['-q', '-o', local.archive]]);
  } else {
    throw new Error(`unknown archive kind ${JSON.stringify(kind)} for ${archive}`);
  }
  const failures = [];
  try {
    for (const [cmd, args] of attempts) {
      const r = spawnSync(cmd, args, { cwd: local.cwd, encoding: 'utf8', shell: false, windowsHide: true });
      if (!r.error && r.status === 0) return;
      failures.push(`${cmd}: ${r.error ? r.error.message : `exit ${r.status} ${(r.stderr || '').trim()}`}`);
    }
  } finally {
    // The staged copy must never survive: it sits INSIDE the bundle, where the
    // manifest is a bijection with the tree, so a leftover would fail `bundle
    // verify` as a stray file — on the success path too.
    if (staged) { try { fs.rmSync(staged, { force: true }); } catch { /* best effort */ } }
  }
  throw new Error(`could not extract ${name} into ${out}\n  ${failures.join('\n  ')}`);
}

/**
 * Acquire the runtime for `platforms` into `<out>/runtime/<platform>/`.
 *
 * Returns one record per artefact for the manifest. `fetch` and `extract` are
 * injection points: the tests drive the whole step from local fixtures, so the
 * verification and layout logic is covered without downloading 200 MB.
 */
function acquireRuntime({
  out,
  platforms = PLATFORMS,
  cacheDir,
  log = () => {},
  fetch = downloadFile,
  extract = extractArchive,
  pins = RUNTIME_PINS,
} = {}) {
  for (const p of platforms) {
    if (!pins[p]) throw new Error(`unknown runtime platform ${JSON.stringify(p)}; known: ${Object.keys(pins).sort().join(', ')}`);
  }
  const cache = cacheDir || fs.mkdtempSync(path.join(os.tmpdir(), 'ma-runtime-'));
  const temporary = !cacheDir;
  const records = [];
  try {
    for (const platform of [...platforms].sort()) {
      for (const key of ['uv', 'cpython']) {
        const pin = pins[platform][key];
        const archive = path.join(cache, platform, pin.archive);
        if (!fs.existsSync(archive)) {
          log(`runtime ${platform} ${key}: ${pin.url}`);
          fetch(pin.url, archive);
        } else {
          log(`runtime ${platform} ${key}: cached ${pin.archive}`);
        }
        const actual = sha256File(archive);
        if (actual !== pin.sha256) {
          throw new Error(
            `runtime ${platform} ${key}: SHA-256 mismatch for ${pin.archive}\n` +
              `  expected ${pin.sha256}\n  actual   ${actual}\n` +
              '  the download was corrupted or the published artefact changed; the build will not bundle it'
          );
        }
        const dest = path.join(out, 'runtime', platform, ...pin.dir.split('/'));
        extract(archive, dest, pin.kind, pin.strip);
        records.push({
          platform,
          item: pin.item,
          version: pin.version,
          ...(pin.release ? { release: pin.release } : {}),
          archive: pin.archive,
          url: pin.url,
          sha256: pin.sha256,
          path: `runtime/${platform}/${pin.dir}`,
          binary: `runtime/${platform}/${pin.dir}/${pin.binary}`,
        });
      }
    }
    return records;
  } finally {
    if (temporary) {
      try { fs.rmSync(cache, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
    }
  }
}

/**
 * The uv the bundle just acquired for the host platform, or '' when the host is
 * not one of the bundled platforms.
 *
 * The build's own wheelhouse step runs through this rather than whatever `uv`
 * happens to be on PATH: the bundle pins a uv version, and resolving the
 * wheelhouse with a different one would mean the bundle was assembled by a tool
 * it does not itself carry. It also means the build needs no uv installed.
 */
function bundledUv(out, platform = hostPlatform()) {
  if (!platform || !RUNTIME_PINS[platform]) return '';
  const pin = RUNTIME_PINS[platform].uv;
  const binary = path.join(out, 'runtime', platform, ...pin.dir.split('/'), ...pin.binary.split('/'));
  return fs.existsSync(binary) ? binary : '';
}

/**
 * Run the bundled interpreter for the host platform and return its version.
 *
 * A download that verified and extracted can still be the wrong thing; this
 * turns "the bytes matched" into "the interpreter runs and reports 3.11.18".
 * It can only check the host's own platform, so the other one stays evidenced
 * by its SHA-256 alone, and the caller records which was which.
 */
function checkHostInterpreter(out, platform = hostPlatform()) {
  if (!platform) return { checked: false, reason: `build host ${process.platform}-${process.arch} is neither target platform` };
  const pin = RUNTIME_PINS[platform].cpython;
  const binary = path.join(out, 'runtime', platform, ...pin.dir.split('/'), ...pin.binary.split('/'));
  if (!fs.existsSync(binary)) return { checked: false, reason: `no interpreter at ${binary}` };
  const r = spawnSync(binary, ['-c', 'import sys; print(".".join(map(str, sys.version_info[:3])))'], {
    encoding: 'utf8', shell: false, windowsHide: true,
  });
  if (r.error || r.status !== 0) {
    throw new Error(`bundled ${platform} interpreter did not run: ${r.error ? r.error.message : (r.stderr || '').trim()}`);
  }
  const reported = (r.stdout || '').trim();
  if (reported !== pin.version) {
    throw new Error(`bundled ${platform} interpreter reports ${reported}, expected ${pin.version}`);
  }
  return { checked: true, platform, version: reported };
}

module.exports = {
  PLATFORMS, RUNTIME_PINS, UV_VERSION, CPYTHON_VERSION, CPYTHON_RELEASE,
  hostPlatform, sha256File, downloadFile, extractArchive,
  acquireRuntime, checkHostInterpreter, bundledUv,
};
