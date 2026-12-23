'use strict';
/**
 * The offline runtime acquired into the bundle (Story 39.1 AC2, FR282, P5-11.6).
 *
 * Story 36.2 produced the runtime by hand and wrote down the procedure in
 * `docs/on-prem-runtime.md`. This module turns that procedure into a step of
 * `bundle build`: for each target platform it downloads uv, verifies the
 * archive against a SHA-256 pinned here, and extracts it into the bundle.
 *
 * It downloaded a python-build-standalone CPython 3.11 as well until Story
 * 39.11 (2026-12-14). It must not: npm strips symbolic links from a published
 * tarball, a CPython contains over a thousand of them, and `4.0.0-beta.2`
 * reached customers with every one missing. The interpreter is now the
 * customer's - see `readPythonSupport` - and `findPython` below is what checks for
 * it. uv is downloaded by URL rather than installed, which keeps the step
 * host-independent (the bundle carries BOTH platforms, and a build host can
 * only install its own) and gives the manifest a URL, version and SHA-256 to
 * record.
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

/**
 * The Python the customer must provide (Story 39.11, FR282 as amended
 * 2026-12-14).
 *
 * The bundle NO LONGER SHIPS AN INTERPRETER. It shipped one until
 * `4.0.0-beta.2`, and that package could not be installed from npm at all: npm
 * strips symbolic links from a published tarball (one inside a tarball can
 * point outside the package, so it refuses to carry them), and a
 * python-build-standalone CPython contains 1,049 of them. The published
 * `4.0.0-beta.2` arrived with every one of them missing and `v7 install`
 * refused at bundle verification. uv and the wheelhouse contain none, which is
 * why they still ship.
 *
 * Which minors are acceptable is NOT a constant here (Story 39.14). It is read
 * from the wheelhouse manifest the bundle carries, by `readPythonSupport`
 * below, because the wheels are what actually decide it: `pyyaml`, `tiktoken`,
 * `regex`, `markupsafe` and `charset_normalizer` are compiled, so an
 * interpreter the wheelhouse was not built for cannot use them and there is no
 * network to fall back to. A constant here and a list in
 * `scripts/build-wheelhouse.py` would drift, and the failure mode is a build
 * that gains a minor while the installer keeps refusing it.
 *
 * It is still matched by MINOR, never by patch: any 3.11.x will do.
 */

/**
 * The Python minors a built runtime supports, from its wheelhouse manifest.
 *
 * @param {string} runtimeDir a `runtime/<platform>` folder, bundled or installed
 * @returns {{versions: string[], requirement: string, schema: number}}
 * @throws when the manifest is missing or does not declare the set — a bundle
 *   that cannot say which interpreters it supports must not be installed from,
 *   and guessing `3.11` here is the drift this function exists to prevent.
 */
function readPythonSupport(runtimeDir) {
  const file = path.join(runtimeDir, 'wheelhouse', 'wheelhouse-manifest.json');
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`cannot read the wheelhouse manifest at ${file}: ${err.message}`);
  }
  const versions = doc.python_versions;
  if (!Array.isArray(versions) || !versions.length || !versions.every((v) => typeof v === 'string')) {
    throw new Error(
      `${file} declares no python_versions list`
      + (doc.python_version ? ` (it has the schema-1 scalar python_version ${JSON.stringify(doc.python_version)};`
        + ' rebuild the wheelhouse with scripts/build-wheelhouse.py)' : '')
    );
  }
  // `python_versions` and `python_requirement` encode the same fact twice, so
  // they can disagree — a hand-edited manifest, or a future builder bug. The
  // disagreement would otherwise be invisible and nasty: UV_PYTHON would admit
  // one set while the refusal message, `uv.toml` and the injected block all
  // named another. Cross-check them rather than trusting the specifier. A
  // gapped list cannot be expressed as a range at all, so it is simply
  // trusted — derivePythonRequirement would throw on it.
  let requirement = derivePythonRequirementOrNull(versions);
  if (typeof doc.python_requirement === 'string' && doc.python_requirement) {
    if (requirement && doc.python_requirement !== requirement) {
      throw new Error(
        `${file} contradicts itself: python_versions ${versions.join(', ')} means `
        + `${requirement}, but python_requirement says ${doc.python_requirement}. `
        + 'Rebuild the wheelhouse with scripts/build-wheelhouse.py.'
      );
    }
    requirement = doc.python_requirement;
  }
  if (!requirement) {
    throw new Error(
      `${file} lists non-consecutive python_versions (${versions.join(', ')}) `
      + 'and states no python_requirement, so no single range describes it'
    );
  }
  return { versions: [...versions], requirement, schema: doc.schema ?? 1 };
}

