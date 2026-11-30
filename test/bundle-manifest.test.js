#!/usr/bin/env node
/**
 * Story 39.1 AC5 (FR299) — `bundle/manifest.json` is a BIJECTION with the tree.
 *
 * A subset check is the easy mistake here, and it is the one that matters: a
 * manifest that lists only some of the tree passes a "every entry has a file"
 * test while the bundle quietly carries a file nobody recorded, which is the
 * exact shape of a tampered bundle. So both directions are errors, and both are
 * tested with a mutation rather than asserted in prose:
 *
 *   - a file present in the bundle but absent from the manifest  → fails
 *   - a manifest entry whose file is missing                     → fails
 *   - a file whose bytes changed after the manifest was written  → fails
 *
 * Also AC5's shape requirements (every item carries `sha256` per file, `source`
 * and `version`), and the omission entries that keep an absent `tea` or `cis`
 * explicit instead of silent.
 *
 * The verification used here is `lib/bundle-verify.js`, the SAME function the
 * builder calls to accept its own output and `install` calls to accept a
 * delivered bundle (AC6) — so the three can never drift into disagreeing about
 * what a complete bundle is.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const bundle = require('../lib/bundle');
const { verifyBundle } = require('../lib/bundle-verify');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `bundle-manifest-${tag}-`));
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

const REF = Object.freeze({
  core: '1111111111111111111111111111111111111111',
  skillsCli: '1.2.3',
  tea: 'v4.0.1',
  cis: '',
  extensions: 'v4.0.0-beta.1',
});
const RESOLVED = Object.freeze({
  core: REF.core,
  tea: '2222222222222222222222222222222222222222',
  extensions: '3333333333333333333333333333333333333333',
  skillsCli: 'sha512-fixture',
});
const REPOS = Object.freeze({
  core: bundle.UPSTREAM.core.repository,
  tea: bundle.UPSTREAM.tea.repository,
  cis: bundle.UPSTREAM.cis.repository,
  extensions: bundle.UPSTREAM.extensions.repository,
});

const CLI_PKG = {
  name: 'skills', version: REF.skillsCli, type: 'module',
  bin: { skills: './bin/cli.mjs' }, engines: { node: '>=22.20.0' },
  dependencies: { 'fixture-dep': '1.0.0' },
};

/** A minimal but complete bundle tree, plus a runtime so AC5 covers it too. */
function makeTree(dir) {
  writeFiles(dir, {
    'bmad-method/skills/bmad/SKILL.md': '---\nname: bmad\n---\n',
    'bmad-method/skills/bmod-method/bmod.toml': '[bmod]\ncode = "method"\nversion = "6.13.0-next"\n',
    'tea/skills/bmod-tea/bmod.toml': '[bmod]\ncode = "tea"\nversion = "4.0.1"\n',
    'ma-bmad-extensions/bmod-ma-atlassian/bmod.toml': '[bmod]\ncode = "ma-atlassian"\nversion = "4.0.0-beta.1"\n',
    'ma-bmad-extensions/tools/validate_customize.py': '# fixture\n',
    'skills-cli/package.json': `${JSON.stringify(CLI_PKG, null, 2)}\n`,
    'skills-cli/bin/cli.mjs': "console.log('fixture');\n",
    'skills-cli/node_modules/fixture-dep/package.json': '{ "name": "fixture-dep", "version": "1.0.0" }\n',
    'runtime/linux-x64/bin/uv': '#!/bin/sh\necho fixture\n',
    'runtime/linux-x64/python/cpython-3.11.18-linux-x86_64-gnu/bin/python3.11': '#!/bin/sh\necho 3.11.18\n',
    'runtime/linux-x64/wheelhouse/wheelhouse-manifest.json': '{"scripts":[],"dependencies":[]}\n',
    'runtime/linux-x64/wheelhouse/linux-x64/fixture-1.0-py3-none-any.whl': 'PK fixture\n',
  });
}

const RUNTIME_RECORDS = [{
  platform: 'linux-x64', item: 'uv', version: '0.13.8',
  archive: 'uv-x86_64-unknown-linux-gnu.tar.gz',
  url: 'https://example.invalid/uv.tar.gz',
  sha256: 'f'.repeat(64),
  path: 'runtime/linux-x64/bin', binary: 'runtime/linux-x64/bin/uv',
}];

