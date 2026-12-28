#!/usr/bin/env node
/**
 * Story 39.7 — adoption must not take our managed blocks apart.
 *
 * AC1 `persistent_facts` is a DECLARED key at the pinned core, verified not assumed
 * AC2 the installer writes the override: idempotent, collision-safe, removable
 * AC3 each managed block states its own status in its own bytes
 * AC4 the deterministic repair path, on the bytes adoption left behind
 * AC5 the `CLAUDE.md` import rule, so the re-append loop ends
 * AC7 the release fence is mechanical
 * AC8 no scope creep into the block texts
 *
 * AC6 is a recorded [RUN] set, not a test — see the story's verification record.
 *
 * NOT A v7.2.0 REGRESSION (D1). Story 36.7's control run used the PIN's own
 * `SKILL.md` and references on a byte-identical clone and removed the marker
 * pairs too, so the GA skill text is ruled out as the cause. Nothing in this
 * file, the module comments or the record may call this a `v7.2.0` regression.
 * What remains undetermined is named in D2: run-to-run model variance, and the
 * scratch fixture's bytes.
 *
 * Everything here runs offline against committed fixtures. The half of AC2 that
 * needs the real pinned `resolve_customization.py --check` and the Story 36.4
 * contract validator lives in `test/customize-contract-v7.test.js`, which
 * already owns the BMAD v7 tree prerequisite and the uv runner.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FIX = path.join(__dirname, 'fixtures', 'adoption-block-protection');
const COEX_FIX = path.join(__dirname, 'fixtures', 'instruction-file-coexistence');

const mb = require('../lib/inject/marker-block');
const inject = require('../lib/v7-install/inject');
const mf = require('../lib/v7-install/managed-blocks-fact');
const maStandards = require('./helpers/ma-standards-apply');

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.log(`  ✗ ${name}: ${err.message}`);
  }
}
function finish() {
  console.log(`\n  ${passed} passed, ${failures.length} failed`);
  process.exit(failures.length === 0 ? 0 : 1);
}

function mktemp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-7-'));
}
function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}
function blobSha1(buf) {
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}
function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name);
    const d = path.join(to, e.name);
    if (e.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}
/** Every file under `root`, as posix-relative path -> sha256. */
function hashTree(root, prefix = '') {
  const out = {};
  for (const e of fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    const abs = path.join(root, e.name);
    if (e.isDirectory()) Object.assign(out, hashTree(abs, rel));
    else out[rel] = sha256(fs.readFileSync(abs));
  }
  return out;
}

const BLOCK_ARGS = Object.freeze({
  version: '4.0.0',
  modules: ['core-tools', 'method', 'ma-standards', 'ma-ops'],
  uvConfig: '.ma-agents/uv.toml',
  pythonInstallDir: '.ma-agents/runtime/python',
  // Story 39.14: required, never defaulted - see test/install-block-injection.
  requiredPython: '>=3.11,<3.14',
});

// ══════════════════════════════════════════════════════════════════════ AC1
console.log('\nAC1: `persistent_facts` is a declared key on bmad-project-context at bmadRef.core');

const LISTING = JSON.parse(fs.readFileSync(path.join(FIX, 'bmad-project-context-listing.json'), 'utf8'));
const CUSTOMIZE_FILE = path.join(FIX, 'bmad-project-context-customize.toml');
const CUSTOMIZE = fs.readFileSync(CUSTOMIZE_FILE);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

test('the committed snapshot is the pinned commit, and bmadRef.core still names it', () => {
  assert.strictEqual(LISTING.commit, pkg.bmadRef.core,
    'the fixture was recorded at a different commit than package.json bmadRef.core now names; '
    + 're-record it from the new pin rather than editing this assertion');
});

test('the committed customize.toml is verbatim the pinned blob (git blob sha1)', () => {
  const entry = LISTING.entries.find((e) => e.name === 'customize.toml');
  assert.ok(entry, 'the listing records no customize.toml');
  assert.strictEqual(blobSha1(CUSTOMIZE), entry.sha,
    'the committed copy is not byte-identical to the blob the pin records');
});

test('the template.md blob agrees with Story 36.5’s independently pinned copy', () => {
  // Two fixtures, recorded at different times from different commits, naming the
  // same blob. If they ever disagree, one of them drifted.
  const ref = LISTING.references.find((e) => e.name === 'template.md');
  const coex = fs.readFileSync(path.join(COEX_FIX, 'bmad-project-context-template.md'));
  const normalized = Buffer.from(coex.toString('utf8').split(/\r\n/).join('\n'), 'utf8');
  assert.strictEqual(blobSha1(normalized), ref.sha);
});

/**
 * The declared keys of `[workflow]`, read from the snapshot.
 *
 * A deliberately small reader: a bare key at the start of a line, under the
 * `[workflow]` header. It is not a TOML parser and does not need to be — the
 * question is only "is this key declared, and in which table".
 */
function declaredKeys(text) {
  const out = [];
  let table = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) { table = header[1]; continue; }
    const key = line.match(/^([A-Za-z0-9_-]+)\s*=/);
    if (key) out.push({ table, key: key[1], line: raw });
  }
  return out;
}

const DECLARED = declaredKeys(CUSTOMIZE.toString('utf8'));

test('AC1 PASS CONDITION: [workflow] persistent_facts is declared, and has not moved', () => {
  const hit = DECLARED.filter((d) => d.key === mf.FACT_KEY);
  assert.strictEqual(hit.length, 1,
    `${mf.FACT_KEY} is declared ${hit.length} times in the pinned customize.toml; expected exactly one. `
    + 'If it is ABSENT, Story 39.7 writes NOTHING to that file and returns to the PO (FR303: an '
    + 'undeclared key is never written).');
  assert.strictEqual(hit[0].table, mf.FACT_TABLE,
    `${mf.FACT_KEY} has moved out of [${mf.FACT_TABLE}] and into [${hit[0].table}]`);
  // Recorded verbatim, so the record and the test cannot disagree about it.
  assert.strictEqual(hit[0].line.trim(), 'persistent_facts = []');
});

