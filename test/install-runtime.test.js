#!/usr/bin/env node
/**
 * Story 39.2 AC3 (FR282, Decision P5-11.6) — step 2 of the install sequence:
 * the offline runtime and the uv configuration.
 *
 * The case that matters most here is a NEGATIVE one, and it is the reason
 * `uv.toml` is tested at all: the managed-interpreter directory must NOT be in
 * that file. uv 0.13.8 rejects `python-install-dir` as an unknown field, so an
 * installer that writes it there produces a configuration uv refuses to parse —
 * and the failure appears at the first skill activation on an air-gapped
 * machine, not at install time. `offline = true` is tested for the same reason:
 * without it uv queries the index even with every wheel in `find-links`, which
 * offline is a stall rather than a clean error.
 *
 * Scope is tested as a parameter rather than two code paths (D3), and the
 * symbolic links a real CPython carries are tested to survive the copy, since
 * dereferencing them turns one interpreter into several diverging copies.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { resolveScope, uvUserConfigPath } = require('../lib/v7-install/scope');
const rt = require('../lib/v7-install/runtime');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-rt-${tag}-`));
  cleanup.push(d);
  return d;
}

function canSymlink() {
  const d = tmpDir('symprobe');
  try { fs.symlinkSync('t', path.join(d, 'l')); return true; } catch { return false; }
}

const SYMLINKS = canSymlink();

/** A bundle carrying a runtime for `platform`, shaped like the real one. */
function makeBundle(platform = 'linux-x64') {
  const b = tmpDir('bundle');
  const r = path.join(b, 'runtime', platform);
  fs.mkdirSync(path.join(r, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(r, 'python', 'cpython-3.11.18-linux-x86_64-gnu', 'bin'), { recursive: true });
  fs.mkdirSync(path.join(r, 'wheelhouse', platform), { recursive: true });
  fs.writeFileSync(path.join(r, 'bin', 'uv'), '#!/bin/sh\necho uv\n', { mode: 0o755 });
  fs.writeFileSync(path.join(r, 'python', 'cpython-3.11.18-linux-x86_64-gnu', 'bin', 'python3.11'), '#!/bin/sh\n', { mode: 0o755 });
  if (SYMLINKS) {
    fs.symlinkSync('python3.11', path.join(r, 'python', 'cpython-3.11.18-linux-x86_64-gnu', 'bin', 'python3'));
  }
  fs.writeFileSync(path.join(r, 'wheelhouse', platform, 'jinja2-3.1.6-py3-none-any.whl'), 'PK\n');
  fs.writeFileSync(path.join(r, 'wheelhouse', 'wheelhouse-manifest.json'), '{"schema":1}\n');
  return b;
}

console.log('\nStory 39.2 AC3: the offline runtime and the uv configuration (FR282)\n');

// ─── uv.toml ─────────────────────────────────────────────────────────────────

const toml = rt.uvTomlText({ runtimeDir: '/p/.ma-agents/runtime', platform: 'linux-x64' });

test('uv.toml carries the five keys the offline runtime needs', () => {
  // only-system since Story 39.11: the interpreter is the machine's own.
  assert.match(toml, /^python-preference = "only-system"$/m);
  assert.match(toml, /^python-downloads = "never"$/m);
  assert.match(toml, /^find-links = \[.+\]$/m);
  assert.match(toml, /^offline = true$/m);
  assert.match(toml, /^no-cache = true$/m);
});

test('uv.toml does NOT carry a Python install directory: uv rejects that key (D2)', () => {
  assert.ok(!/python-install-dir/.test(toml.replace(/^#.*$/gm, '')),
    'uv.toml sets python-install-dir; uv 0.13.8 refuses to parse the file');
  assert.ok(!/UV_PYTHON_INSTALL_DIR\s*=/.test(toml.replace(/^#.*$/gm, '')),
    'uv.toml tries to set the environment variable as a key');
});

test('find-links points at the platform wheelhouse, escaped for TOML', () => {
  const win = rt.uvTomlText({ runtimeDir: 'C:\\p\\.ma-agents\\runtime', platform: 'win-x64' });
  const line = /^find-links = \[(.+)\]$/m.exec(win)[1];
  assert.ok(line.startsWith('"') && line.endsWith('"'), `not a quoted string: ${line}`);
  assert.ok(!/(^|[^\\])\\(?![\\"])/.test(line.slice(1, -1)), `a backslash is unescaped: ${line}`);
  assert.ok(line.includes('win-x64'), `the platform wheelhouse is not named: ${line}`);
});

// ─── the installer's own environment ─────────────────────────────────────────

test('the installer exports the six uv variables, and no interpreter directory', () => {
  const env = rt.installerEnv({ runtimeDir: '/p/.ma-agents/runtime', platform: 'linux-x64' });
  assert.deepStrictEqual(Object.keys(env).sort(), [
    'UV_FIND_LINKS', 'UV_NO_CACHE', 'UV_OFFLINE', 'UV_PYTHON',
    'UV_PYTHON_DOWNLOADS', 'UV_PYTHON_PREFERENCE',
  ]);
  // The version, not merely "a system Python". only-system does not say WHICH,
  // and a machine with 3.12 ahead of 3.11 gets 3.12 - a GitHub Windows runner
  // did exactly that, passing the 3.11 preflight and then activating 3.12.10
  // against cp311 wheels. uv.toml has no key for this, so it must be exported.
  assert.strictEqual(env.UV_PYTHON, '3.11');
  // Story 39.11. UV_PYTHON_INSTALL_DIR is GONE, not renamed: there is no
  // managed interpreter to point at. Asserted as an absence because a stale
  // one would name a directory the install never creates, and uv would look
  // there, find nothing, and report a miss that reads like a packaging fault.
  assert.ok(!('UV_PYTHON_INSTALL_DIR' in env), 'no managed-interpreter directory may be exported');
  assert.strictEqual(env.UV_PYTHON_PREFERENCE, 'only-system');
  // Matters MORE without a bundled interpreter: a uv allowed to download one
  // would turn an air-gapped failure into a silent network call.
  assert.strictEqual(env.UV_PYTHON_DOWNLOADS, 'never');
  assert.strictEqual(env.UV_OFFLINE, '1');
  assert.strictEqual(env.UV_NO_CACHE, '1');
  assert.ok(env.UV_FIND_LINKS.endsWith(path.join('wheelhouse', 'linux-x64')), env.UV_FIND_LINKS);
});

// ─── scope is a parameter, not a branch ──────────────────────────────────────

test('project scope keeps everything under the project\'s .ma-agents/', () => {
  const p = resolveScope({ scope: 'project', projectRoot: '/proj', home: '/home/u' });
  for (const k of ['base', 'runtimeDir', 'skillsCliDir', 'installRecord', 'uvConfig']) {
    assert.ok(p[k].startsWith(path.resolve('/proj')), `${k} escaped the project: ${p[k]}`);
  }
  assert.strictEqual(path.basename(p.uvConfig), 'uv.toml');
  assert.strictEqual(p.uvConfigIsShared, false);
});

test('global scope installs at the user, and writes uv\'s OWN configuration file', () => {
  const g = resolveScope({ scope: 'global', projectRoot: '/proj', home: '/home/u', platform: 'linux', env: {} });
  assert.ok(g.runtimeDir.startsWith(path.join('/home/u', '.ma-agents')), g.runtimeDir);
  assert.strictEqual(g.uvConfig, path.join('/home/u', '.config', 'uv', 'uv.toml'));
  assert.strictEqual(g.uvConfigIsShared, true, 'the shared user file is not flagged as shared');
  // The project is still where the instruction block goes (D3).
  assert.strictEqual(g.projectRoot, path.resolve('/proj'));
});

test('uv\'s user configuration file follows the environment, not a hardcoded ~/.config', () => {
  assert.strictEqual(
    uvUserConfigPath({ platform: 'linux', env: { XDG_CONFIG_HOME: '/custom/cfg' }, home: '/home/u' }),
    path.join('/custom/cfg', 'uv', 'uv.toml'));
  assert.strictEqual(
    uvUserConfigPath({ platform: 'win32', env: { APPDATA: 'C:\\Users\\u\\AppData\\Roaming' }, home: 'C:\\Users\\u' }),
    path.join('C:\\Users\\u\\AppData\\Roaming', 'uv', 'uv.toml'));
});

test('an unknown scope is refused by name', () => {
  assert.throws(() => resolveScope({ scope: 'machine' }), /unknown install scope "machine"/);
});

// ─── the copy ────────────────────────────────────────────────────────────────

test('the runtime is copied into the scope, whole', () => {
  const bundle = makeBundle();
  const project = tmpDir('proj');
  const paths = resolveScope({ scope: 'project', projectRoot: project });
  const r = rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });
  for (const rel of ['bin/uv', 'python/cpython-3.11.18-linux-x86_64-gnu/bin/python3.11',
    'wheelhouse/linux-x64/jinja2-3.1.6-py3-none-any.whl', 'wheelhouse/wheelhouse-manifest.json']) {
    assert.ok(fs.existsSync(path.join(paths.runtimeDir, ...rel.split('/'))), `missing ${rel}`);
  }
  assert.ok(fs.existsSync(paths.uvConfig), 'no uv.toml written');
  assert.strictEqual(r.platform, 'linux-x64');
});

test('AC3 NEGATIVE: nothing is written outside the scope\'s own folder', () => {
  const bundle = makeBundle();
  const project = tmpDir('proj2');
  const home = tmpDir('home');
  fs.writeFileSync(path.join(project, 'README.md'), '# project\n');
  const before = fs.readdirSync(project).sort();
  const homeBefore = fs.readdirSync(home).sort();

  const paths = resolveScope({ scope: 'project', projectRoot: project, home });
  rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });

  assert.deepStrictEqual(fs.readdirSync(project).sort(), [...before, '.ma-agents'].sort(),
    'the install touched the project outside .ma-agents/');
  assert.deepStrictEqual(fs.readdirSync(home).sort(), homeBefore,
    'a PROJECT-scoped install wrote into the user home');
});

if (SYMLINKS) {
  test('symbolic links survive the copy as links, not as copies', () => {
    const bundle = makeBundle();
    const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj3') });
    const r = rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });
    const link = path.join(paths.runtimeDir, 'python', 'cpython-3.11.18-linux-x86_64-gnu', 'bin', 'python3');
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link was dereferenced into a copy');
    assert.strictEqual(fs.readlinkSync(link), 'python3.11', 'the link points somewhere else');
    assert.strictEqual(r.symlinks, 1);
    assert.strictEqual(r.symlinksMaterialised, 0, 'a link was materialised on a host that can create links');
  });

  test('the executable bit survives: uv and the interpreter are useless without it', () => {
    const bundle = makeBundle();
    const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj4') });
    rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });
    assert.ok(fs.statSync(path.join(paths.runtimeDir, 'bin', 'uv')).mode & 0o111, 'uv is not executable');
  });
} else {
  console.log('  - SKIP symbolic link and mode cases: this host cannot create symbolic links');
}

test('a bundle with no runtime for this platform fails with a usable message', () => {
  const bundle = makeBundle('linux-x64');
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj5') });
  assert.throws(
    () => rt.installRuntime({ bundleDir: bundle, platform: 'win-x64', paths }),
    (err) => /carries no runtime for win-x64/.test(err.message) && /Rebuild the bundle/.test(err.message));
});

test('a re-install replaces the runtime rather than merging into a stale one', () => {
  const bundle = makeBundle();
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj6') });
  rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });
  const stale = path.join(paths.runtimeDir, 'bin', 'LEFTOVER');
  fs.writeFileSync(stale, 'from an older install\n');
  rt.installRuntime({ bundleDir: bundle, platform: 'linux-x64', paths });
  assert.ok(!fs.existsSync(stale), 'a file from the previous runtime survived the re-install');
});

test('uvBinary names the platform\'s executable', () => {
  assert.ok(rt.uvBinary('/r', 'linux').endsWith(path.join('bin', 'uv')));
  assert.ok(rt.uvBinary('/r', 'win32').endsWith(path.join('bin', 'uv.exe')));
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