function build(dir) {
  makeTree(dir);
  return bundle.writeManifest(dir, {
    bmadRef: REF, repositories: REPOS, resolved: RESOLVED,
    runtime: RUNTIME_RECORDS,
    wheelhouse: { manifest: 'wheelhouse-manifest.json', sha256: 'a'.repeat(64), platforms: ['linux-x64'], scriptCount: 0, dependencies: [] },
    skillsCliPackages: ['fixture-dep@1.0.0'],
  });
}

console.log('\nStory 39.1 AC5: the bundle manifest is a bijection with the tree (FR299)\n');

const dir = tmpDir('base');
const { manifest } = build(dir);

test('a freshly built manifest verifies against its own tree', () => {
  const r = verifyBundle(dir, { manifest });
  assert.ok(r.ok, `expected a clean verification, got:\n    ${r.problems.join('\n    ')}`);
  assert.ok(r.checked > 0, 'nothing was checked, so the pass is vacuous');
});

test('the manifest covers EVERY file in the tree, runtime included', () => {
  const recorded = new Set();
  for (const item of manifest.items) for (const f of item.files) recorded.add(`${item.path}/${f.path}`);
  const onDisk = require('../lib/bundle-verify').listFiles(dir).filter((p) => p !== 'manifest.json');
  assert.deepStrictEqual(onDisk.filter((p) => !recorded.has(p)), [], 'files on disk with no manifest entry');
  assert.ok([...recorded].some((p) => p.startsWith('runtime/')), 'the runtime is not recorded at all');
});

test('every item records source and version, and every file a SHA-256', () => {
  for (const item of manifest.items) {
    assert.ok(item.repository, `${item.name} has no source`);
    assert.ok(item.requestedRef !== undefined, `${item.name} has no version`);
    assert.strictEqual(item.files.length, item.fileCount, `${item.name} fileCount`);
    for (const f of item.files) assert.ok(/^[0-9a-f]{64}$/.test(f.sha256), `${item.name}/${f.path} SHA-256`);
  }
});

// ─── the two directions, each proved by a mutation ───────────────────────────

test('MUTANT a file present in the bundle but absent from the manifest fails', () => {
  const d = tmpDir('extra');
  const { manifest: m } = build(d);
  fs.writeFileSync(path.join(d, 'bmad-method', 'skills', 'STOWAWAY.md'), 'not recorded anywhere\n');
  const r = verifyBundle(d, { manifest: m });
  assert.ok(!r.ok, 'an unrecorded file passed verification');
  assert.ok(r.problems.some((p) => p.includes('STOWAWAY.md') && p.includes('absent from')), `wrong problem: ${r.problems.join('; ')}`);
});

test('MUTANT a manifest entry whose file is missing fails', () => {
  const d = tmpDir('missing');
  const { manifest: m } = build(d);
  fs.rmSync(path.join(d, 'ma-bmad-extensions', 'tools', 'validate_customize.py'));
  const r = verifyBundle(d, { manifest: m });
  assert.ok(!r.ok, 'a missing file passed verification');
  assert.ok(r.problems.some((p) => p.includes('validate_customize.py') && p.includes('missing from the bundle')), `wrong problem: ${r.problems.join('; ')}`);
});

test('MUTANT a file whose bytes changed fails, naming the file', () => {
  const d = tmpDir('tamper');
  const { manifest: m } = build(d);
  fs.writeFileSync(path.join(d, 'skills-cli', 'bin', 'cli.mjs'), "console.log('tampered');\n");
  const r = verifyBundle(d, { manifest: m });
  assert.ok(!r.ok, 'a changed file passed verification');
  assert.ok(r.problems.some((p) => p.includes('cli.mjs') && p.includes('SHA-256 mismatch')), `wrong problem: ${r.problems.join('; ')}`);
});

// ─── omission stays explicit ─────────────────────────────────────────────────

test('an empty cis tag is an omission entry with a reason, never silence', () => {
  assert.deepStrictEqual(manifest.omitted.map((o) => o.name), ['cis']);
  assert.ok(manifest.omitted[0].reason && manifest.omitted[0].reason.length > 10, 'omission carries no reason');
  assert.ok(!manifest.modules.includes('cis'), 'an omitted module is listed as present');
});

test('the extension tree is a recorded module, not a pending note', () => {
  assert.ok(manifest.modules.includes('ma-bmad-extensions'), 'ma-bmad-extensions is not in modules');
  assert.strictEqual(manifest.bmadRef.extensions, 'v4.0.0-beta.1');
  assert.ok(!('pending' in manifest), 'the manifest still carries a `pending` list');
});

