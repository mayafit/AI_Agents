#!/usr/bin/env node
/**
 * Story 39.1 AC6 (FR299) — `install` verifies the bundle manifest BEFORE it
 * writes anything.
 *
 * The claim has two halves and both are tested against the real CLI, not
 * against the verification function on its own:
 *
 *   1. a tampered bundle makes `install` exit non-zero, and
 *   2. the project directory is byte-identical afterwards — no runtime copied,
 *      no Skills CLI copied, no `add` run, no `.ma-agents.json` written.
 *
 * Half 2 is the one that matters. A check that runs late still "fails the
 * install", but by then the customer has a half-written project on a machine
 * with no network to repair it from. So the test takes a full recursive hash of
 * the project before and after and requires them to be equal, which is a
 * stronger statement than "no error was thrown".
 *
 * A static check backs this up: verification must be the first statement of
 * `handleInstall`, ahead of flag parsing, because a guard that sits after any
 * write is not a guard.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const CLI = path.join(repoRoot, 'bin', 'cli.js');
/** A fixture bundle of this test's own, never the package's real one. */
const BUNDLE = fs.mkdtempSync(path.join(os.tmpdir(), 'install-verify-bundle-'));

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `install-verify-${tag}-`));
  cleanup.push(d);
  return d;
}

function writeFiles(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}

/** A recursive content hash of a directory: the "unchanged project" evidence. */
function treeDigest(root) {
  const lines = [];
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const abs = path.join(dir, e.name);
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { lines.push(`d ${r}`); walk(abs, r); }
      else if (e.isFile()) lines.push(`f ${r} ${crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')}`);
      else lines.push(`? ${r}`);
    }
  };
  walk(root, '');
  return crypto.createHash('sha256').update(lines.join('\n')).digest('hex');
}

/**
 * A tiny bundle whose manifest is correct, written at the package root where
 * the CLI looks for it. Returns a function that restores the previous state.
 */
function installBundleFixture({ tamper }) {
  // Never the package's real bundle/: CI builds one, and overwriting it would
  // break every later step. MA_BUNDLE_DIR is the seam the CLI reads.
  fs.mkdirSync(BUNDLE, { recursive: true });
  const files = {
    'bmad-method/skills/bmad/SKILL.md': '---\nname: bmad\n---\n',
    'skills-cli/package.json': '{ "name": "skills", "version": "1.2.3" }\n',
  };
  writeFiles(BUNDLE, files);
  const items = [{
    name: 'bundle', path: '', repository: 'fixture', requestedRef: 'fixture',
    fileCount: Object.keys(files).length,
    size: 0,
    treeSha256: '0'.repeat(64),
    files: Object.entries(files).map(([rel, body]) => ({
      path: rel, size: Buffer.byteLength(body),
      sha256: crypto.createHash('sha256').update(body).digest('hex'),
    })),
  }];
  fs.writeFileSync(path.join(BUNDLE, 'manifest.json'), `${JSON.stringify({ schema: 1, items }, null, 2)}\n`);
  if (tamper) tamper(BUNDLE);
  return () => {
    for (const e of fs.readdirSync(BUNDLE)) fs.rmSync(path.join(BUNDLE, e), { recursive: true, force: true, maxRetries: 3 });
  };
}

function runInstall(cwd) {
  // Story 39.12: `install` is the 4.x command now, so the 3.x positional form
  // (`install code-review dev`) no longer reaches an installer that reads the
  // bundle - the mutants below would have "passed" against a CLI that never
  // looked at it. The 4.x flags are used instead, so the tamper and
  // missing-file mutants are proved against the installer that actually ships.
  return spawnSync(process.execPath, [
    CLI, 'install', '--yes', '--scope', 'project',
    '--tools', 'claude-code', '--modules', 'core-tools',
    '--bundle', BUNDLE,
  ], {
    cwd, encoding: 'utf8', shell: false, windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CI: '1', NO_COLOR: '1', MA_BUNDLE_DIR: BUNDLE },
  });
}

console.log('\nStory 39.1 AC6: install verifies the bundle before it writes anything (FR299)\n');

// ─── static: the guard is first ──────────────────────────────────────────────

test('verification is the first statement of handleInstall, ahead of flag parsing', () => {
  const src = fs.readFileSync(CLI, 'utf8');
  const start = src.indexOf('async function handleInstall(args) {');
  assert.ok(start > 0, 'handleInstall not found');
  const body = src.slice(start, start + 600);
  const guard = body.indexOf('verifyBundleBeforeInstall');
  const flags = body.indexOf('parseFlags(args)');
  assert.ok(guard > 0, 'handleInstall does not call verifyBundleBeforeInstall');
  assert.ok(guard < flags, 'the bundle guard runs AFTER the flags are parsed; it must be first');
});

