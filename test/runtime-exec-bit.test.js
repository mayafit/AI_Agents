'use strict';
/**
 * Story 39.20 — the bundled uv has to be runnable.
 *
 * Reported from a Linux box with Python 3.12.3 on PATH:
 *
 *     bundle verified: 2033 files
 *     Python 3.11, 3.12 or 3.13 is required and was not found; nothing was written.
 *     uv said: uv could not run: spawnSync .../bundle/runtime/linux-x64/bin/uv EACCES
 *
 * Two defects in four lines. The binary was not executable — Windows has no
 * POSIX permission bits, so a `bundle build` run on the release machine wrote
 * `runtime/linux-x64/bin/uv` 0644 and `npm pack` recorded 0644 — and the
 * installer reported our packaging fault as a fact about the user's machine,
 * telling someone with 3.12.3 installed to go and install 3.12.
 *
 * The third symptom the report mentioned, "it doesn't recognize an older 3.x
 * install", is the same bug: the Python check is step 1a and the 3.x upgrade
 * is step 1b, so the run aborted before legacy detection ever ran. There is a
 * test below that pins that ordering, because it is the thing that made one
 * defect look like two.
 *
 * The POSIX-only cases are skipped on Windows, where there is no bit to
 * clear and nothing to assert.
 */

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const runtime = require('../lib/v7-install/runtime');
const publish = require('../scripts/publish-npm.js');

let passed = 0;
let failed = 0;
let skipped = 0;

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, why) { console.log(`  ‣ SKIPPED ${name} — ${why}`); skipped++; }

const POSIX = process.platform !== 'win32';

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-20-')); }