test('the override names exactly that table and key', () => {
  assert.deepStrictEqual([...mf.FACT_KEY_PATH], [mf.FACT_TABLE, mf.FACT_KEY]);
  assert.strictEqual(mf.FACT_FULL_KEY, 'workflow.persistent_facts');
});

test('D5: bmad-project-context ships NO workflow.md, so render_skill.py is not a guard', () => {
  const names = LISTING.entries.map((e) => e.name);
  assert.ok(!names.includes('workflow.md'),
    'the skill now ships a workflow.md; D5 says the record must state which case holds, so '
    + 're-read it and update the record rather than this assertion');
  assert.ok(names.includes('customize.toml'));
});

// ══════════════════════════════════════════════════════════════════════ AC2
console.log('\nAC2: the installer writes the override, idempotently and removably');

test('a fresh write produces one [workflow] header, one marker pair and one key', () => {
  const root = mktemp();
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.WROTE, JSON.stringify(r));
  const text = fs.readFileSync(mf.factOverridePath(root), 'utf8');
  assert.strictEqual((text.match(/^\[workflow\]$/gm) || []).length, 1);
  assert.strictEqual((text.match(/^# ma-agents:start workflow\.persistent_facts$/gm) || []).length, 1);
  assert.strictEqual((text.match(/^# ma-agents:end$/gm) || []).length, 1);
  assert.strictEqual((text.match(/^persistent_facts = \[$/gm) || []).length, 1);
});

test('D6: the fact names BOTH marker pairs and BOTH files, explicitly', () => {
  const t = mf.factText();
  for (const m of [mb.MA_AGENTS_MARKERS.start, mb.MA_AGENTS_MARKERS.end,
    mb.MA_STANDARDS_MARKERS.start, mb.MA_STANDARDS_MARKERS.end]) {
    assert.ok(t.includes(m), `the fact does not name ${m}`);
  }
  for (const f of mf.MANAGED_FILES) assert.ok(t.includes(f), `the fact does not name ${f}`);
  // The four verbs the two findings named between them, plus the one observed.
  for (const verb of ['de-duplicate', 'relocate', 'rewrite', 'delete']) {
    assert.ok(new RegExp(`\\b${verb}`).test(t), `the fact does not forbid ${verb}`);
  }
});

test('D1: nothing written to the project calls this a v7.2.0 regression', () => {
  const text = mf.buildFactBlock();
  assert.doesNotMatch(text, /7\.2\.0/);
  assert.doesNotMatch(text, /regression/i);
});

test('a re-run reports `unchanged` and leaves the file byte-identical', () => {
  const root = mktemp();
  mf.writeFactOverride({ projectRoot: root });
  const file = mf.factOverridePath(root);
  const before = fs.readFileSync(file);
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.UNCHANGED);
  assert.ok(fs.readFileSync(file).equals(before));
});

test('a user value already in the key is a COLLISION: byte-identical, and reported', () => {
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const original = '# my own notes\n[workflow]\npersistent_facts = ["mine"]\n';
  fs.writeFileSync(file, original);
  const before = fs.readFileSync(file);
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.REFUSED_COLLISION);
  assert.ok(fs.readFileSync(file).equals(before), 'the file was not left byte-identical');
  const kinds = r.collisions.map((c) => c.kind);
  assert.deepStrictEqual(kinds, [mf.COLLISION_DUPLICATE_KEY]);
  assert.strictEqual(r.collisions[0].line, 3);
  assert.match(r.collisions[0].detail, /user\.toml/, 'the collision does not say where the user should put theirs');
});

test('a user [workflow] table is NOT a collision: the key goes inside it, no second header', () => {
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '[workflow]\nactivation_steps_prepend = ["read me"]\n');
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.WROTE, JSON.stringify(r.collisions));
  const text = fs.readFileSync(file, 'utf8');
  assert.strictEqual((text.match(/^\[workflow\]$/gm) || []).length, 1, 'a second [workflow] header was written');
  assert.ok(text.includes('activation_steps_prepend = ["read me"]'), 'the user key was lost');
});

test('a file that does not parse is refused, not healed', () => {
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '[workflow\nbroken = \n');
  const before = fs.readFileSync(file);
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.REFUSED_INVALID_TOML);
  assert.ok(fs.readFileSync(file).equals(before));
});

test('uninstall removes exactly the bracketed region: every other byte is identical', () => {
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const original = '# my own notes\n\n[workflow]\nactivation_steps_prepend = ["read me"]\n\n[agent]\nname = "mine"\n';
  fs.writeFileSync(file, original);
  const originalHash = sha256(Buffer.from(original, 'utf8'));
  assert.strictEqual(mf.writeFactOverride({ projectRoot: root }).outcome, mf.WROTE);
  assert.notStrictEqual(sha256(fs.readFileSync(file)), originalHash, 'the write changed nothing');
  const r = mf.removeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.REMOVED);
  assert.strictEqual(sha256(fs.readFileSync(file)), originalHash,
    'removal did not restore the surrounding bytes exactly');
});

test('uninstall deletes a file that was only ever ours', () => {
  const root = mktemp();
  mf.writeFactOverride({ projectRoot: root });
  const r = mf.removeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.DELETED);
  assert.ok(!fs.existsSync(mf.factOverridePath(root)));
});

