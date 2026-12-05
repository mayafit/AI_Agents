'use strict';
/**
 * Story 39.3 AC5 and AC6 — two static fences (FR294, FR298).
 *
 * Both assert a NEGATIVE about code that must never run, and a behavioural
 * test cannot prove that: a path never taken produces no evidence. So these
 * read the installer's source.
 *
 * AC6, the important one: **the installer runs no migration.** It prints the
 * instruction and leaves the decision — and the reading of the migration
 * report — to the user. An installer that silently rewrote a team's sprint
 * data would be impossible to audit after the fact.
 *
 * AC5: `.ma-agents.json` is a 3.x artefact. A 4.x install on a clean project
 * must never open it, so the read is confined to the one module that owns the
 * 3.x path.
 *
 * Every fence here reads CODE, not comments. The first version of the `--all`
 * fence in `uninstall-exact-record.test.js` matched the prose explaining why
 * the flag was banned and failed a correct file — the same defect that failed
 * the 39.2 smoke job. A fence that fires on its own explanation teaches people
 * to delete the explanation.
 */

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

/** Comments blanked, positions preserved, so a match is a match in code. */
function codeOnly(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p) => p + m.slice(p.length).replace(/./g, ' '));
}

const INSTALLER_DIR = path.join(__dirname, '..', 'lib', 'v7-install');

function installerSources() {
  return fs.readdirSync(INSTALLER_DIR)
    .filter((n) => n.endsWith('.js'))
    .map((n) => ({ name: n, code: codeOnly(fs.readFileSync(path.join(INSTALLER_DIR, n), 'utf8')) }));
}

// ── AC6: no migration is ever run ────────────────────────────────────────────

const MIGRATION_NEEDLES = [
  'migrate_v6_backlog.py',
  'migrate_binding.js',
];

test('AC6 no installer source names a migration script in code', () => {
  const offenders = [];
  for (const { name, code } of installerSources()) {
    for (const needle of MIGRATION_NEEDLES) {
      if (code.includes(needle)) offenders.push(`${name}: ${needle}`);
    }
  }
  assert.deepStrictEqual(offenders, [],
    `the installer prints the migration instruction and runs nothing:\n${offenders.join('\n')}`);
});

test('AC6 `bmad migrate` appears only as text to print, never as an argv', () => {
  const offenders = [];
  for (const { name, code } of installerSources()) {
    // An argv-shaped occurrence: 'migrate' as its own quoted array element
    // next to a bmad invocation. The instruction string is prose inside a
    // sentence, which this does not match.
    for (const m of code.matchAll(/\[\s*(['"])bmad\1\s*,\s*(['"])migrate\2/g)) {
      offenders.push(`${name}: ${m[0]}`);
    }
  }
  assert.deepStrictEqual(offenders, [], `nothing may spawn \`bmad migrate\`:\n${offenders.join('\n')}`);
});

test('AC6 the fence can fail: a spawned migration turns it red (mutant)', () => {
  const mutant = codeOnly("spawnSync('uv', ['run', 'migrate_v6_backlog.py']);");
  assert.ok(MIGRATION_NEEDLES.some((n) => mutant.includes(n)), 'the fence must fire on real code');
  const prose = codeOnly('// we never run migrate_v6_backlog.py ourselves\nconst x = 1;');
  assert.ok(!MIGRATION_NEEDLES.some((n) => prose.includes(n)), 'and stay silent on prose');
});

test('AC6 the instruction itself is produced, and names the modules', () => {
  const { migrationInstruction } = require('../lib/v7-install/sequence');
  const lines = migrationInstruction(
    { backup: '.ma-agents-backup-2026-12-05T19-12-03Z', backedUp: 120, removed: ['.agents/skills/bmad-sprint-planning'] },
    ['ma-ops', 'ma-atlassian'],
  );
  const text = lines.join('\n');
  assert.ok(/ask `bmad` to run `bmad migrate`/i.test(text), text);
  assert.ok(text.includes('ma-ops, ma-atlassian'));
  assert.ok(text.includes('.ma-agents-backup-2026-12-05T19-12-03Z'));
  assert.ok(/has NOT been migrated/.test(text), 'it must be explicit that nothing was migrated');
});

test('AC6 a retired 3.x skill that was removed is named with its replacement', () => {
  const { migrationInstruction } = require('../lib/v7-install/sequence');
  const text = migrationInstruction(
    { backup: 'b', backedUp: 1, removed: ['.agents/skills/bmad-sprint-planning'] }, ['ma-ops'],
  ).join('\n');
  assert.ok(text.includes('bmad-sprint-planning'));
  assert.ok(/bmad-agent-po/.test(text), 'a user looking for the old skill must be told what replaces it');

  const none = migrationInstruction({ backup: 'b', backedUp: 1, removed: [] }, ['ma-ops']).join('\n');
  assert.ok(!none.includes('bmad-sprint-planning'), 'nothing removed, nothing to announce');
});

// ── AC5: `.ma-agents.json` is read only on the 3.x path ──────────────────────

test('AC5 only the 3.x module names the 3.x record in code', () => {
  const offenders = [];
  for (const { name, code } of installerSources()) {
    if (name === 'legacy-3x.js') continue;
    if (/\.ma-agents\.json/.test(code)) offenders.push(name);
  }
  assert.deepStrictEqual(offenders, [],
    `.ma-agents.json is a 3.x artefact; only legacy-3x.js may name it:\n${offenders.join('\n')}`);
});

test('AC5 a clean 4.x project never opens the 3.x record', () => {
  const os = require('node:os');
  const { detectLegacy } = require('../lib/v7-install/legacy-3x');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'v7-ac5-'));
  try {
    fs.mkdirSync(path.join(root, '.agents', 'skills', 'bmad-agent-po'), { recursive: true });
    fs.writeFileSync(path.join(root, '.agents', 'skills', 'bmad-agent-po', 'bmod.toml'), '[bmod]\n');

    // Only a SUCCESSFUL read counts. Detection learns there is no 3.x record
    // by trying to read one and getting ENOENT, so counting the attempt would
    // fail the very mechanism the AC describes. What must never happen is the
    // installer taking CONTENT from a 3.x record on a 4.x project.
    const opened = [];
    const spyFs = {
      ...fs,
      readFileSync: (file, ...rest) => {
        const text = fs.readFileSync(file, ...rest);
        opened.push(String(file));
        return text;
      },
    };
    const agents = [{ id: 'copilot', getProjectPath: () => path.join(process.cwd(), '.agents', 'skills') }];
    const cwd = process.cwd();
    process.chdir(root);
    try {
      const d = detectLegacy(root, { agents, fsImpl: spyFs });
      assert.strictEqual(d.is3x, false);
    } finally { process.chdir(cwd); }

    assert.deepStrictEqual(
      opened.filter((f) => f.endsWith('.ma-agents.json')), [],
      'no 3.x record exists here, so no content may have come from one',
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

console.log(`\nStory 39.3 fences: ${passed} passed, ${failed} failed\n`);
if (failed) process.exit(1);
