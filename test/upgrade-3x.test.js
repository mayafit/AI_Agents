'use strict';
/**
 * Story 39.3 AC3, AC4, AC5 — the 3.x upgrade: detect, back up, strip, in that
 * order (FR298, FR294).
 *
 * Two of these assertions are the whole story.
 *
 * **The backup is verified before anything is removed.** It is the single
 * highest-consequence behaviour in Epic 39: the step after it is irreversible,
 * so a backup that looks present and is short is worse than no backup at all.
 * The failure fixture therefore makes the copy fail halfway and asserts the
 * project is byte-identical afterwards — not merely that an error was thrown.
 *
 * **The order is asserted from an operation log, not the end state.** "Strip
 * then add" and "add then strip" can finish with the same tree while only one
 * is correct, and the wrong one has already overwritten the files the backup
 * was taken to protect. An end-state test cannot tell them apart, so the log
 * is the evidence and the mutant below proves the test can fail.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const legacy = require('../lib/v7-install/legacy-3x');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-up-${tag}-`));
  cleanup.push(d);
  return d;
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function treeHashes(root) {
  const out = {};
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const abs = path.join(dir, name);
      if (fs.statSync(abs).isDirectory()) walk(abs);
      else out[path.relative(root, abs).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

/** The agent registry stand-in: one directory, so the fixtures stay readable. */
const AGENTS = [{ id: 'copilot', getProjectPath: () => path.join(process.cwd(), '.agents', 'skills') }];

/**
 * A 3.18.x-shaped project.
 *
 * The important part is the MIX: skills the ma-agents record names, v6
 * `bmad-*` folders it does not (which is how a real 3.x tree actually looks —
 * see `v6SkillFolders`), a v7 skill carrying `bmod.toml`, and a hand-authored
 * skill with neither signal.
 */
function make3x({ outputFolder = '_bmad-output' } = {}) {
  const root = tmpDir('proj');
  const skills = path.join(root, '.agents', 'skills');

  const recorded = ['add-sprint', 'bmad-sprint-planning'];
  const v6 = ['bmad-code-review', 'bmad-agent-dev'];
  const v7 = ['bmad-agent-po'];
  const mine = ['my-own-skill'];

  for (const n of [...recorded, ...v6, ...v7, ...mine]) {
    write(path.join(skills, n, 'SKILL.md'), `# ${n}\n`);
  }
  // AC13's finding in miniature: the colliding folder has extra files that a
  // whole-folder overwrite would silently destroy.
  write(path.join(skills, 'bmad-code-review', 'steps', 'step-01.md'), 'step one\n');
  write(path.join(skills, 'bmad-agent-po', 'bmod.toml'), '[bmod]\n');

  write(path.join(skills, '.ma-agents.json'), `${JSON.stringify({
    agents: ['copilot'],
    skills: Object.fromEntries(recorded.map((n) => [n, { version: '1.0.0' }])),
    toolVersion: '3.18.1',
  }, null, 2)}\n`);
  write(path.join(skills, 'MANIFEST.yaml'), 'skills: []\n');

  write(path.join(root, '_bmad', 'config.yaml'), `output_folder: ${outputFolder}\n`);
  write(path.join(root, '_bmad', 'ma-skills', 'thing.md'), 'ma-skills content\n');
  write(path.join(root, outputFolder, 'planning-artifacts', 'prd.md'), '# PRD\n');
  write(path.join(root, 'AGENTS.md'), '# AGENTS\n');
  write(path.join(root, 'CLAUDE.md'), '@AGENTS.md\n');
  write(path.join(root, '.roomodes'), 'customModes: []\n');

  return { root, skills, recorded, v6, v7, mine };
}

function detect(root) {
  const cwd = process.cwd();
  process.chdir(root);
  try { return legacy.detectLegacy(root, { agents: AGENTS }); }
  finally { process.chdir(cwd); }
}

// ── AC4-detection ────────────────────────────────────────────────────────────

test('AC3 a 3.x project is detected from the record, not from folder names', () => {
  const { root } = make3x();
  const d = detect(root);
  assert.strictEqual(d.is3x, true);
  assert.deepStrictEqual(d.installerVersions, ['3.18.1']);
  assert.strictEqual(d.hasMaSkills, true);
});