test('the `.user.toml` layer is never opened or written', () => {
  const root = mktemp();
  const user = path.join(root, '_bmad', 'custom', `${mf.FACT_SKILL}.user.toml`);
  fs.mkdirSync(path.dirname(user), { recursive: true });
  const mine = 'persistent_facts = ["my own standing fact"]\n';
  fs.writeFileSync(user, mine);
  mf.writeFactOverride({ projectRoot: root });
  mf.removeFactOverride({ projectRoot: root });
  assert.strictEqual(fs.readFileSync(user, 'utf8'), mine);
});

test('a region moved OUT of [workflow] is a collision, not a silent no-op', () => {
  // THE SILENT FAILURE. `persistent_facts` is a BARE key, so what it means is
  // decided entirely by the table header above it. Under `[agent]` it is
  // `agent.persistent_facts`: valid TOML, no parse error, and the fact never
  // reaches the skill. Reporting `unchanged` there would be the installer
  // asserting the mitigation is in place while it is off.
  for (const [name, content] of [
    ['under another table', `[agent]\n${mf.buildFactBlock('F')}\n`],
    ['at root scope', `${mf.buildFactBlock('F')}\n`],
  ]) {
    const root = mktemp();
    const file = mf.factOverridePath(root);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    const before = fs.readFileSync(file);
    const r = mf.writeFactOverride({ projectRoot: root });
    assert.strictEqual(r.outcome, mf.REFUSED_COLLISION, name);
    assert.deepStrictEqual(r.collisions.map((c) => c.kind), [mf.COLLISION_BLOCK_WRONG_TABLE], name);
    assert.ok(fs.readFileSync(file).equals(before), `${name}: the file was written anyway`);
  }
});

test('`workflow` already made a table by a DOTTED key is a collision, not a broken file', () => {
  // A second `[workflow]` header after `workflow.foo = 1` is a file TOML
  // refuses. Restructuring the user's keys to make room is not ours to do.
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'workflow.activation_steps_prepend = ["x"]\n');
  const before = fs.readFileSync(file);
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.REFUSED_COLLISION);
  assert.deepStrictEqual(r.collisions.map((c) => c.kind), [mf.COLLISION_TABLE_FROM_DOTTED_KEY]);
  assert.strictEqual(r.collisions[0].line, 1, 'the line points into the generated file, not the user\'s');
  assert.ok(fs.readFileSync(file).equals(before));
});

test('a HALF block is reported as a half block and nothing else', () => {
  // With no end marker there is no region to exclude from the scan, so the
  // scanner reads OUR OWN key line as a competing definition and tells the
  // user to move a fact that ma-agents itself wrote.
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `[workflow]\n${mf.FACT_MARKER_BEGIN}\n${mf.FACT_KEY} = ["x"]\n`);
  const r = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(r.outcome, mf.REFUSED_COLLISION);
  assert.deepStrictEqual(r.collisions.map((c) => c.kind), [mf.COLLISION_HALF_BLOCK]);
});

test('a CRLF file stays all-CRLF, and the second run is still byte-identical', () => {
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const original = '[workflow]\r\nactivation_steps_prepend = ["x"]\r\n';
  fs.writeFileSync(file, original);
  assert.strictEqual(mf.writeFactOverride({ projectRoot: root }).outcome, mf.WROTE);
  const first = fs.readFileSync(file);
  const text = first.toString('utf8');
  assert.ok(/\r\n/.test(text) && !/[^\r]\n/.test(text), 'the write left mixed line endings');
  assert.strictEqual(mf.writeFactOverride({ projectRoot: root }).outcome, mf.UNCHANGED);
  assert.ok(fs.readFileSync(file).equals(first), 'the second run moved bytes');
  mf.removeFactOverride({ projectRoot: root });
  assert.strictEqual(fs.readFileSync(file, 'utf8'), original, 'the CRLF round-trip lost bytes');
});

test('uninstall NEVER deletes a file carrying the user’s own comments', () => {
  // NFR2. An empty table header is something this writer adds itself and
  // configures nothing; a comment is the user's and may be the only reason
  // the file exists.
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '# my own notes\n# see the team doc\n');
  mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(mf.removeFactOverride({ projectRoot: root }).outcome, mf.REMOVED);
  assert.ok(fs.existsSync(file), 'a file holding only the user’s comments was DELETED');
  assert.ok(fs.readFileSync(file, 'utf8').includes('# my own notes'));
});

test('the install record reports the region on DISK, not this run’s outcome', () => {
  // A run that refuses over a collision leaves a region an EARLIER run wrote.
  // Deriving the record from the outcome would flip it to absent, after which
  // uninstall skips the file and the region stays in the user's file for good.
  const root = mktemp();
  const file = mf.factOverridePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  mf.writeFactOverride({ projectRoot: root });
  fs.appendFileSync(file, `\n[other]\n${mf.FACT_KEY} = ["theirs"]\n`);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('[other]', '[workflow]'));          // their key, in our table, outside our markers
  const again = mf.writeFactOverride({ projectRoot: root });
  assert.strictEqual(again.outcome, mf.REFUSED_COLLISION);
  const found = mf.findFactBlock(fs.readFileSync(file, 'utf8'));
  assert.ok(found && found.end !== null, 'the earlier region is gone; nothing left to orphan');
  assert.strictEqual(mf.removeFactOverride({ projectRoot: root }).outcome, mf.REMOVED,
    'the region an earlier run wrote must still be removable');
});

// ══════════════════════════════════════════════════════════════════════ AC3
console.log('\nAC3: each block states its own status in its own bytes');

