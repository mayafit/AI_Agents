'use strict';
/**
 * Story 39.3 AC1, AC2, AC3, AC8 — `uninstall` removes exactly the record.
 *
 * The AC that matters most here is a negative, and negatives are easy to fake:
 * a test that only checks "the recorded skills are gone" passes just as well
 * against an implementation that deleted the whole directory. So the fixture
 * deliberately plants skills the record does NOT name — one hand-authored, one
 * shaped like something bmad-method's PluginResolver would leave — and asserts
 * they survive BYTE-identical, not merely that they exist.
 *
 * AC3 is a static fence. `--all` is one flag away in the Skills CLI and it
 * means "remove every skill you can see, from every agent", which is precisely
 * what this command must never do. No behavioural test can prove code that was
 * never reached, so the flag is forbidden in the source and the builder is
 * asserted to refuse the wildcards that would reconstruct it by hand.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { removeArgv } = require('../lib/v7-install/skills-cli');
const { runUninstall, removalPlan, NothingInstalled } = require('../lib/v7-install/uninstall');
const { MA_AGENTS_MARKERS, spliceText } = require('../lib/inject/marker-block');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-uninst-${tag}-`));
  cleanup.push(d);
  return d;
}

function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function treeHashes(root) {
  const out = {};
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const abs = path.join(dir, name);
      if (fs.statSync(abs).isDirectory()) walk(abs);
      else out[path.relative(root, abs).split(path.sep).join('/')] = sha(abs);
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

/**
 * A project with three recorded skills and two the record never mentions.
 *
 * The Skills CLI is faked by a spawn that deletes exactly the folders it was
 * told to remove — which is the behaviour under test. If the implementation
 * passed a wildcard or built its own list, the fake would delete the wrong
 * set and the survivor assertion would catch it.
 */
function makeProject({ withRecord = true, injectedInto = ['AGENTS.md'] } = {}) {
  const root = tmpDir('proj');
  const skillsDir = path.join(root, '.claude', 'skills');
  fs.mkdirSync(skillsDir, { recursive: true });

  const recorded = ['bmad', 'bmod-core-tools', 'bmod-method'];
  const foreign = ['my-own-skill', 'bmad-project-context'];
  for (const name of [...recorded, ...foreign]) {
    fs.mkdirSync(path.join(skillsDir, name), { recursive: true });
    fs.writeFileSync(path.join(skillsDir, name, 'SKILL.md'), `# ${name}\n\nbody of ${name}\n`);
  }

  // An instruction file carrying all three writers' content, so AC1's "the
  // other blocks and the prose survive" is a real assertion and not a
  // one-block file that could not fail.
  const prose = [
    '# AGENTS.md',
    '',
    'My own notes that no installer may touch.',
    '',
    '<!-- ma-standards:start -->',
    'standards block',
    '<!-- ma-standards:end -->',
    '',
    '<!-- bmad:context -->',
    'context block',
    '<!-- /bmad:context -->',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(root, 'AGENTS.md'), spliceText(prose, MA_AGENTS_MARKERS, 'ma-agents block body').text);

  const base = path.join(root, '.ma-agents');
  fs.mkdirSync(path.join(base, 'skills-cli'), { recursive: true });
  fs.writeFileSync(
    path.join(base, 'skills-cli', 'package.json'),
    JSON.stringify({ name: 'skills', version: '1.7.6', bin: { skills: './dist/cli.mjs' } }),
  );
  fs.mkdirSync(path.join(base, 'skills-cli', 'dist'), { recursive: true });
  fs.writeFileSync(path.join(base, 'skills-cli', 'dist', 'cli.mjs'), '// fake\n');

  if (withRecord) {
    fs.writeFileSync(path.join(base, 'install.json'), `${JSON.stringify({
      schema: 1,
      installer: { version: '4.0.0-beta.1', installedAt: new Date().toISOString() },
      bmadRef: null,
      scope: 'project',
      platform: 'linux-x64',
      paths: { base },
      modules: [{ code: 'ma-ops', skills: recorded }],
      tools: ['claude-code'],
      skippedTools: [],
      additionalSources: [],
      installedSkills: recorded,
      adds: [{ source: '/bundle', tool: 'claude-code', codes: ['ma-ops'], skills: recorded }],
      injected: { disabled: false, written: injectedInto, skipped: [] },
    }, null, 2)}\n`);
  }

  return { root, skillsDir, recorded, foreign };
}

