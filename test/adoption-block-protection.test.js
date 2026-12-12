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
  assert.ok(after.includes('Ask before adding a dependency.'), 'user prose was lost');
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
console.log('\nAC5: the CLAUDE.md import rule, so the loop ends');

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
  for (const no of ['@AGENTS.md.bak\n\nProse.\n', 'See @AGENTS.md for more.\n\nProse.\n', '@agents.md\n\nProse.\n']) {
    const root = withClaude(no);
    const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
    assert.deepStrictEqual(res.skipped, [], `treated as an import: ${JSON.stringify(no)}`);
    assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
      `no block written for ${JSON.stringify(no)}`);
  }
});

test('the conjunct is real: with no block in AGENTS.md, CLAUDE.md still gets one', () => {
  const root = withClaude('@AGENTS.md\n\nProse.\n');
  // `--no-inject` for AGENTS.md is not expressible per file, so the state is
  // built directly: AGENTS.md exists and holds no ma-agents block.
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# A\n\nNothing of ours here.\n');
  const body = inject.blockBody(BLOCK_ARGS);
  const skip = inject.importsPrimary(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'))
    && inject.currentBlock(path.join(root, 'AGENTS.md')) !== null;
  assert.strictEqual(skip, false, 'the rule fired without AGENTS.md holding the block');
  assert.ok(body.length > 0);
});

test('a block already in CLAUDE.md is still REMOVED by uninstall after the rule starts skipping', () => {
  const root = mktemp();
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), '# CLAUDE.md\n\nProse.\n');
  inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.ok(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS),
    'setup failed: no legacy block to remove');
  // The user (or adoption) later adds the import; the installer stops writing.
  fs.appendFileSync(path.join(root, 'CLAUDE.md'), '\n@AGENTS.md\n');
  const res = inject.injectBlock({ projectRoot: root, ...BLOCK_ARGS });
  assert.deepStrictEqual(res.skipped.map((s) => s.file), ['CLAUDE.md']);
  assert.strictEqual(mb.removeFile(path.join(root, 'CLAUDE.md'), mb.MA_AGENTS_MARKERS), 'removed');
  assert.strictEqual(mb.findBlock(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), mb.MA_AGENTS_MARKERS), null);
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

const { publishBlockers, STORY_ROW, LATEST_TAG } = require('../scripts/release-fence');
const SPRINT = path.join(ROOT, '_bmad-output', 'implementation-artifacts', 'sprint-status.yaml');

test('the tracker row this story is fenced by exists', () => {
  const text = fs.readFileSync(SPRINT, 'utf8');
  assert.ok(new RegExp(`^\\s{2}${STORY_ROW}:\\s`, 'm').test(text), `no ${STORY_ROW} row in sprint-status.yaml`);
});

test('a `latest` publish is BLOCKED while the 39-7 row is not `done`', () => {
  const blockers = publishBlockers({ tag: LATEST_TAG, sprintStatusFile: SPRINT });
  assert.ok(blockers.length > 0, 'the fence is open; 39.7 is not `done` yet, so it must be shut');
  assert.ok(blockers.some((b) => b.includes(STORY_ROW)));
});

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

test('the SHIPPED publish script refuses `--tag latest`, run as a user runs it', () => {
  // Behaviour, not text. The first version of this test grepped publish-npm.js
  // for `require('./release-fence')` and `publishBlockers` — and the mutant
  // that replaced the call with `const blockers = [];` left both strings in
  // place and SURVIVED. Spawning the real script is the only form of this
  // assertion that the mutant cannot walk past.
  const r = require('child_process').spawnSync(
    process.execPath,
    [path.join(ROOT, 'scripts', 'publish-npm.js'), '--tag', 'latest', '--dry-run'],
    { cwd: ROOT, encoding: 'utf8' },
  );
  assert.strictEqual(r.status, 1, `expected a refusal; got exit ${r.status}\n${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /publish refused:/);
  assert.match(r.stderr, new RegExp(STORY_ROW));
  assert.doesNotMatch(`${r.stdout}${r.stderr}`, /running: npm publish/, 'npm was reached anyway');
});

// ══════════════════════════════════════════════════════════════════════ AC8
console.log('\nAC8: no scope creep into the block texts');

test('apart from AC3’s line, the installer’s block text is unchanged from the pre-story commit', () => {
  const body = inject.blockBody(BLOCK_ARGS);
  const lines = body.split('\n');
  assert.strictEqual(lines[0], mb.managedNotice('ma-agents'));
  assert.strictEqual(lines[1], '');
  assert.deepStrictEqual(lines.slice(2), [
    '## ma-agents',
    '',
    'Installed by ma-agents 4.0.0. Modules: core-tools, method, ma-standards, ma-ops.',
    '- Entry point: invoke the `bmad` skill for every BMAD workflow.',
    '- Skill activations read `UV_CONFIG_FILE=.ma-agents/uv.toml` and '
      + '`UV_PYTHON_INSTALL_DIR=.ma-agents/runtime/python`.',
  ]);
});

test('.roomodes is still refused by both writers — it stays structural, matched by slug', () => {
  assert.ok(!inject.OPTIONAL.includes('.roomodes'));
  assert.ok(!maStandards.MARKDOWN_FILES.includes('.roomodes'));
  assert.throws(() => maStandards.apply(mktemp(), 'body', { files: ['.roomodes'] }),
    /not a markdown instruction file/);
});

finish();