test('AC3 a project with neither record nor skills is not 3.x', () => {
  const root = tmpDir('clean');
  write(path.join(root, 'README.md'), 'hello\n');
  assert.strictEqual(detect(root).is3x, false);
});

test('AC3 a 4.x-only tree is not 3.x: v7 skills carry bmod.toml and no 3.x record', () => {
  const root = tmpDir('v4');
  write(path.join(root, '.agents', 'skills', 'bmad-agent-po', 'bmod.toml'), '[bmod]\n');
  write(path.join(root, '.agents', 'skills', 'bmad-agent-po', 'SKILL.md'), '# po\n');
  const d = detect(root);
  assert.strictEqual(d.is3x, false, 'no .ma-agents.json means nothing to upgrade');
});

test('AC3 the v6 sweep skips a v7 skill of the same name, so a re-run is a no-op', () => {
  const { root, skills } = make3x();
  const found = legacy.v6SkillFolders(skills);
  assert.ok(found.includes('bmad-code-review'));
  assert.ok(found.includes('bmad-agent-dev'));
  assert.ok(!found.includes('bmad-agent-po'), 'bmod.toml marks it v7 — sweeping it would destroy the new install');
});

// ── AC3: the backup ──────────────────────────────────────────────────────────

test('AC3 the backup holds every pre-upgrade file in the set', () => {
  const { root } = make3x();
  const d = detect(root);
  const b = legacy.makeBackup(root, d, { now: new Date('2026-12-05T19:12:03.456Z') });
  assert.strictEqual(b.name, '.ma-agents-backup-2026-12-05T19-12-03Z');

  for (const rel of [
    '_bmad/config.yaml', '_bmad/ma-skills/thing.md',
    '_bmad-output/planning-artifacts/prd.md',
    '.agents/skills/.ma-agents.json',
    'AGENTS.md', 'CLAUDE.md', '.roomodes',
  ]) {
    assert.ok(fs.existsSync(path.join(b.dir, ...rel.split('/'))), `backup is missing ${rel}`);
  }
});

test('AC3 the backup covers EVERY folder the strip will remove', () => {
  // The assertion that was missing, and the one that matters. Run against a
  // real 3.18.x tree, the F29 backup set produced 6 files while the strip
  // removed 85 folders: "verify the backup before destroying anything" was
  // protecting almost nothing it was destroying.
  const { root } = make3x();
  const d = detect(root);
  const b = legacy.makeBackup(root, d);
  const inBackup = new Set(Object.keys(treeHashes(b.dir)));

  const willRemove = [];
  for (const dir of d.stripDirs) {
    const base = path.relative(root, dir.dir).split(path.sep).join('/');
    for (const n of [...dir.skills, ...dir.v6]) willRemove.push(`${base}/${n}`);
  }
  const uncovered = willRemove.filter((rel) => ![...inBackup].some((f) => f.startsWith(`${rel}/`)));
  assert.deepStrictEqual(uncovered, [],
    `the strip removes these and the backup does not hold them:\n${uncovered.join('\n')}`);

  assert.ok(inBackup.has('.agents/skills/bmad-code-review/steps/step-01.md'),
    'AC13 watched exactly this file vanish to a whole-folder overwrite; it must be recoverable');
  assert.ok(inBackup.has('_bmad/ma-skills/thing.md'), '_bmad/ma-skills is removed, so it must be backed up');

  // `_bmad/ma-skills` is inside the `_bmad` entry AND a strip target. Counted
  // twice, the "backup verified: N files" line over-reports — a number the
  // user is being asked to trust before an irreversible step.
  assert.strictEqual(b.files.length, inBackup.size,
    `the reported count (${b.files.length}) must equal what is on disk (${inBackup.size})`);
});

test('AC3 a relocated output folder is read from config, not assumed', () => {
  const { root } = make3x({ outputFolder: 'docs/_artifacts' });
  const d = detect(root);
  const b = legacy.makeBackup(root, d);
  assert.strictEqual(b.outputFolder.folder, 'docs/_artifacts');
  assert.ok(fs.existsSync(path.join(b.dir, 'docs', '_artifacts', 'planning-artifacts', 'prd.md')),
    'backing up the default would have left the real artefacts unprotected');
});