/** A Skills CLI stand-in that removes exactly what `--skill` names. */
function removingSpawn(skillsDir, seen = []) {
  return (cmd, argv) => {
    seen.push(argv);
    const skills = [];
    for (let i = 0; i < argv.length; i++) if (argv[i] === '--skill') skills.push(argv[i + 1]);
    for (const s of skills) fs.rmSync(path.join(skillsDir, s), { recursive: true, force: true });
    return { status: 0, stdout: `removed ${skills.length}\n`, stderr: '' };
  };
}

// ── AC3: the fence ───────────────────────────────────────────────────────────

/**
 * Source with comments blanked out, so a static fence reads CODE.
 *
 * This is not a nicety. The first version of the fence below matched the
 * backticked `--all` in the prose that explains why the flag is banned, and
 * failed a file that was entirely correct — the same defect that failed the
 * 39.2 smoke job's `python-install-dir` check. A fence that fires on its own
 * explanation teaches people to delete the explanation.
 */
function codeOnly(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p) => p + m.slice(p.length).replace(/./g, ' '));
}

test('AC3 no installer source may carry the --all shorthand', () => {
  const dir = path.join(__dirname, '..', 'lib', 'v7-install');
  const offenders = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js')) continue;
    const text = codeOnly(fs.readFileSync(path.join(dir, name), 'utf8'));
    for (const m of text.matchAll(/(['"`])--all\1/g)) offenders.push(`${name}: ${m[0]}`);
  }
  assert.deepStrictEqual(offenders, [], `--all must never reach a Skills CLI argv:\n${offenders.join('\n')}`);
});

test('AC3 the fence itself catches a real offender (mutant)', () => {
  const mutant = "const argv = [bin, 'remove', '--all'];";
  assert.ok(/(['"`])--all\1/.test(codeOnly(mutant)), 'the fence must still fire on code');
  const prose = '// we must never pass `--all` here\nconst argv = [bin];';
  assert.ok(!/(['"`])--all\1/.test(codeOnly(prose)), 'and must stay silent on prose');
});

test('AC3 removeArgv refuses the wildcards that would rebuild --all by hand', () => {
  const bin = '/cli.mjs';
  assert.throws(() => removeArgv({ bin, skills: [], tool: 'claude-code' }), /no --skill/);
  assert.throws(() => removeArgv({ bin, skills: ['*'], tool: 'claude-code' }), /never everything present/);
  assert.throws(() => removeArgv({ bin, skills: ['bmad'], tool: '*' }), /from the install record/);
  assert.throws(() => removeArgv({ bin, skills: ['bmad'], tool: '' }), /no --agent/);
});

test('AC3 removeArgv passes one --skill per skill, with -y and the agent', () => {
  const argv = removeArgv({ bin: '/cli.mjs', skills: ['a', 'b'], tool: 'claude-code', node: '/node' });
  assert.deepStrictEqual(argv, [
    '/node', '/cli.mjs', 'remove', '--skill', 'a', '--skill', 'b', '-y', '--agent', 'claude-code',
  ]);
  assert.ok(!argv.includes('--global'));
  assert.ok(removeArgv({ bin: '/c', skills: ['a'], tool: 't', global: true }).includes('--global'));
});

// ── AC1: exactly the record ──────────────────────────────────────────────────

test('AC1 the recorded skills go and the unrecorded ones survive byte-identical', () => {
  const { root, skillsDir, recorded, foreign } = makeProject();
  const before = {};
  for (const f of foreign) before[f] = treeHashes(path.join(skillsDir, f));

  const seen = [];
  const r = runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir, seen) });

  for (const name of recorded) {
    assert.ok(!fs.existsSync(path.join(skillsDir, name)), `${name} should have been removed`);
  }
  for (const name of foreign) {
    assert.deepStrictEqual(
      treeHashes(path.join(skillsDir, name)), before[name],
      `${name} is not in the install record and must be untouched`,
    );
  }
  assert.deepStrictEqual(r.skills, recorded);
  assert.strictEqual(r.failed.length, 0);
});

test('AC1 the argv names every recorded skill and no wildcard', () => {
  const { root, skillsDir, recorded } = makeProject();
  const seen = [];
  runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir, seen) });
  assert.strictEqual(seen.length, 1, 'one tool, one remove');
  const argv = seen[0];
  const skills = argv.filter((_, i) => argv[i - 1] === '--skill');
  assert.deepStrictEqual(skills.sort(), [...recorded].sort());
  assert.ok(!argv.includes('--all'));
  assert.ok(!argv.includes('*'));
  assert.ok(argv.includes('-y'), 'stdin is closed, so the confirmation must be pre-answered');
});

test('AC1 only the ma-agents block is taken out of the instruction file', () => {
  const { root, skillsDir } = makeProject();
  runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir) });
  const text = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  assert.ok(!text.includes('<!-- ma-agents:start -->'), 'our block must be gone');
  assert.ok(text.includes('My own notes that no installer may touch.'), 'user prose must survive');
  assert.ok(text.includes('<!-- ma-standards:start -->'), 'ma-standards belongs to another writer');
  assert.ok(text.includes('<!-- bmad:context -->'), 'bmad:context belongs to upstream');
});