test('the installer’s block body opens with the tool-managed line', () => {
  const body = inject.blockBody(BLOCK_ARGS);
  assert.strictEqual(body.split('\n')[0], mb.managedNotice('ma-agents'));
});

test('the ma-standards writer’s block body opens with its own tool-managed line', () => {
  const root = mktemp();
  maStandards.apply(root, '## Engineering standards\n\n- Rule.', { files: ['AGENTS.md'] });
  const found = mb.findBlock(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), mb.MA_STANDARDS_MARKERS);
  assert.strictEqual(found.text.split('\n')[1], mb.managedNotice('ma-standards'));
});

test('the line is the FIRST line inside the markers in EVERY file each writer writes', () => {
  const root = mktemp();
  // Every optional target has to exist to be written at all, and CLAUDE.md must
  // not be import-only or AC5 skips it — which is itself asserted below.
  for (const rel of [...inject.OPTIONAL]) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, '# existing\n\nUser prose.\n');
  }
  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  const files = res.written.map((w) => w.file);
  assert.deepStrictEqual(files.sort(), ['.clinerules', '.github/copilot-instructions.md', 'AGENTS.md', 'CLAUDE.md']);
  for (const rel of files) {
    const text = fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');
    const found = mb.findBlock(text, mb.MA_AGENTS_MARKERS);
    assert.ok(found, `${rel}: no ma-agents block`);
    assert.strictEqual(found.text.split('\n')[1], mb.managedNotice('ma-agents'), `${rel}: wrong first line`);
  }
  maStandards.apply(root, '## Engineering standards\n\n- Rule.');
  for (const rel of maStandards.MARKDOWN_FILES) {
    const text = fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');
    const found = mb.findBlock(text, mb.MA_STANDARDS_MARKERS);
    assert.ok(found, `${rel}: no ma-standards block`);
    assert.strictEqual(found.text.split('\n')[1], mb.managedNotice('ma-standards'), `${rel}: wrong first line`);
  }
});

test('the notice forbids all four verbs, and names the owner', () => {
  for (const [owner, who] of Object.entries(mb.MANAGED_OWNERS)) {
    const n = mb.managedNotice(owner);
    assert.ok(n.includes(who), `${owner}: the notice does not name its owner`);
    for (const verb of ['de-duplicate', 'relocate', 'rewrite', 'delete']) {
      assert.ok(n.includes(verb), `${owner}: the notice does not forbid ${verb}`);
    }
  }
});

test('an unknown owner is refused rather than given a blank notice', () => {
  assert.throws(() => mb.managedNotice('bmad-project-context'), /unknown managed-block owner/);
});

test('the notice survives in a project with no `_bmad/` at all', () => {
  const root = mktemp();
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.ok(!fs.existsSync(path.join(root, '_bmad')), 'the injection created a _bmad/');
  assert.ok(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8').includes(mb.managedNotice('ma-agents')));
});

// ══════════════════════════════════════════════════════════════════════ AC4
console.log('\nAC4: deterministic repair, on the bytes adoption left behind');

const POST = path.join(FIX, 'post-adopt-run1');
const POST_CLAUDE_SHA = '336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49';

test('the committed post-adopt CLAUDE.md is the EXACT file 36.5 and 36.7 both recorded', () => {
  assert.strictEqual(sha256(fs.readFileSync(path.join(POST, 'CLAUDE.md'))), POST_CLAUDE_SHA);
});

test('the committed post-adopt AGENTS.md has the shape 36.7 described for run 1', () => {
  const text = fs.readFileSync(path.join(POST, 'AGENTS.md'), 'utf8');
  assert.strictEqual(mb.findBlock(text, mb.MA_AGENTS_MARKERS), null, 'a ma-agents pair survives');
  assert.strictEqual(mb.findBlock(text, mb.MA_STANDARDS_MARKERS), null, 'a ma-standards pair survives');
  assert.ok(text.includes('<!-- bmad:context -->'), 'no upstream block');
  // The trunk rule, verbatim, as run 1 moved it (run 2 rewrote it).
  assert.ok(text.includes('- Work on a feature branch in a git worktree; never commit to `main`.'));
});

test('REPAIR: the next install restores the ma-agents block exactly once, and nothing else moves', () => {
  const root = mktemp();
  copyTree(POST, root);
  const before = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  const after = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');

  assert.ok(after.startsWith(before), 'the repair rewrote bytes that were already there');
  assert.strictEqual((after.match(/^<!-- ma-agents:start -->$/gm) || []).length, 1);
  assert.strictEqual((after.match(/^<!-- ma-agents:end -->$/gm) || []).length, 1);
  assert.ok(after.includes('<!-- bmad:context -->'), 'the upstream block was disturbed');
  // `## Team notes` and its line, which appear NOWHERE else in the fixture.
  // An earlier version asserted a line the `<!-- bmad:context -->` block also
  // carries, so it could not tell "the user's prose survived" from "the
  // upstream block survived".
  assert.ok(/^## Team notes$/m.test(after), 'the user section was lost');
  assert.strictEqual((after.match(/Ask before adding a dependency\./g) || []).length, 2,
    'the fixture no longer carries this line in both the upstream block and the user section');
  assert.strictEqual(mb.findBlock(after, mb.MA_AGENTS_MARKERS).text.split('\n')[1],
    mb.managedNotice('ma-agents'));
  // AC5 and AC4 together: the reduced CLAUDE.md keeps its single import line.
  assert.strictEqual(sha256(fs.readFileSync(path.join(root, 'CLAUDE.md'))), POST_CLAUDE_SHA,
    'the repair wrote into the reduced CLAUDE.md');
  assert.deepStrictEqual(res.skipped.map((s) => s.file), ['CLAUDE.md']);
  assert.deepStrictEqual(res.written.map((w) => w.file), ['AGENTS.md']);
  assert.strictEqual(res.written[0].action, 'appended');
});

test('REPAIR: a second run reports `unchanged` and writes nothing', () => {
  const root = mktemp();
  copyTree(POST, root);
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  const snapshot = hashTree(root);
  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.deepStrictEqual(res.written.map((w) => w.action), ['unchanged']);
  assert.deepStrictEqual(hashTree(root), snapshot, 'the second run changed a file');
});

test('D4: the repair works with no `_bmad/` and no override file anywhere', () => {
  const root = mktemp();
  copyTree(POST, root);
  assert.ok(!fs.existsSync(path.join(root, '_bmad')));
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), mb.MA_AGENTS_MARKERS));
});

