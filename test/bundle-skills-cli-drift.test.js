#!/usr/bin/env node
/**
 * Story 39.1 AC4 (FR283) — the bundled Skills CLI tree must match what the
 * `skills` package's declared dependency ranges resolve to.
 *
 * Why this check exists at all: the tree is assembled once, at build time, and
 * then shipped to a machine with no network. A tree that quietly lost one
 * transitive dependency installs without complaint and fails at the customer's
 * first `skills add`, with nothing to repair it from. The build is the last
 * place the loss is cheap to find.
 *
 * The check compares two independently produced sets:
 *   - what npm's own lockfile says the declared ranges resolve to, and
 *   - what `installedPackages` finds by walking the tree that will ship.
 * Reading one of them twice would prove nothing, so the mutants below damage
 * the TREE and require the check to name the package that went missing.
 */
'use strict';

const assert = require('assert');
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
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `cli-drift-${tag}-`));
  cleanup.push(d);
  return d;
}

function writePkg(dir, name, version) {
  const abs = path.join(dir, 'node_modules', ...name.split('/'));
  fs.mkdirSync(abs, { recursive: true });
  fs.writeFileSync(path.join(abs, 'package.json'), `${JSON.stringify({ name, version }, null, 2)}\n`);
}

/** A Skills CLI tree carrying `packages`, as `name@version` strings. */
function makeTree(packages) {
  const dir = tmpDir('tree');
  fs.writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify({ name: 'skills', version: '1.7.6' }, null, 2)}\n`);
  for (const p of packages) {
    const at = p.lastIndexOf('@');
    writePkg(dir, p.slice(0, at), p.slice(at + 1));
  }
  return dir;
}

const RESOLVED = ['@scoped/thing@2.0.0', 'minimist@1.2.8', 'picocolors@1.1.1', 'semver@7.6.3'];

console.log('\nStory 39.1 AC4: the bundled Skills CLI tree matches its declared ranges (FR283)\n');

test('a tree holding exactly the resolved set passes', () => {
  const dir = makeTree(RESOLVED);
  const r = bundle.checkSkillsCliDrift(dir, RESOLVED);
  assert.deepStrictEqual(r.packages, [...RESOLVED].sort());
});

test('MUTANT a dropped transitive dependency fails and NAMES the package', () => {
  const dir = makeTree(RESOLVED.filter((p) => !p.startsWith('semver@')));
  let message = '';
  assert.throws(() => bundle.checkSkillsCliDrift(dir, RESOLVED), (err) => { message = err.message; return true; });
  assert.ok(/semver@7\.6\.3/.test(message), `the message does not name the missing package: ${message}`);
  assert.ok(/missing from the bundled tree/.test(message), `the message does not say what went wrong: ${message}`);
});

test('MUTANT a dropped SCOPED dependency is caught too (scoped paths are a separate walk)', () => {
  const dir = makeTree(RESOLVED.filter((p) => !p.startsWith('@scoped/')));
  let message = '';
  assert.throws(() => bundle.checkSkillsCliDrift(dir, RESOLVED), (err) => { message = err.message; return true; });
  assert.ok(/@scoped\/thing@2\.0\.0/.test(message), `the message does not name the missing scoped package: ${message}`);
});

test('MUTANT a package at the WRONG VERSION is drift, not a pass', () => {
  const dir = makeTree(RESOLVED.map((p) => (p.startsWith('semver@') ? 'semver@7.5.0' : p)));
  let message = '';
  assert.throws(() => bundle.checkSkillsCliDrift(dir, RESOLVED), (err) => { message = err.message; return true; });
  assert.ok(/semver@7\.6\.3/.test(message) && /semver@7\.5\.0/.test(message),
    `the message does not show both versions: ${message}`);
});

test('MUTANT an EXTRA package nobody resolved is drift too', () => {
  const dir = makeTree([...RESOLVED, 'stowaway@0.0.1']);
  let message = '';
  assert.throws(() => bundle.checkSkillsCliDrift(dir, RESOLVED), (err) => { message = err.message; return true; });
  assert.ok(/stowaway@0\.0\.1/.test(message), `the message does not name the extra package: ${message}`);
  assert.ok(/not in the resolved set/.test(message), `the extra package is not described as extra: ${message}`);
});

// ─── the lockfile reader, which supplies the other half of the comparison ────

test('lockfilePackages reads npm\'s hidden lockfile, nested paths included', () => {
  const dir = tmpDir('lock');
  const lock = path.join(dir, '.package-lock.json');
  fs.writeFileSync(lock, `${JSON.stringify({
    name: 'skills-runtime-dependencies',
    lockfileVersion: 3,
    packages: {
      '': { name: 'root' },
      'node_modules/minimist': { version: '1.2.8' },
      'node_modules/@scoped/thing': { version: '2.0.0' },
      'node_modules/semver/node_modules/lru-cache': { version: '10.0.0' },
      'node_modules/no-version': {},
    },
  }, null, 2)}\n`);
  assert.deepStrictEqual(bundle.lockfilePackages(lock), [
    '@scoped/thing@2.0.0', 'lru-cache@10.0.0', 'minimist@1.2.8',
  ]);
});

test('lockfilePackages on a missing lockfile is empty, not a crash', () => {
  assert.deepStrictEqual(bundle.lockfilePackages(path.join(tmpDir('none'), 'nope.json')), []);
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