test('EVERY install entry point is guarded, including the interactive wizard', () => {
  // The interactive menu calls installWizard() directly, without passing
  // through handleInstall; a guard on handleInstall alone leaves that path open.
  const src = fs.readFileSync(CLI, 'utf8');
  const start = src.indexOf('async function installWizard(');
  assert.ok(start > 0, 'installWizard not found');
  const body = src.slice(start, start + 1400);
  assert.ok(body.includes('verifyBundleBeforeInstall'),
    'installWizard does not verify the bundle; the interactive install path bypasses the guard');

  // and the writing starts after it, not before
  const guard = body.indexOf('verifyBundleBeforeInstall');
  const firstWrite = Math.min(...['installSkill(', 'fs.writeFileSync', 'fs.mkdirSync']
    .map((t) => { const i = body.indexOf(t); return i === -1 ? Number.MAX_SAFE_INTEGER : i; }));
  assert.ok(guard < firstWrite, 'installWizard writes before it verifies the bundle');
});

test('the verification result is cached, so two entry points do not hash the bundle twice', () => {
  const src = fs.readFileSync(CLI, 'utf8');
  assert.ok(/_bundleVerified/.test(src), 'no memoisation of the bundle verification');
  assert.ok(/if \(_bundleVerified !== null\) return _bundleVerified;/.test(src),
    'the cache does not short-circuit a second call');
});

// ─── behavioural: tampered bundle, real CLI ──────────────────────────────────

test('MUTANT a tampered bundle file makes install exit non-zero and leaves the project untouched', () => {
  const project = tmpDir('project');
  writeFiles(project, { 'README.md': '# a project\n', 'src/app.js': "console.log('hi');\n" });
  const before = treeDigest(project);

  const restore = installBundleFixture({
    tamper: (dir) => fs.writeFileSync(path.join(dir, 'skills-cli', 'package.json'), '{ "name": "skills", "version": "9.9.9" }\n'),
  });
  try {
    const r = runInstall(project);
    assert.notStrictEqual(r.status, 0, `install exited 0 on a tampered bundle:\n${r.stdout}\n${r.stderr}`);
    const out = `${r.stdout}\n${r.stderr}`;
    // Story 39.12: matched the 3.x string "bundle verification failed". The
    // 4.x verifier says "does not match its manifest; nothing was written" and
    // names the file with its expected and actual SHA-256 - strictly more than
    // the old wording carried. Asserting the SUBSTANCE rather than either
    // phrasing: a refusal was reported, and it promised nothing was written
    // (the tree digest below proves that promise was kept).
    assert.ok(
      /does not match its manifest|bundle verification failed/.test(out),
      `no verification failure in the output:\n${out}`
    );
    assert.ok(
      /nothing was written/.test(out),
      `the refusal does not tell the user the install wrote nothing:\n${out}`
    );
    assert.ok(/package\.json/.test(out), `the failure does not name the offending file:\n${out}`);
    assert.strictEqual(treeDigest(project), before, 'the project changed despite a refused install');
  } finally { restore(); }
});

test('MUTANT a bundle file deleted after the manifest was written is caught the same way', () => {
  const project = tmpDir('project2');
  writeFiles(project, { 'README.md': '# a project\n' });
  const before = treeDigest(project);

  const restore = installBundleFixture({
    tamper: (dir) => fs.rmSync(path.join(dir, 'bmad-method', 'skills', 'bmad', 'SKILL.md')),
  });
  try {
    const r = runInstall(project);
    assert.notStrictEqual(r.status, 0, 'install exited 0 with a file missing from the bundle');
    assert.ok(/missing from the bundle/.test(`${r.stdout}\n${r.stderr}`), 'the missing file was not reported as missing');
    assert.strictEqual(treeDigest(project), before, 'the project changed despite a refused install');
  } finally { restore(); }
});

// ─── non-vacuity: an intact bundle does NOT stop the install here ────────────

test('an intact bundle passes verification (so the mutants above fail for the right reason)', () => {
  const restore = installBundleFixture({ tamper: null });
  try {
    const { verifyBundle } = require('../lib/bundle-verify');
    const r = verifyBundle(BUNDLE);
    assert.ok(r.ok, `an intact bundle failed verification:\n    ${r.problems.join('\n    ')}`);
    assert.strictEqual(r.checked, 2, `expected 2 files checked, got ${r.checked}`);
  } finally { restore(); }
});

test('a package with no bundle/ has nothing to verify and does not block the install', () => {
  assert.ok(!fs.existsSync(path.join(BUNDLE, 'manifest.json')), 'the fixture bundle was not cleaned up');
  // and an install with no bundle present gets past the guard
  const project = tmpDir('nobundle');
  writeFiles(project, { 'README.md': '# a project\n' });
  const r = runInstall(project);
  assert.ok(!/bundle verification failed/.test(`${r.stdout}\n${r.stderr}`),
    'an absent bundle was treated as a verification failure');
  const src = fs.readFileSync(CLI, 'utf8');
  assert.ok(/if \(!fs\.existsSync\(path\.join\(bundleDir, 'manifest\.json'\)\)\) return \(_bundleVerified = true\);/.test(src),
    'the guard has no "no bundle, nothing to verify" path');
  // Behavioural: with no bundle present, the guard must say "continue".
  const empty = require('../lib/bundle-verify').verifyBundle(tmpDir('empty'));
  assert.ok(!empty.ok && /no manifest\.json/.test(empty.problems[0]),
    'a directory with no manifest should report that, not pass silently');
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
