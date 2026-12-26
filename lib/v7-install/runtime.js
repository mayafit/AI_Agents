'use strict';
/**
 * Step 2 of the install sequence: the offline Python runtime (Story 39.2 AC3,
 * FR282; Decision P5-11.6).
 *
 * The bundle carries a runtime per platform; this copies the HOST platform's
 * one into the install scope and writes the uv configuration that makes skill
 * activations use it and nothing else.
 *
 * Two things here are easy to get wrong and both are load-bearing:
 *
 *   - The interpreter SELECTION cannot live in `uv.toml`. uv 0.13.8 rejects
 *     `python-install-dir` as an unknown field, and rejects `python` with a
 *     TOML parse error, so it MUST travel in the environment. Until Story
 *     39.11 that was `UV_PYTHON_INSTALL_DIR`, naming the bundled interpreter;
 *     it is now `UV_PYTHON`, carrying the supported version RANGE (Story
 *     39.14) that the customer's own interpreter must satisfy.
 *     A design that writes either into the file passes a naive test and then
 *     fails at the first activation with "No interpreter found" (D2).
 *   - `offline = true` is required, not belt and braces. Without it uv queries
 *     the index even when every wheel is already in `find-links`, which on an
 *     air-gapped machine is a stall rather than a clean failure.
 *
 * The copy preserves symbolic links. Since Story 39.11 the runtime it copies
 * contains none - the interpreter that held them is no longer bundled - but
 * the behaviour stays: it is correct for any tree, and the alternative,
 * dereferencing, is what would silently turn one file into several diverging
 * copies if a link ever appeared again.
 */

const fs = require('fs');
const path = require('path');

const { readPythonSupport, pythonVersionList } = require('../bundle-runtime');

/**
 * The variables the installer exports for its OWN uv calls.
 *
 * `only-system` since Story 39.11: the bundle no longer carries an
 * interpreter, so there is no managed one to prefer and no
 * UV_PYTHON_INSTALL_DIR to point at. Saying `only-system` rather than leaving
 * the default is deliberate - the default would let uv reach for a managed
 * interpreter that is not there and report a confusing miss instead of the
 * plain "no supported Python" this install means.
 *
 * `UV_PYTHON_DOWNLOADS=never` stays, and matters MORE than it did: with no
 * bundled interpreter, a uv permitted to download one would quietly turn an
 * air-gapped failure into a network call.
 */
function installerEnv({ runtimeDir, platform, pythonRequirement }) {
  if (!pythonRequirement) {
    // Never defaulted (Story 39.14). A default would be a second copy of the
    // supported set, and the one that is wrong is the one nobody edits: the
    // build would gain a minor and every activation would keep asking for the
    // old one. It comes from the wheelhouse manifest or it does not come.
    throw new Error('installerEnv needs pythonRequirement, from readPythonSupport(runtimeDir)');
  }
  return {
    // A RANGE, not just "a system Python". only-system tells uv to use the
    // machine's interpreters; it does not say WHICH, and a machine with 3.12
    // ahead of 3.11 gets 3.12 - as a GitHub Windows runner did, where the
    // preflight selected 3.11.9 and the activation then reported 3.12.10.
    // Against a single-minor wheelhouse that was a broken install which had
    // passed its own check. Since Story 39.14 the wheelhouse carries a wheel
    // set per minor in this range, so any of them is a correct answer rather
    // than a surprise. uv has no `python` key for uv.toml (it rejects the
    // file, exactly as it rejects `python-install-dir`), so this must travel
    // as an environment variable and be named in the injected block.
    UV_PYTHON: pythonRequirement,
    UV_PYTHON_PREFERENCE: 'only-system',
    UV_PYTHON_DOWNLOADS: 'never',
    UV_FIND_LINKS: path.join(runtimeDir, 'wheelhouse', platform),
    UV_OFFLINE: '1',
    UV_NO_CACHE: '1',
  };
}