test('the tiktoken limitation is recorded in the manifest (AC8)', () => {
  const l = manifest.runtime.limitations;
  assert.ok(Array.isArray(l) && l.length, 'no limitations recorded');
  const t = l.find((x) => x.package === 'tiktoken');
  assert.ok(t, 'tiktoken is not recorded');
  assert.strictEqual(t.pulledInBy, 'bmad-toolsmith', 'the skill that pulls tiktoken in is not named');
  assert.ok(/TIKTOKEN_CACHE_DIR/.test(t.limitation + t.remedy), 'the cache variable is not named');
});

// ─── symbolic links (a bundled CPython contains them) ────────────────────────

function canSymlink() {
  const d = tmpDir('symprobe');
  try { fs.symlinkSync('target', path.join(d, 'link')); return true; }
  catch { return false; } // Windows without Developer Mode / admin
}

if (!canSymlink()) {
  console.log('  - SKIP symbolic link cases: this host does not permit creating symbolic links');
} else {
  test('a symbolic link is RECORDED by its target, and verifies', () => {
    const d = tmpDir('sym');
    fs.mkdirSync(path.join(d, 'runtime', 'linux-x64', 'bin'), { recursive: true });
    fs.writeFileSync(path.join(d, 'runtime', 'linux-x64', 'bin', 'python3.11'), '#!/bin/sh\n');
    fs.symlinkSync('python3.11', path.join(d, 'runtime', 'linux-x64', 'bin', 'python3'));
    const tree = bundle.hashTree(path.join(d, 'runtime', 'linux-x64'), { symlinks: 'record' });
    const link = tree.files.find((f) => f.path === 'bin/python3');
    assert.ok(link, 'the symbolic link was not recorded at all');
    assert.strictEqual(link.symlink, 'python3.11', 'the link target was not recorded');
    assert.strictEqual(link.size, 0, 'a link was given a content size');
  });

  test('MUTANT a repointed symbolic link fails verification', () => {
    const d = tmpDir('sym2');
    const rt = path.join(d, 'runtime', 'linux-x64', 'bin');
    fs.mkdirSync(rt, { recursive: true });
    fs.writeFileSync(path.join(rt, 'python3.11'), '#!/bin/sh\n');
    fs.writeFileSync(path.join(rt, 'python3.9'), '#!/bin/sh\n');
    fs.symlinkSync('python3.11', path.join(rt, 'python3'));
    const manifest = {
      schema: 1,
      items: [{ name: 'runtime/linux-x64', path: 'runtime/linux-x64', ...bundle.hashTree(path.join(d, 'runtime', 'linux-x64'), { symlinks: 'record' }) }],
    };
    fs.writeFileSync(path.join(d, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    assert.ok(verifyBundle(d, { manifest }).ok, 'the unmutated tree did not verify');

    fs.rmSync(path.join(rt, 'python3'));
    fs.symlinkSync('python3.9', path.join(rt, 'python3'));
    const r = verifyBundle(d, { manifest });
    assert.ok(!r.ok, 'a repointed symbolic link passed verification');
    assert.ok(r.problems.some((p) => p.includes('python3') && /points at/.test(p)), `wrong problem: ${r.problems.join('; ')}`);
  });

  test('an ABSOLUTE symbolic link is refused: it points outside the bundle', () => {
    const d = tmpDir('sym3');
    fs.mkdirSync(path.join(d, 'bin'), { recursive: true });
    fs.symlinkSync(process.platform === 'win32' ? 'C:/Windows/System32/cmd.exe' : '/usr/bin/python3', path.join(d, 'bin', 'python3'));
    assert.throws(() => bundle.hashTree(d, { symlinks: 'record' }), /absolute symbolic link/);
  });

  test('a symbolic link that CLIMBS OUT of the tree is refused', () => {
    const d = tmpDir('sym4');
    fs.mkdirSync(path.join(d, 'runtime', 'bin'), { recursive: true });
    fs.symlinkSync('../../../../etc/passwd', path.join(d, 'runtime', 'bin', 'escape'));
    assert.throws(() => bundle.hashTree(d, { symlinks: 'record' }), /escapes the bundle tree/);
  });

  test('a MODULE tree still refuses symbolic links outright (the default is unchanged)', () => {
    const d = tmpDir('sym5');
    fs.mkdirSync(path.join(d, 'skills'), { recursive: true });
    fs.writeFileSync(path.join(d, 'skills', 'real.md'), 'x\n');
    fs.symlinkSync('real.md', path.join(d, 'skills', 'link.md'));
    assert.throws(() => bundle.hashTree(d), /symbolic link in bundle tree/);
  });
}

for (const c of cleanup) { try { bundle.removeTree(c); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