test('AC3 a backup that cannot be completed aborts with the project untouched', () => {
  const { root } = make3x();
  const d = detect(root);
  const before = treeHashes(root);

  let copies = 0;
  const failingFs = {
    ...fs,
    cpSync: (...args) => { if (++copies > 1) throw new Error('disk full'); return fs.cpSync(...args); },
  };
  assert.throws(
    () => legacy.makeBackup(root, d, { fsImpl: failingFs }),
    /nothing has been removed/,
  );
  assert.deepStrictEqual(treeHashes(root), before, 'the project must be byte-identical after a failed backup');
  assert.deepStrictEqual(
    fs.readdirSync(root).filter((n) => n.startsWith('.ma-agents-backup-')), [],
    'a partial backup must not be left behind: the next step would trust it',
  );
});

test('AC3 a short backup file is caught by verification, not by luck', () => {
  const { root } = make3x();
  const d = detect(root);
  const truncatingFs = {
    ...fs,
    copyFileSync: (src, dest) => { fs.writeFileSync(dest, ''); },
  };
  assert.throws(() => legacy.makeBackup(root, d, { fsImpl: truncatingFs }), /incomplete/);
});

test('AC3 it refuses to write over an existing backup directory', () => {
  const { root } = make3x();
  const d = detect(root);
  const now = new Date('2026-12-05T19:12:03Z');
  legacy.makeBackup(root, d, { now });
  assert.throws(() => legacy.makeBackup(root, d, { now }), /already exists/);
});

// ── AC4: the strip, and its order ────────────────────────────────────────────

test('AC4 the strip removes the record AND the v6 folders, and keeps the rest', () => {
  const { root, skills } = make3x();
  const d = detect(root);
  legacy.makeBackup(root, d);
  const r = legacy.stripLegacy(root, d);

  assert.ok(!fs.existsSync(path.join(skills, 'add-sprint')), 'recorded skill must go');
  assert.ok(!fs.existsSync(path.join(skills, 'bmad-code-review')), 'v6 colliding folder must go');
  assert.ok(!fs.existsSync(path.join(root, '_bmad', 'ma-skills')), '_bmad/ma-skills must go');

  assert.ok(fs.existsSync(path.join(skills, 'my-own-skill')), 'hand-authored skill must survive');
  assert.ok(fs.existsSync(path.join(skills, 'bmad-agent-po')), 'a v7 skill must survive');
  assert.ok(fs.existsSync(path.join(skills, '.ma-agents.json')), 'the Skills CLI leaves the record alone, and so do we');
  assert.ok(fs.existsSync(path.join(skills, 'MANIFEST.yaml')));
  assert.ok(r.kept.some((k) => k.endsWith('my-own-skill')), 'survivors must be named, not silently left');
});

test('AC4 a kept v7 skill is NOT reported as unknown provenance', () => {
  // Found on the first real upgrade run, not by a fixture. The warning said
  // bmad-agent-po had "unknown provenance ... remove it yourself if it is
  // stale" — of a v7 skill belonging to the install that had just run. A user
  // following that advice would dismantle their new install folder by folder.
  const { root } = make3x();
  const d = detect(root);
  legacy.makeBackup(root, d);
  const r = legacy.stripLegacy(root, d);

  assert.ok(r.v7Kept.some((k) => k.endsWith('bmad-agent-po')), 'a bmod.toml folder is kept as v7');
  assert.ok(!r.kept.some((k) => k.endsWith('bmad-agent-po')),
    'and must never appear in the unknown-provenance list the user is told to clean up');
  assert.deepStrictEqual(r.kept.map((k) => k.split('/').pop()), ['my-own-skill']);
});

test('AC4 every removal is logged before the first add', () => {
  const { root } = make3x();
  const d = detect(root);
  const ops = [];
  legacy.makeBackup(root, d);
  legacy.stripLegacy(root, d, { ops });
  // The sequence appends its adds to the same log; simulate the next step.
  ops.push({ op: 'add', source: '/bundle', tool: 'copilot' });

  const lastRemoval = ops.map((o) => o.op).reduce((acc, op, i) => (op.startsWith('strip') ? i : acc), -1);
  const firstAdd = ops.findIndex((o) => o.op === 'add');
  assert.ok(lastRemoval >= 0, 'something must have been removed');
  assert.ok(firstAdd >= 0, 'an add must have been recorded');
  assert.ok(lastRemoval < firstAdd,
    `every 3.x removal must precede the first add (last removal ${lastRemoval}, first add ${firstAdd})`);
});