/** The uv binary inside an installed runtime. */
function uvBinary(runtimeDir, platform = process.platform) {
  return path.join(runtimeDir, 'bin', platform === 'win32' ? 'uv.exe' : 'uv');
}

/**
 * Make a runtime binary executable, whatever the tarball said (Story 39.20).
 *
 * THE EXECUTABLE BIT DOES NOT SURVIVE A WINDOWS-BUILT RELEASE. Windows has no
 * POSIX permission bits, so a `bundle build` run there writes `runtime/
 * linux-x64/bin/uv` as 0644, `npm pack` records 0644, and every Linux install
 * from that tarball fails the instant it tries to run uv:
 *
 *     uv could not run: spawnSync .../bundle/runtime/linux-x64/bin/uv EACCES
 *
 * which the installer then reported as `Python 3.11, 3.12 or 3.13 is required
 * and was not found` — a message about the customer's machine for a defect in
 * ours. Every beta built on the Windows release machine shipped this way.
 *
 * The copy step used to carry the bit across with `if (mode & 0o111)`, which
 * preserves an executable bit and cannot create one. Preserving is not enough
 * when the source never had it. So this sets it, unconditionally, on the files
 * that are useless without it.
 *
 * Fixing it HERE rather than in the build is deliberate: it makes the product
 * correct no matter how the tarball was produced, including tarballs already
 * on the registry, and it costs one `chmod` per binary. The build-side guard
 * is worth having too, but it cannot help a package that is already published.
 *
 * @returns {boolean} whether this call changed the mode
 */
function ensureExecutable(file) {
  if (process.platform === 'win32') return false; // no POSIX bits to set
  let mode;
  try { mode = fs.statSync(file).mode; } catch { return false; }
  if (mode & 0o111) return false;
  try {
    // Mirror the read bits into execute, so a 0644 becomes 0755 and a 0600
    // becomes 0700 — never widening who can read the file.
    const next = mode | ((mode & 0o444) >> 2);
    fs.chmodSync(file, next & 0o7777);
    return true;
  } catch {
    // Best effort. A read-only install directory is a real possibility, and
    // the caller's own error — which names the binary and the EACCES — is a
    // better report than an exception from inside a permission fixup.
    return false;
  }
}

/**
 * Make every binary of a runtime's `bin/` executable.
 *
 * The whole directory rather than uv alone: `uvx` sits beside it and has the
 * same problem, and a future runtime addition should not have to remember
 * this.
 */
function ensureRuntimeExecutables(runtimeDir) {
  const binDir = path.join(runtimeDir, 'bin');
  let entries;
  try { entries = fs.readdirSync(binDir, { withFileTypes: true }); } catch { return []; }
  const fixed = [];
  for (const e of entries) {
    if (!e.isFile()) continue;
    if (ensureExecutable(path.join(binDir, e.name))) fixed.push(e.name);
  }
  return fixed;
}