// ══════════════════════════════════════════════════════════════════════ AC5
test('a HALF-MANGLED marker pair is reported per file; the install is not taken down', () => {
  // The shape an adoption run leaves when it deletes one line of a pair
  // instead of both. Throwing here aborts `install` at step 8 — after the
  // skills are on disk and BEFORE install.json is written, leaving a project
  // `uninstall` then treats as "nothing installed".
  for (const broken of [
    '# A\n\n<!-- ma-agents:start -->\nstranded\n',
    '# A\n\n<!-- ma-agents:end -->\n',
    '# A\n\n<!-- ma-agents:start -->\nx\n<!-- ma-agents:end -->\n<!-- ma-agents:start -->\ny\n<!-- ma-agents:end -->\n',
  ]) {
    const root = mktemp();
    fs.writeFileSync(path.join(root, 'AGENTS.md'), broken);
    const before = fs.readFileSync(path.join(root, 'AGENTS.md'));
    let res;
    assert.doesNotThrow(() => { res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS }); },
      `the install threw on ${JSON.stringify(broken.slice(0, 40))}`);
    assert.deepStrictEqual(res.skipped.map((s) => s.file), ['AGENTS.md']);
    assert.match(res.skipped[0].reason, /left untouched/);
    assert.ok(fs.readFileSync(path.join(root, 'AGENTS.md')).equals(before),
      'a file with unpaired markers was written to anyway');
  }
});

console.log('\nAC5: the CLAUDE.md import rule, so the loop ends');

test('a mangled AGENTS.md plus an importing CLAUDE.md: no throw, and CLAUDE.md gets the block', () => {
  // FOUND IN REVIEW, AFTER THE PR OPENED. The per-file catch added for the
  // splice did not cover the AC5 branch, which reads AGENTS.md through
  // `currentBlock` BEFORE the splice is reached — `findBlock` -> `locate`
  // throws on an unbalanced pair, so the whole install went down in the exact
  // scenario this story exists for: an adoption run deleting one line of a
  // pair. The targets are walked in order, so AGENTS.md has already been
  // attempted and skipped (nothing written) by the time CLAUDE.md asks.
  const root = mktemp();
  fs.writeFileSync(path.join(root, 'AGENTS.md'), `${mb.MA_AGENTS_MARKERS.start}\n## ma-agents\nstuff\n`);
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), 'some prose\n\n@AGENTS.md\n');
  const agentsBefore = fs.readFileSync(path.join(root, 'AGENTS.md'));

  let res;
  assert.doesNotThrow(() => { res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS }); },
    'the AC5 branch took the install down on a mangled AGENTS.md');
  assert.deepStrictEqual(res.skipped.map((s) => s.file), ['AGENTS.md']);
  assert.deepStrictEqual(res.written.map((w) => w.file), ['CLAUDE.md'],
    'CLAUDE.md was skipped too, so the instructions are in NEITHER file');
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
    'no block in CLAUDE.md, and none in AGENTS.md either');
  assert.ok(fs.readFileSync(path.join(root, 'AGENTS.md')).equals(agentsBefore),
    'the mangled file was written to anyway');
  // The predicate itself, so the decision is pinned and not only its effect.
  assert.strictEqual(inject.primaryHoldsBlock(path.join(root, 'AGENTS.md')), false);
});


function withClaude(text) {
  const root = mktemp();
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), text);
  return root;
}

test('CLAUDE.md with prose AND an @AGENTS.md import gets no block; the import is left', () => {
  const root = withClaude('# CLAUDE.md\n\n@AGENTS.md\n\nPrefer small pull requests.\n');
  const before = fs.readFileSync(path.join(root, 'CLAUDE.md'));
  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.ok(fs.readFileSync(path.join(root, 'CLAUDE.md')).equals(before), 'CLAUDE.md was written');
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), mb.MA_AGENTS_MARKERS));
  assert.deepStrictEqual(res.skipped.map((s) => s.file), ['CLAUDE.md']);
  assert.match(res.skipped[0].reason, /imports `AGENTS\.md`/);
});

test('`@./AGENTS.md` is the same import; a look-alike is not', () => {
  const yes = withClaude('@./AGENTS.md\n\nProse.\n');
  assert.deepStrictEqual(inject.injectBlock({ projectRoot: yes, ...BLOCK_ARGS }).skipped.map((s) => s.file),
    ['CLAUDE.md']);
  // `@agents.md` IS the import on NTFS and APFS, which is where this installer
  // runs, so it belongs with the matches above rather than the near-misses.
  assert.deepStrictEqual(
    inject.injectBlock({ projectRoot: withClaude('@agents.md\n\nProse.\n'), ...BLOCK_ARGS })
      .skipped.map((s) => s.file),
    ['CLAUDE.md'], 'a case-different import was treated as prose');
  for (const no of ['@AGENTS.md.bak\n\nProse.\n', 'See @AGENTS.md for more.\n\nProse.\n', '@AGENTS.markdown\n\nProse.\n']) {
    const root = withClaude(no);
    const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
    assert.deepStrictEqual(res.skipped, [], `treated as an import: ${JSON.stringify(no)}`);
    assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
      `no block written for ${JSON.stringify(no)}`);
  }
});

