#!/usr/bin/env node
/**
 * Story 39.1 AC7 (FR299) — two builds from the same `bmadRef` produce the same
 * bundle.
 *
 * File CONTENT is deterministic by construction: everything is fetched by exact
 * commit, exact tag or exact version. The two things that are NOT determined by
 * `bmadRef` are modification times and the output location, and those are what
 * this file tests, because they are what would differ between two runs:
 *
 *   - `normalizeTimes` pins every time in the tree to `SOURCE_DATE_EPOCH`, so a
 *     tree built on Monday and one built on Friday compare equal including
 *     times, not merely including bytes;
 *   - the manifest written from the same inputs into two different folders is
 *     byte-identical, carrying no timestamp and no absolute path.
 *
 * The end-to-end "build it twice and diff" lives in CI (`test-linux.yml`),
 * where there is a network to build a real bundle from; a unit test cannot
 * reach the registry, and a determinism test that silently skipped would be
 * worse than one that states its boundary.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const bundle = require('../lib/bundle');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `bundle-det-${tag}-`));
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

/** Content AND modification time of every file — what "byte-identical" means here. */
function treeFingerprint(root) {
  const lines = [];
  for (const rel of bundle.listFiles(root)) {
    const abs = path.join(root, ...rel.split('/'));
    const st = fs.statSync(abs);
    lines.push(`${rel} ${crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')} ${Math.floor(st.mtimeMs)}`);
  }
  return lines.join('\n');
}

const FILES = {
  'bmad-method/skills/bmad/SKILL.md': '---\nname: bmad\n---\n',
  'bmad-method/skills/bmod-method/bmod.toml': '[bmod]\ncode = "method"\nversion = "6.13.0-next"\n',
  'ma-bmad-extensions/bmod-ma-ops/bmod.toml': '[bmod]\ncode = "ma-ops"\nversion = "4.0.0-beta.1"\n',
  'skills-cli/package.json': '{\n  "name": "skills",\n  "version": "1.2.3",\n  "bin": { "skills": "./bin/cli.mjs" }\n}\n',
  'skills-cli/bin/cli.mjs': "console.log('x');\n",
};

const REF = Object.freeze({
  core: '1111111111111111111111111111111111111111',
  skillsCli: '1.2.3', tea: '', cis: '', extensions: 'v4.0.0-beta.1',
});
const RESOLVED = Object.freeze({ core: REF.core, extensions: '3'.repeat(40), skillsCli: 'sha512-fixture' });
const REPOS = Object.freeze({
  core: bundle.UPSTREAM.core.repository, tea: bundle.UPSTREAM.tea.repository,
  cis: bundle.UPSTREAM.cis.repository, extensions: bundle.UPSTREAM.extensions.repository,
});

console.log('\nStory 39.1 AC7: the build is deterministic (FR299)\n');

// ─── times ───────────────────────────────────────────────────────────────────

test('two trees written at different moments compare equal once times are pinned', () => {
  const a = tmpDir('a');
  writeFiles(a, FILES);
  const b = tmpDir('b');
  // Give b deliberately different times: this is the difference being removed.
  writeFiles(b, FILES);
  const old = new Date(1_000_000_000 * 1000);
  for (const rel of bundle.listFiles(b)) fs.utimesSync(path.join(b, ...rel.split('/')), old, old);

  assert.notStrictEqual(treeFingerprint(a), treeFingerprint(b), 'the two trees already matched; the test proves nothing');

  bundle.normalizeTimes(a, 0);
  bundle.normalizeTimes(b, 0);
  assert.strictEqual(treeFingerprint(a), treeFingerprint(b), 'pinned trees still differ');
});

test('SOURCE_DATE_EPOCH chooses the instant, and a junk value falls back to 0', () => {
  assert.strictEqual(bundle.sourceDateEpoch({ SOURCE_DATE_EPOCH: '1700000000' }), 1700000000);
  assert.strictEqual(bundle.sourceDateEpoch({ SOURCE_DATE_EPOCH: 'yesterday' }), 0);
  assert.strictEqual(bundle.sourceDateEpoch({}), 0);

  const d = tmpDir('epoch');
  writeFiles(d, FILES);
  bundle.normalizeTimes(d, 1700000000);
  const st = fs.statSync(path.join(d, 'skills-cli', 'package.json'));
  assert.strictEqual(Math.floor(st.mtimeMs / 1000), 1700000000, 'SOURCE_DATE_EPOCH was not applied');
});

// ─── manifest ────────────────────────────────────────────────────────────────

function manifestIn(dir) {
  writeFiles(dir, FILES);
  bundle.normalizeTimes(dir, 0);
  return bundle.writeManifest(dir, {
    bmadRef: REF, repositories: REPOS, resolved: RESOLVED, skillsCliPackages: [],
  });
}

test('the same inputs in two different folders give a byte-identical manifest', () => {
  const one = manifestIn(tmpDir('m1'));
  const two = manifestIn(tmpDir('m2'));
  assert.strictEqual(one.sha256, two.sha256, 'manifest hashes differ between output folders');
  assert.strictEqual(one.text, two.text, 'manifest text differs between output folders');
});

test('the manifest carries no timestamp and no absolute path', () => {
  const { text } = manifestIn(tmpDir('m3'));
  assert.ok(!/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text), 'the manifest contains a timestamp');
  assert.ok(!/[A-Za-z]:\\\\/.test(text), 'the manifest contains a Windows absolute path');
  assert.ok(!/"\/(tmp|home|Users|var)\//.test(text), 'the manifest contains a POSIX absolute path');
});

test('a changed input changes the manifest (the equality above is not vacuous)', () => {
  const base = manifestIn(tmpDir('m4'));
  const d = tmpDir('m5');
  writeFiles(d, { ...FILES, 'ma-bmad-extensions/bmod-ma-ops/bmod.toml': '[bmod]\ncode = "ma-ops"\nversion = "9.9.9"\n' });
  bundle.normalizeTimes(d, 0);
  const changed = bundle.writeManifest(d, { bmadRef: REF, repositories: REPOS, resolved: RESOLVED, skillsCliPackages: [] });
  assert.notStrictEqual(base.sha256, changed.sha256, 'a changed file did not change the manifest');
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