/** TOML needs the path escaped; Windows separators are the reason. */
function tomlString(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * The uv configuration an activation reads.
 *
 * Deliberately NOT including a Python install directory: see the module note.
 */
function uvTomlText({ runtimeDir, platform, pythonVersions }) {
  // Guarded, not defaulted (Story 39.14). Omitting it interpolated the string
  // "undefined" into the file, which is still valid TOML and still a working
  // config — so nothing failed except AC11's tree comparison, by luck. A
  // comment nobody reads is exactly where a silent wrong value survives.
  if (!pythonVersions) throw new Error('uvTomlText needs pythonVersions, e.g. pythonVersionList(support.versions)');
  return [
    '# Written by ma-agents (Story 39.2; FR282 as amended by Stories 39.11 and 39.14).',
    `# Python ${pythonVersions} is provided by this machine, not by ma-agents: an`,
    '# npm tarball cannot carry the symbolic links a CPython installation contains.',
    '# uv finds the system interpreter; the wheels beside it are the ones ma-agents',
    '# ships, built for each of those minors.',
    'python-preference = "only-system"',
    'python-downloads = "never"',
    `find-links = [${tomlString(path.join(runtimeDir, 'wheelhouse', platform))}]`,
    'offline = true',
    'no-cache = true',
    '',
  ].join('\n');
}

/**
 * Copy a tree, recreating symbolic links as links.
 *
 * On a host that refuses to create them (Windows without Developer Mode) the
 * link's target is copied instead, so the runtime still works; the caller is
 * told how many were materialised so the install can say so rather than let a
 * subtly different tree pass as identical.
 */
function copyTreePreservingLinks(src, dest) {
  let links = 0;
  let materialised = 0;
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name);
      const b = path.join(to, e.name);
      if (e.isSymbolicLink()) {
        links += 1;
        const target = fs.readlinkSync(a);
        try {
          fs.symlinkSync(target, b);
        } catch {
          const resolved = path.resolve(path.dirname(a), target);
          if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
            fs.copyFileSync(resolved, b);
            materialised += 1;
          } else {
            throw new Error(`cannot recreate symbolic link ${b} -> ${target}, and its target is not a file to copy`);
          }
        }
        continue;
      }
      if (e.isDirectory()) { walk(a, b); continue; }
      fs.copyFileSync(a, b);
      // Keep the executable bit: uv and the interpreter are useless without it.
      // PRESERVING is not enough on its own — a Windows-built tarball has no
      // bit to preserve — so `ensureRuntimeExecutables` below sets it for
      // `bin/` afterwards (Story 39.20).
      try {
        const mode = fs.statSync(a).mode;
        if (mode & 0o111) fs.chmodSync(b, mode);
      } catch { /* best effort on a file system without modes */ }
    }
  };
  walk(src, dest);
  const madeExecutable = ensureRuntimeExecutables(dest);
  return { links, materialised, madeExecutable };
}

/**
 * Install the runtime for `platform` from `bundleDir` into `paths.runtimeDir`,
 * and write the uv configuration.
 *
 * Returns what it did, so the caller can report it and `install.json` can
 * record it. Writes nothing when the bundle carries no runtime for the host:
 * that is a clear, nameable failure rather than a half-install.
 */
function installRuntime({ bundleDir, platform, paths, write = true }) {
  const source = path.join(bundleDir, 'runtime', platform);
  if (!fs.existsSync(source)) {
    throw new Error(
      `the bundle carries no runtime for ${platform} (looked in ${source}). `
      + 'Rebuild the bundle for this platform, or install on a platform the bundle carries.'
    );
  }
  // Read from `source`, the BUNDLE's runtime, never from paths.runtimeDir: the
  // destination does not exist yet on a first install, and this same object is
  // returned for the `write: false` dry run (Story 39.14).
  const support = readPythonSupport(source);
  const result = {
    platform,
    source,
    runtimeDir: paths.runtimeDir,
    uvConfig: paths.uvConfig,
    pythonVersions: support.versions,
    pythonRequirement: support.requirement,
    env: installerEnv({ runtimeDir: paths.runtimeDir, platform, pythonRequirement: support.requirement }),
  };
  if (!write) return result;

  fs.rmSync(paths.runtimeDir, { recursive: true, force: true, maxRetries: 3 });
  const { links, materialised } = copyTreePreservingLinks(source, paths.runtimeDir);
  result.symlinks = links;
  result.symlinksMaterialised = materialised;

  fs.mkdirSync(path.dirname(paths.uvConfig), { recursive: true });
  fs.writeFileSync(paths.uvConfig, uvTomlText({
    runtimeDir: paths.runtimeDir, platform,
    pythonVersions: pythonVersionList(support.versions),
  }));
  return result;
}

module.exports = {
  installerEnv, uvBinary, uvTomlText, copyTreePreservingLinks, installRuntime,
  ensureExecutable, ensureRuntimeExecutables,
};