test('the conjunct is real: with no block in AGENTS.md, CLAUDE.md still gets one', () => {
  // THROUGH `injectBlock`. The first version of this re-implemented the
  // predicate inline and asserted the re-implementation was false — which
  // would have stayed green with `&& currentBlock(primaryAbs) !== null`
  // deleted from the rule, the one thing it claims to prove.
  const root = withClaude('@AGENTS.md\n\nProse.\n');
  // AGENTS.md exists and holds no ma-agents block. `--no-inject` is not
  // expressible per file, so the state is built directly — and the file is
  // made unwritable afterwards so the run CANNOT satisfy the import by
  // writing the block into AGENTS.md on this pass.
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# A\n\nNothing of ours here.\n');
  const res = inject.injectBlock({
    projectRoot: root,
    ...BLOCK_ARGS,
    // The rule asks about AGENTS.md BEFORE this run writes it, so a stub that
    // reports "still no block there" is what the conjunct is being tested on.
    splice: (abs, markers, body) => (path.basename(abs) === 'AGENTS.md'
      ? 'appended'
      : mb.spliceFile(abs, markers, body)),
  });
  assert.deepStrictEqual(res.skipped, [], 'CLAUDE.md was skipped with no block in AGENTS.md');
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
    'CLAUDE.md got no block, though AGENTS.md holds none either');
});

test('a legacy block in CLAUDE.md is TAKEN OUT when the rule starts skipping that file', () => {
  // The gap this closes. `uninstall` only visits files the install record says
  // were WRITTEN; once the rule starts skipping CLAUDE.md, a block an earlier
  // version put there drops out of that list and nothing would ever remove it.
  // So the skip removes it, which is also what "one copy, in AGENTS.md" means.
  const root = mktemp();
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), '# CLAUDE.md\n\nProse.\n');
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# A\n\nProse.\n');
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
    'setup failed: no legacy block to remove');
  // The user (or adoption) later adds the import; the installer stops writing.
  fs.appendFileSync(path.join(root, 'CLAUDE.md'), '\n@AGENTS.md\n');

  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.deepStrictEqual(res.skipped.map((s) => s.file), ['CLAUDE.md']);
  assert.match(res.skipped[0].reason, /already here was removed/);
  const claude = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');
  assert.strictEqual(mb.findBlock(claude, mb.MA_AGENTS_MARKERS), null,
    'the stale copy is still in CLAUDE.md, where uninstall will never look');
  assert.ok(claude.includes('@AGENTS.md'), 'the import was taken with it');
  assert.ok(claude.includes('Prose.'), 'user prose was taken with it');
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
    'and AGENTS.md must still hold the one remaining copy');
});

test('THE LOOP ENDS: repair, reduce to the import, repair again — no second block, no second import', () => {
  const root = mktemp();
  copyTree(POST, root);
  for (let i = 0; i < 3; i++) {
    inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
    // adoption reduces CLAUDE.md again
    fs.writeFileSync(path.join(root, 'CLAUDE.md'), '@AGENTS.md\n');
  }
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  const claude = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');
  assert.strictEqual(claude, '@AGENTS.md\n');
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  assert.strictEqual((agents.match(/^<!-- ma-agents:start -->$/gm) || []).length, 1);
});

// ══════════════════════════════════════════════════════════════════════ AC7
console.log('\nAC7: the release fence is mechanical');

const {
  publishBlockers, rowStatus, STORY_ROW, LATEST_TAG, DONE,
} = require('../scripts/release-fence');
const SPRINT = path.join(ROOT, '_bmad-output', 'implementation-artifacts', 'sprint-status.yaml');

// WHAT THE LIVE TRACKER SAYS RIGHT NOW. The tests below assert the fence
// AGREES WITH IT, in whichever direction it points — they do not assert the
// row's value. A test written as "the fence is shut" would be correct today
// and would go red FOREVER the moment the PO moves the row to `done`, which is
// the one event this whole mechanism exists to allow. A fence that breaks its
// own suite when it opens is not evidence of anything.
const LIVE = rowStatus(fs.readFileSync(SPRINT, 'utf8'), STORY_ROW);

test('the tracker row this story is fenced by exists, exactly once', () => {
  assert.strictEqual(LIVE.found, true, `no ${STORY_ROW} row in sprint-status.yaml`);
  assert.strictEqual(LIVE.hits.length, 1, `${LIVE.hits.length} rows for ${STORY_ROW}`);
  assert.ok(LIVE.status, 'the row has no status');
});

test('the live `latest` fence agrees with the live tracker row', () => {
  const blockers = publishBlockers({ tag: LATEST_TAG, sprintStatusFile: SPRINT });
  if (LIVE.status === DONE) {
    assert.deepStrictEqual(blockers, [], 'the row is `done` and the fence is still shut');
  } else {
    assert.ok(blockers.length > 0, `the row is \`${LIVE.status}\` and the fence is open`);
    assert.ok(blockers.some((b) => b.includes(STORY_ROW)));
  }
});

test('a `latest` publish with NO --tag is fenced too (npm publishes to `latest` by default)', () => {
  for (const tag of [null, undefined]) {
    const blockers = publishBlockers({ tag, sprintStatusFile: tempRow('backlog') });
    assert.ok(blockers.length > 0, `no --tag (${tag}) walked past the fence`);
  }
});