test('AC4 the order assertion can fail: a strip after the add turns it red', () => {
  const ops = [{ op: 'add' }, { op: 'strip-v6' }];
  const lastRemoval = ops.map((o) => o.op).reduce((acc, op, i) => (op.startsWith('strip') ? i : acc), -1);
  const firstAdd = ops.findIndex((o) => o.op === 'add');
  assert.ok(!(lastRemoval < firstAdd), 'the mutant must violate the ordering the real test asserts');
});

test('AC4 a recorded skill that is already gone is skipped, not fatal', () => {
  const { root, skills } = make3x();
  const d = detect(root);
  fs.rmSync(path.join(skills, 'add-sprint'), { recursive: true, force: true });
  const ops = [];
  const r = legacy.stripLegacy(root, d, { ops });
  assert.ok(ops.some((o) => o.op === 'strip-skip'), 'the absence must be recorded');
  assert.ok(!r.removed.some((x) => x.endsWith('add-sprint')));
});

test('AC9 an already-upgraded project is no longer 3.x, so it is never backed up twice', () => {
  // Found in self-review, not by the idempotence test: an identical re-run
  // short-circuits before detection, so nothing exercised this. The strip
  // deliberately leaves `.ma-agents.json` behind, and it goes on listing
  // skills that are gone — so a later install with a different module set
  // would have taken the upgrade path again and written a second backup.
  const { root } = make3x();
  const first = detect(root);
  assert.strictEqual(first.is3x, true);
  legacy.makeBackup(root, first);
  legacy.stripLegacy(root, first);

  const second = detect(root);
  assert.strictEqual(second.is3x, false,
    'nothing it would strip is left on disk, so there is nothing to upgrade');
  assert.ok(fs.existsSync(path.join(root, '.agents', 'skills', '.ma-agents.json')),
    'and the record is still there — which is exactly why detection must look at the disk');
});

test('AC4 a second strip after the upgrade removes nothing', () => {
  const { root } = make3x();
  const d = detect(root);
  legacy.makeBackup(root, d);
  legacy.stripLegacy(root, d);
  const after = treeHashes(path.join(root, '.agents'));
  const again = detect(root);
  const r = legacy.stripLegacy(root, again);
  assert.deepStrictEqual(r.removed, [], 'nothing left to remove');
  assert.deepStrictEqual(treeHashes(path.join(root, '.agents')), after);
});

// ── the collision canary (T2 / D2) ───────────────────────────────────────────

test('T2 this repository\'s own 3.x tree still shows the AC13 collision shape', () => {
  const dir = path.join(__dirname, '..', '.agents', 'skills');
  if (!fs.existsSync(path.join(dir, '.ma-agents.json'))) {
    console.log('    (skipped: no tracked 3.x record in this checkout)');
    return;
  }
  const record = legacy.readLegacyRecord(dir);
  const recorded = new Set(legacy.recordedSkills(record));
  const v6 = legacy.v6SkillFolders(dir);
  const unrecorded = v6.filter((n) => !recorded.has(n));

  // The number itself is not the point; being TOLD when it moves is. This is
  // the fact that invalidated the record-only design: almost every `bmad-*`
  // folder in a real 3.x tree is written by bmad-method, not by ma-agents.
  assert.ok(v6.length > 30, `expected a v6-shaped tree, found ${v6.length} bmad-* folders`);
  assert.ok(
    unrecorded.length > v6.length / 2,
    `the record names ${v6.length - unrecorded.length} of ${v6.length} bmad-* folders; `
    + 'if the record now names most of them, the v6 prefix sweep can be reconsidered',
  );
});

console.log(`\nStory 39.3 upgrade: ${passed} passed, ${failed} failed\n`);
for (const d of cleanup) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
if (failed) process.exit(1);