test('AC1 the installer state directory goes last, and goes', () => {
  const { root, skillsDir } = makeProject();
  const ops = [];
  runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir), ops });
  assert.ok(!fs.existsSync(path.join(root, '.ma-agents')));
  assert.strictEqual(ops[ops.length - 1].op, 'remove-state',
    'removing the record first would turn an interrupted uninstall into the no-record case with skills still on disk');
});

test('AC1 removalPlan groups by the tool each add actually used', () => {
  const plan = removalPlan({
    adds: [
      { tool: 'claude-code', skills: ['a', 'b'] },
      { tool: 'cline', skills: ['a'] },
      { tool: 'claude-code', skills: ['c'] },
    ],
    tools: ['claude-code', 'cline'],
    installedSkills: ['a', 'b', 'c'],
  });
  assert.deepStrictEqual(plan, [
    { tool: 'claude-code', skills: ['a', 'b', 'c'] },
    { tool: 'cline', skills: ['a'] },
  ]);
});

test('AC1 a record with no adds still removes only the record, never the tree', () => {
  const plan = removalPlan({ tools: ['claude-code'], installedSkills: ['a', 'b'] });
  assert.deepStrictEqual(plan, [{ tool: 'claude-code', skills: ['a', 'b'] }]);
});

// ── AC2: honesty when there is no record ─────────────────────────────────────

test('AC2 with no install.json it refuses and changes nothing', () => {
  const { root } = makeProject({ withRecord: false });
  const before = treeHashes(root);
  assert.throws(
    () => runUninstall({ projectRoot: root, spawn: () => { throw new Error('must not spawn'); } }),
    (err) => err instanceof NothingInstalled && /does not guess/.test(err.message),
  );
  assert.deepStrictEqual(treeHashes(root), before, 'a refusal must leave the project byte-identical');
});

test('AC2 a skill already gone is reported and skipped, not fatal', () => {
  const { root, skillsDir, recorded } = makeProject();
  fs.rmSync(path.join(skillsDir, recorded[0]), { recursive: true, force: true });
  const lines = [];
  const r = runUninstall({
    projectRoot: root,
    // A CLI that fails because one named skill is not installed.
    spawn: () => ({ status: 1, stdout: '', stderr: 'skill not installed: bmad\n' }),
    log: (m) => lines.push(m),
  });
  assert.strictEqual(r.failed.length, 1);
  assert.ok(lines.join('\n').includes('continuing'), 'the failure must be reported, not swallowed');
  assert.ok(!fs.existsSync(path.join(root, '.ma-agents')), 'and the uninstall must still finish');
});

test('AC8 a second uninstall reports nothing installed rather than re-removing', () => {
  const { root, skillsDir } = makeProject();
  runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir) });
  const after = treeHashes(root);
  assert.throws(
    () => runUninstall({ projectRoot: root, spawn: () => { throw new Error('must not spawn'); } }),
    NothingInstalled,
  );
  assert.deepStrictEqual(treeHashes(root), after, 'the second run must change nothing');
});

test('AC1 a block already removed by another writer is not an error', () => {
  const { root, skillsDir } = makeProject();
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# AGENTS.md\n\nnothing of ours here\n');
  const r = runUninstall({ projectRoot: root, spawn: removingSpawn(skillsDir) });
  assert.deepStrictEqual(r.blocks.cleared, []);
  assert.deepStrictEqual(r.blocks.absent, ['AGENTS.md']);
});

console.log(`\nStory 39.3 uninstall: ${passed} passed, ${failed} failed\n`);
for (const d of cleanup) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
if (failed) process.exit(1);