test('a tracker that contradicts itself about the row is a BLOCK', () => {
  const root = mktemp();
  const copy = path.join(root, 'dup.yaml');
  fs.writeFileSync(copy, `development_status:\n  ${STORY_ROW}: done\n  ${STORY_ROW}: backlog\n`);
  const blockers = publishBlockers({ tag: LATEST_TAG, sprintStatusFile: copy });
  assert.ok(blockers.length > 0, 'first-match-wins opened the fence on a file that says `backlog` last');
  assert.ok(blockers.some((b) => /2 .*rows|contradicts/.test(b)));
});

/** A copy of the live tracker with this story's row forced to `state`. */
function tempRow(state) {
  const copy = path.join(mktemp(), 'sprint-status.yaml');
  fs.writeFileSync(copy, fs.readFileSync(SPRINT, 'utf8')
    .replace(new RegExp(`^(\\s{2}${STORY_ROW}:\\s*)\\S+`, 'm'), `$1${state}`));
  return copy;
}

test('`beta` is not fenced by this story', () => {
  assert.deepStrictEqual(publishBlockers({ tag: 'beta', sprintStatusFile: SPRINT }), []);
});

test('MUTANT: flipping the row to `done` opens the fence, and only then', () => {
  const root = mktemp();
  const copy = path.join(root, 'sprint-status.yaml');
  const text = fs.readFileSync(SPRINT, 'utf8');
  for (const [state, expectOpen] of [['done', true], ['review', false], ['backlog', false], ['in-progress', false]]) {
    fs.writeFileSync(copy, text.replace(new RegExp(`^(\\s{2}${STORY_ROW}:\\s*)\\S+`, 'm'), `$1${state}`));
    const blockers = publishBlockers({ tag: LATEST_TAG, sprintStatusFile: copy });
    assert.strictEqual(blockers.length === 0, expectOpen, `row=${state} gave ${JSON.stringify(blockers)}`);
  }
});

test('a missing tracker file is a BLOCK, never an open fence', () => {
  const blockers = publishBlockers({ tag: LATEST_TAG, sprintStatusFile: path.join(mktemp(), 'nope.yaml') });
  assert.ok(blockers.length > 0);
  assert.ok(blockers.some((b) => /cannot be read|not found/i.test(b)));
});

/**
 * A scratch copy of the shipped publish script, with BOTH of its inputs pinned.
 *
 * Story 39.8 (the PO's acceptance of 39.7 AC6 as INCONCLUSIVE) moved the tracker
 * row to `done`, and that broke the earlier form of the test below. It spawned
 * the script against the LIVE repository root and asserted the 39.7 refusal only
 * `if (LIVE.status !== DONE)` — which was right while the row could still say
 * `backlog`, and became permanently vacuous the moment it said `done`, because a
 * tracker row does not move backwards. Mutant m11 ("the publish script stops
 * calling the fence") then survived: with the row `done` the fence emits nothing,
 * so deleting the call changed nothing the live-root spawn could see, and the
 * `decide()` pre-release rule satisfied exit-1 on its own.
 *
 * TWO INPUTS DECIDE WHAT THE SCRIPT PRINTS: `package.json`'s version (the FR281
 * rule in `decide()`) and the tracker row (the fence). Pinning both is what lets
 * a case exist in which the FENCE IS THE ONLY THING REFUSING — the only context
 * where m11 is observable. It also makes these cases immune to Story 39.5's
 * `4.0.0` version bump, which would otherwise disarm the live-root assertions
 * and drop the script through to a real `npm publish`.
 *
 * Still a spawn of the REAL script, deliberately: the first version of this test
 * grepped publish-npm.js for `require('./release-fence')` and `publishBlockers`,
 * and the mutant that replaced the call with `const blockers = [];` left both
 * strings in place and survived. Nothing short of executing it is enough.
 *
 * @param {{version: string, row: string}} input
 * @returns {string} the scratch root to run `scripts/publish-npm.js` from
 */