/**
 * `['3.11','3.12','3.13']` -> `'>=3.11,<3.14'`. The manifest normally states it.
 *
 * Refuses a set with a hole in it. A range cannot express "3.11 and 3.13 but
 * not 3.12", so deriving one would quietly admit a minor the wheelhouse has no
 * wheels for, and the install would pass its preflight and then fail at the
 * first activation — the very failure this story exists to remove. If a middle
 * minor ever has to be dropped, the fix is an explicit `python_requirement` in
 * the manifest, not a range that lies.
 */
function derivePythonRequirement(versions) {
  const key = (v) => v.split('.').map((n) => parseInt(n, 10));
  const sorted = [...versions].sort((a, b) => (key(a)[0] - key(b)[0]) || (key(a)[1] - key(b)[1]));
  for (let i = 1; i < sorted.length; i += 1) {
    const [pMaj, pMin] = key(sorted[i - 1]);
    const [maj, min] = key(sorted[i]);
    if (maj !== pMaj || min !== pMin + 1) {
      throw new Error(
        `cannot derive one version range from a gap: ${sorted.join(', ')}`
        + ' (state python_requirement in the wheelhouse manifest instead)'
      );
    }
  }
  const [major, minor] = key(sorted[sorted.length - 1]);
  return `>=${sorted[0]},<${major}.${minor + 1}`;
}

/** `derivePythonRequirement`, or null for a set with a gap, which has no range. */
function derivePythonRequirementOrNull(versions) {
  try {
    return derivePythonRequirement(versions);
  } catch {
    return null;
  }
}

/** The supported set as a person reads it: `3.11, 3.12 or 3.13`. */
function pythonVersionList(versions) {
  if (versions.length === 1) return versions[0];
  return `${versions.slice(0, -1).join(', ')} or ${versions[versions.length - 1]}`;
}

const UV_BASE = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}`;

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
      // uv alone. The interpreter is the customer's (Story 39.11); see
      // the note above for why an interpreter cannot travel in an npm tarball.
      for (const key of ['uv']) {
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
 * Find the Python the customer provides (Story 39.11 AC3, FR282 as amended).
 *
 * Asked of uv, through the runner the caller injects, for two reasons. The
 * comes from the same tool that will later run the skills - a `python3.11` on
 * PATH that uv would not select is a worse answer than no answer, because it
 * passes the check and fails at the first activation - and FR304 requires one
 * runner for uv, so this may not spawn uv itself.
 *
 * uv's own `python find <version>` filters by version, so its answer IS the
 * check; there is no second pass executing the interpreter. That was
 * considered and dropped: it would be a non-uv spawn of a path uv chose, and
 * if uv names an interpreter it cannot use, the activation error says so
 * better than a guess made here could.
 *
 * Never throws. A missing interpreter is an ordinary outcome - the caller
 * turns it into a refusal with a message.
 *
 * @param {{run: Function, uv: string, env?: object, required?: string}} opts
 * @returns {{found: boolean, selected?: string, reason?: string}}
 */
function findPython({ run, uv, env = {}, required } = {}) {
  if (!required) throw new Error('findPython needs the required Python, from readPythonSupport');
  if (typeof run !== 'function') throw new Error('findPython needs a runner for uv');
  if (!uv) return { found: false, reason: 'no uv to ask' };
  let r;
  try {
    r = run(['python', 'find', required], { uv, env });
  } catch (err) {
    return { found: false, reason: `uv could not run: ${err.message}` };
  }
  if (!r || r.error) return { found: false, reason: `uv could not run: ${r && r.error ? r.error.message : 'no result'}` };
  if (r.status !== 0) {
    const said = `${r.stderr || ''}${r.stdout || ''}`.trim();
    return { found: false, reason: said || `uv python find ${required} exited ${r.status}` };
  }
  const selected = (r.stdout || '').trim();
  if (!selected) return { found: false, reason: `uv python find ${required} named no interpreter` };
  return { found: true, selected };
}

module.exports = {
  PLATFORMS, RUNTIME_PINS, UV_VERSION,
  readPythonSupport, derivePythonRequirement, pythonVersionList,
  hostPlatform, sha256File, downloadFile, extractArchive,
  acquireRuntime, findPython, bundledUv,
};