/** A runtime tree as a Windows-packed tarball delivers it: nothing executable. */
function unpackedOnWindows(root, platform = 'linux-x64') {
  const bin = path.join(root, 'runtime', platform, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  for (const name of ['uv', 'uvx']) {
    fs.writeFileSync(path.join(bin, name), '#!/bin/sh\necho hi\n', { mode: 0o644 });
  }
  return path.join(root, 'runtime', platform);
}

console.log('\nStory 39.20 — the bundled uv has to be runnable\n');

// ─── the fix ─────────────────────────────────────────────────────────────────

if (!POSIX) {
  skip('a 0644 uv is made executable', 'Windows has no POSIX permission bits');
  skip('uvx is fixed too, not just uv', 'Windows has no POSIX permission bits');
  skip('an already-executable binary is left alone', 'Windows has no POSIX permission bits');
  skip('the fix does not widen who can read the file', 'Windows has no POSIX permission bits');
  skip('a read-only tree does not throw', 'Windows has no POSIX permission bits');
  skip('the publish refuses a bundle whose linux uv is not executable', 'Windows cannot see the bit');
  skip('the publish passes when the bits are set', 'Windows cannot see the bit');
} else {
  test('a 0644 uv is made executable', () => {
    const root = tmp();
    try {
      const rt = unpackedOnWindows(root);
      const uv = path.join(rt, 'bin', 'uv');
      assert.strictEqual(fs.statSync(uv).mode & 0o111, 0, 'precondition: not executable');
      const fixed = runtime.ensureRuntimeExecutables(rt);
      assert.ok(fs.statSync(uv).mode & 0o100, 'the owner can now execute it');
      assert.ok(fixed.includes('uv'), `reported what it changed: ${fixed.join(', ')}`);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('uvx is fixed too, not just uv', () => {
    // uvx sits beside uv and has exactly the same problem; a fix that names
    // one binary would leave the other broken for whoever reaches for it.
    const root = tmp();
    try {
      const rt = unpackedOnWindows(root);
      runtime.ensureRuntimeExecutables(rt);
      assert.ok(fs.statSync(path.join(rt, 'bin', 'uvx')).mode & 0o100);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('an already-executable binary is left alone', () => {
    const root = tmp();
    try {
      const rt = unpackedOnWindows(root);
      const uv = path.join(rt, 'bin', 'uv');
      fs.chmodSync(uv, 0o755);
      const before = fs.statSync(uv).mode;
      const fixed = runtime.ensureRuntimeExecutables(rt);
      assert.strictEqual(fs.statSync(uv).mode, before, 'mode untouched');
      assert.ok(!fixed.includes('uv'), 'and not reported as changed');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('the fix does not widen who can read the file', () => {
    // Execute is mirrored from read, so a private 0600 becomes 0700 and not
    // 0755. A permission fixup that quietly makes a file world-readable is a
    // worse bug than the one it fixes.
    const root = tmp();
    try {
      const rt = unpackedOnWindows(root);
      const uv = path.join(rt, 'bin', 'uv');
      fs.chmodSync(uv, 0o600);
      runtime.ensureExecutable(uv);
      assert.strictEqual(fs.statSync(uv).mode & 0o7777, 0o700,
        `expected 0700, got ${(fs.statSync(uv).mode & 0o7777).toString(8)}`);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('a read-only tree does not throw', () => {
    // The caller's own error names the binary and the EACCES, which is a
    // better report than an exception from inside a permission fixup.
    const root = tmp();
    try {
      const rt = unpackedOnWindows(root);
      fs.chmodSync(path.join(rt, 'bin'), 0o500);
      assert.doesNotThrow(() => runtime.ensureRuntimeExecutables(rt));
    } finally {
      try { fs.chmodSync(path.join(root, 'runtime', 'linux-x64', 'bin'), 0o700); } catch { /* ignore */ }
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('the publish refuses a bundle whose linux uv is not executable', () => {
    const root = tmp();
    try {
      fs.mkdirSync(path.join(root, 'bundle'), { recursive: true });
      unpackedOnWindows(path.join(root, 'bundle'));
      const problems = publish.execBitBlockers({ root, platforms: ['linux-x64', 'win-x64'] });
      assert.strictEqual(problems.length, 2, `uv and uvx: ${problems.join(' | ')}`);
      assert.ok(problems[0].includes('EACCES'), problems[0]);
      assert.ok(problems[0].includes('644'), 'names the mode it found');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('the publish passes when the bits are set', () => {
    const root = tmp();
    try {
      fs.mkdirSync(path.join(root, 'bundle'), { recursive: true });
      const rt = unpackedOnWindows(path.join(root, 'bundle'));
      for (const n of ['uv', 'uvx']) fs.chmodSync(path.join(rt, 'bin', n), 0o755);
      assert.deepStrictEqual(publish.execBitBlockers({ root, platforms: ['linux-x64'] }), []);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });
}

test('a win-x64 runtime is never asked for an executable bit', () => {
  // Windows binaries carry none and need none; demanding one would refuse
  // every correct bundle.
  const root = tmp();
  try {
    const bin = path.join(root, 'bundle', 'runtime', 'win-x64', 'bin');
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(bin, 'uv.exe'), 'MZ', { mode: 0o644 });
    assert.deepStrictEqual(publish.execBitBlockers({ root, platforms: ['win-x64'] }), []);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('ensureExecutable is a no-op on Windows', () => {
  // Guarded at the top of the function rather than at each call site: a
  // chmod on Windows is not an error, it is a lie, and the callers should
  // not each have to remember that.
  const root = tmp();
  try {
    const f = path.join(root, 'x');
    fs.writeFileSync(f, 'x');
    const changed = runtime.ensureExecutable(f);
    if (!POSIX) assert.strictEqual(changed, false);
    else assert.ok(typeof changed === 'boolean');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a missing file is not an error', () => {
  assert.strictEqual(runtime.ensureExecutable(path.join(os.tmpdir(), 'no-such-ma-agents-uv')), false);
  assert.deepStrictEqual(runtime.ensureRuntimeExecutables(path.join(os.tmpdir(), 'no-such-runtime')), []);
});

// ─── the message, and the ordering that made one defect look like two ────────

test('the installer fixes the bundled uv BEFORE it asks uv anything', () => {
  // Step 1a runs the uv still inside the bundle; step 2's copy, and the
  // chmod that goes with it, has not happened yet. A fix applied only on
  // copy would leave the reported failure exactly as it was.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  const fix = src.indexOf('ensureRuntimeExecutables(bundleRuntimeDir)');
  const ask = src.indexOf('const py = findPython(');
  assert.ok(fix > 0, 'the bundled runtime is made executable');
  assert.ok(ask > 0, 'and uv is asked for a Python');
  assert.ok(fix < ask, 'the fix must come first, or it changes nothing');
});

test('"uv could not run" is not reported as "no Python"', () => {
  // A defect in what we shipped versus a fact about the machine. Reporting
  // the first as the second sent a user with Python 3.12.3 off to install
  // Python 3.12.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  assert.ok(/could not run/.test(src) && /the bundled uv could not be run/.test(src),
    'the two failures must have separate messages');
  const branch = src.indexOf('the bundled uv could not be run');
  const generic = src.indexOf('is required and was not found');
  assert.ok(branch < generic, 'the specific diagnosis must be reached first');
});

test('the Python check runs BEFORE the 3.x upgrade, so an abort hides it', () => {
  // Not a defect — it is right that nothing is written when the runtime is
  // unusable. It is pinned because it is why the report read as two separate
  // problems ("no Python" AND "does not see my 3.x install") when it was one.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  const python = src.indexOf('── 1a.');
  const legacy = src.indexOf('── 1b.');
  assert.ok(python > 0 && legacy > 0, 'both steps are labelled');
  assert.ok(python < legacy, '1a precedes 1b');
});

console.log(`\n  ${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}\n`);
process.exit(failed ? 1 : 0);