function scratchPublishRoot({ version, row }) {
  const root = mktemp();
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  for (const f of ['publish-npm.js', 'release-fence.js']) {
    fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(root, 'scripts', f));
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  pkg.version = version;
  fs.writeFileSync(path.join(root, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  const tracker = path.join(root, '_bmad-output', 'implementation-artifacts');
  fs.mkdirSync(tracker, { recursive: true });
  fs.writeFileSync(path.join(tracker, 'sprint-status.yaml'),
    fs.readFileSync(SPRINT, 'utf8')
      .replace(new RegExp(`^(\\s{2}${STORY_ROW}:\\s*)\\S+`, 'm'), `$1${row}`));
  return root;
}

/**
 * Run that scratch copy. `npm` is taken OFF THE PATH for the duration: if a
 * mutant ever walks past every refusal, the script must fail to find npm rather
 * than reach the registry from inside a unit test. The assertions below still
 * catch the walk-past — this only decides whether it costs a network call.
 */
function spawnPublish(root, args) {
  const env = { ...process.env, PATH: path.join(root, 'no-npm-here'), Path: path.join(root, 'no-npm-here') };
  return require('child_process').spawnSync(
    process.execPath, [path.join(root, 'scripts', 'publish-npm.js'), ...args],
    { cwd: root, encoding: 'utf8', env },
  );
}

test('MUTANT m11: with the version rule satisfied, the FENCE is the only thing refusing `--tag latest`', () => {
  // The version is a plain release, so `decide()` returns ok and contributes
  // NOTHING. Every byte of this refusal comes from the fence. Delete the
  // `publishBlockers` call from the shipped script and this case goes red.
  const root = scratchPublishRoot({ version: '4.0.0', row: 'backlog' });
  const r = spawnPublish(root, ['--tag', 'latest', '--dry-run']);
  assert.strictEqual(r.status, 1, `expected a refusal; got exit ${r.status}\n${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /publish refused:/, 'the script did not refuse at all');
  assert.match(r.stderr, new RegExp(STORY_ROW), 'the refusal did not come from the fence');
  assert.doesNotMatch(r.stderr, /pre-release/, 'the version rule refused too; this case must isolate the fence');
  assert.doesNotMatch(`${r.stdout}${r.stderr}`, /running: npm publish/, 'npm was reached anyway');
});

test('the shipped script lets `--tag latest` past the FENCE once the row is `done`, and then only the version rule speaks', () => {
  // The other half of the pair, and the AC4 property Story 39.8 delivered: with
  // the row `done` the fence contributes nothing and its story id is absent from
  // the refusal. The pre-release version is what still refuses — correct, and
  // Story 39.5's business, not this fence's.
  const root = scratchPublishRoot({ version: '4.0.0-beta.1', row: DONE });
  const r = spawnPublish(root, ['--tag', 'latest', '--dry-run']);
  assert.strictEqual(r.status, 1, `expected a refusal; got exit ${r.status}\n${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /pre-release/, 'the FR281 version rule stopped refusing');
  assert.doesNotMatch(r.stderr, new RegExp(STORY_ROW), 'the fence is still naming the 39.7 row');
  assert.doesNotMatch(`${r.stdout}${r.stderr}`, /running: npm publish/, 'npm was reached anyway');
});

// NO CASE SPAWNS THE SCRIPT AGAINST THE LIVE REPOSITORY ROOT ANY MORE, and that
// is the second half of the Story 39.8 fix. A live-root spawn asserting "the
// real tree refuses a `latest` publish" is a claim with an expiry date: Story
// 39.5 bumps `package.json` to `4.0.0`, the FR281 pre-release rule stops
// refusing, the fence is already open — and the script falls through to a REAL
// `npm publish --dry-run`, so a unit test reaches the registry and quietly stops
// asserting what it was written to assert. Both cases above pin the version and
// the row instead, so neither the bump nor the row can disarm them.

// ══════════════════════════════════════════════════════════════════════ AC8
console.log('\nAC8: no scope creep into the block texts');

// Story 41.3 RE-BASELINED this guard; it is not weakened. 39.7 wrote it to
// stop ITSELF creeping into the block text, on the rule that the story
// changing what a block SAYS must be the story that owns that decision. 41.3
// is that story: it restores the behavioural rules the move to v7 dropped. So
// the header lines stay pinned literally, exactly as before, and the restored
// rules are pinned by SHAPE - their section headings and a length ceiling -
// rather than word for word. Wording inside a rule is prose and may be
// improved; adding a fifth section, or letting the block grow without anyone
// noticing, still fails here. The ceiling is the point: every line is paid for
// on every turn of every agent in the project.
test('apart from AC3’s line and 41.3’s rules, the installer’s block header is unchanged', () => {
  const body = inject.blockBody(BLOCK_ARGS);
  const lines = body.split('\n');
  assert.strictEqual(lines[0], mb.managedNotice('ma-agents'));
  assert.strictEqual(lines[1], '');
  const ruleCount = inject.BEHAVIOUR_RULES.length;
  assert.deepStrictEqual(lines.slice(-ruleCount), [...inject.BEHAVIOUR_RULES],
    'the block must end with the 41.3 behaviour rules, verbatim');
  assert.strictEqual(lines[lines.length - ruleCount - 1], '',
    'a blank line must separate the header from the rules');
  assert.deepStrictEqual(lines.slice(2, -(ruleCount + 1)), [
    '## ma-agents',
    '',
    'Installed by ma-agents 4.0.0. Modules: core-tools, method, ma-standards, ma-ops.',
    '- Entry point: invoke the `bmad` skill for every BMAD workflow.',
    // Story 39.11 (2026-12-14) swapped the second variable: there is no
    // managed interpreter to point at, and UV_PYTHON constrains the version
    // the wheelhouse needs. Story 39.14 (2026-12-20) changed that value from
    // one minor to the supported range, because the wheelhouse now carries a
    // wheel set per minor. The line's SHAPE is unchanged in both, which is
    // what this guard protects - a value edited, nothing added or removed.
    '- Skill activations read `UV_CONFIG_FILE=.ma-agents/uv.toml` and '
      + '`UV_PYTHON=\'>=3.11,<3.14\'`.',
  ]);
});

test('41.3 the behaviour rules are exactly four sections, and the block stays short', () => {
  const headings = inject.BEHAVIOUR_RULES.filter((l) => l.startsWith('### '));
  assert.deepStrictEqual(headings, [
    '### Respond in TEXT vs. create FILES',
    '### Stay inside the project',
    '### Use only the tools your host exposes',
    '### BMAD phase discipline',
  ], 'a new section is a product decision — change this list deliberately');
  // 3.x shipped 115 lines across two templates. The ceiling is generous
  // against that and tight against drift: it is the one property nobody
  // notices slipping, because each addition looks small on its own.
  const body = inject.blockBody(BLOCK_ARGS);
  const n = body.split('\n').length;
  assert.ok(n <= 40, `the block is ${n} lines; it is read on every agent turn`);
});

test('.roomodes is still refused by both writers — it stays structural, matched by slug', () => {
  assert.ok(!inject.OPTIONAL.includes('.roomodes'));
  assert.ok(!maStandards.MARKDOWN_FILES.includes('.roomodes'));
  assert.throws(() => maStandards.apply(mktemp(), 'body', { files: ['.roomodes'] }),
    /not a markdown instruction file/);
});

finish();
