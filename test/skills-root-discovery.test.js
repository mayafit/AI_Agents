'use strict';
/**
 * Story 39.21 — find the skills where they actually are.
 *
 * Reported from a Linux install for `antigravity` and `opencode`:
 *
 *     ! BMAD setup was not run: setup.py not found under any active skills folder
 *     ...
 *     Installed.
 *
 * exit 0. The skills were on disk; `_bmad/config.toml` did not exist, and the
 * answers the user had just typed — polyrepo, the Atlas folder, the design
 * system path — were recorded in `install.json` and applied to nothing.
 *
 * `lib/agents.js` carries a `skillsDir` per tool taken from bmad-method 6.x.
 * The v7 Skills CLI keeps its own table and collapsed most tools onto a
 * shared `.agents/skills`, so the two disagree for four of the six supported
 * tools. `findSetupPy` looked under ours and missed. Measured:
 *
 *     antigravity  registry .agent/skills      v7 wrote .agents/skills
 *     opencode     registry .opencode/skills   v7 wrote .agents/skills
 *     cline        registry .cline/skills      v7 wrote .agents/skills
 *     cursor       registry .cursor/skills     v7 wrote .agents/skills
 *     claude-code  registry .claude/skills     v7 wrote .claude/skills   agrees
 *     copilot      registry .agents/skills     v7 wrote .agents/skills   agrees
 *
 * CI never saw it because the install smoke runs claude-code, one of the two
 * that agree.
 */

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sq = require('../lib/v7-install/setup-questions');
const sequence = require('../lib/v7-install/sequence');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-21-')); }

/** A `skills list --json` runner that answers with `entries`. */
function fakeCli(entries, { status = 0, stdout = null, throws = false } = {}) {
  return () => {
    if (throws) throw new Error('spawn failed');
    return { status, stdout: stdout !== null ? stdout : JSON.stringify(entries), error: null };
  };
}

console.log('\nStory 39.21 — find the skills where they actually are\n');

// ─── discovery ───────────────────────────────────────────────────────────────

test('the real root comes from the CLI, not the registry', () => {
  const root = tmp();
  try {
    const real = path.join(root, '.agents', 'skills');
    const got = sq.installedSkillsRoots({
      bin: 'skills', projectRoot: root,
      spawn: fakeCli([
        { name: 'bmad', path: path.join(real, 'bmad'), scope: 'project' },
        { name: 'bmad-build', path: path.join(real, 'bmad-build'), scope: 'project' },
      ]),
    });
    assert.deepStrictEqual(got, [real], `got ${got.join(', ')}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('two trees are both reported, each once', () => {
  // claude-code keeps its own `.claude/skills` while everything else shares
  // `.agents/skills`, so a project installed for both has two real roots.
  const root = tmp();
  try {
    const a = path.join(root, '.agents', 'skills');
    const c = path.join(root, '.claude', 'skills');
    const got = sq.installedSkillsRoots({
      bin: 'skills', projectRoot: root,
      spawn: fakeCli([
        { name: 'bmad', path: path.join(a, 'bmad'), scope: 'project' },
        { name: 'bmad-build', path: path.join(a, 'bmad-build'), scope: 'project' },
        { name: 'bmad', path: path.join(c, 'bmad'), scope: 'project' },
      ]),
    });
    assert.strictEqual(got.length, 2, `got ${got.join(', ')}`);
    assert.ok(got.includes(a) && got.includes(c));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a global install does not pull in a project root', () => {
  // `setup.py` would be handed a `--root` outside the scope being installed.
  const root = tmp();
  try {
    const got = sq.installedSkillsRoots({
      bin: 'skills', projectRoot: root, scope: 'global',
      spawn: fakeCli([
        { name: 'bmad', path: path.join(root, '.agents', 'skills', 'bmad'), scope: 'project' },
        { name: 'bmad', path: path.join(root, 'global', 'skills', 'bmad'), scope: 'global' },
      ]),
    });
    assert.deepStrictEqual(got, [path.join(root, 'global', 'skills')]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

for (const [label, opts] of [
  ['a non-zero exit', { status: 1 }],
  ['unparseable output', { stdout: 'not json' }],
  ['output that is not a list', { stdout: '{"skills":{}}' }],
  ['a spawn that throws', { throws: true }],
]) {
  test(`${label} yields no roots rather than an exception`, () => {
    // Discovery is an improvement on the registry, never a new way for the
    // install to die. Every failure must degrade to the old behaviour.
    let got;
    assert.doesNotThrow(() => {
      got = sq.installedSkillsRoots({ bin: 'skills', projectRoot: tmp(), spawn: fakeCli([], opts) });
    });
    assert.deepStrictEqual(got, []);
  });
}

test('no bin yields no roots and runs nothing', () => {
  let called = false;
  const got = sq.installedSkillsRoots({
    bin: null, projectRoot: tmp(), spawn: () => { called = true; return { status: 0, stdout: '[]' }; },
  });
  assert.deepStrictEqual(got, []);
  assert.strictEqual(called, false, 'must not spawn without a bin');
});

test('an entry with no path is skipped, not crashed on', () => {
  const root = tmp();
  const real = path.join(root, '.agents', 'skills');
  const got = sq.installedSkillsRoots({
    bin: 'skills', projectRoot: root,
    spawn: fakeCli([null, {}, { path: 42 }, { name: 'bmad', path: path.join(real, 'bmad') }]),
  });
  assert.deepStrictEqual(got, [real]);
});

// ─── the merge ───────────────────────────────────────────────────────────────

test('discovered roots come before declared ones', () => {
  // `setup.py` documents --root as "the first holding a skill wins", so the
  // observed tree must outrank the guessed one.
  const got = sq.mergeRoots(['/real/.agents/skills'], ['/real/.agent/skills']);
  assert.deepStrictEqual(got, ['/real/.agents/skills', '/real/.agent/skills']);
});

test('the registry is kept as a fallback, never dropped', () => {
  // If discovery returns nothing — an old CLI, an offline failure — the
  // install must behave exactly as it did before this story.
  assert.deepStrictEqual(sq.mergeRoots([], ['/x/.claude/skills']), ['/x/.claude/skills']);
});

test('a root named by both appears once', () => {
  // claude-code agrees with the registry; that must not produce a duplicate
  // --root, which setup.py reads as a second opinion on which copy wins.
  assert.deepStrictEqual(sq.mergeRoots(['/x/.claude/skills'], ['/x/.claude/skills']), ['/x/.claude/skills']);
});

// ─── setup.py must be found, or the install fails ───────────────────────────

test('findSetupPy reads the shared v7 tree', () => {
  const root = tmp();
  try {
    const dir = path.join(root, '.agents', 'skills', 'bmad', 'scripts');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'setup.py'), '# upstream');
    const found = sequence.findSetupPy([path.join(root, '.agents', 'skills')]);
    assert.ok(found && found.setupPy.endsWith('setup.py'), 'found it');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('the registry path alone misses the v7 tree — the reported bug', () => {
  // The MUTANT: this is what shipped. Looking only where the registry says
  // antigravity keeps skills finds nothing, because v7 wrote one directory
  // along. Kept as a test so a revert to the table is a failure, not a
  // regression someone notices in a transcript three betas later.
  const root = tmp();
  try {
    const real = path.join(root, '.agents', 'skills', 'bmad', 'scripts');
    fs.mkdirSync(real, { recursive: true });
    fs.writeFileSync(path.join(real, 'setup.py'), '# upstream');
    const declared = path.join(root, '.agent', 'skills'); // what the registry says
    assert.strictEqual(sequence.findSetupPy([declared]), null, 'the table misses it');
    assert.ok(sequence.findSetupPy(sq.mergeRoots([path.join(root, '.agents', 'skills')], [declared])),
      'discovery first finds it');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a missing setup.py fails the install when bmad IS installed', () => {
  // It used to be note() unconditionally, so the run printed `Installed.`
  // and exited 0 with no _bmad/config.toml and every collected answer
  // dropped. The message has to say that, and name where it looked.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  const i = src.indexOf('BMAD setup could not run');
  assert.ok(i > 0, 'the failure exists');
  const window = src.slice(i - 900, i + 600);
  assert.ok(/throw new Error\(/.test(window), 'it throws');
  assert.ok(/Looked in/.test(window), 'it names the roots it searched');
  assert.ok(/_bmad\/config\.toml/.test(window), 'it says what is missing');
  assert.ok(/installedSkills\.some\(\(s\) => s\.name === 'bmad'\)/.test(window),
    'and it is conditioned on bmad actually being installed');
});

test('a selection without bmad still only notes — nothing to configure', () => {
  // The fatal branch must not fire for a module set that never brings the
  // `bmad` skill in, nor when the CLI could not be listed at all: neither is
  // evidence of our bug, and turning both into failures would break every
  // install that was previously fine.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  assert.ok(/\} else if \(!found\) \{\s*\n\s*note\(`BMAD setup was not run/.test(src),
    'the note survives as the non-fatal path');
});

test('status discovers roots the same way the install does', () => {
  // status is what someone runs when a skill complains about configuration.
  // If it keeps using the table it reports "not available" on a project that
  // is configured perfectly well.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  const install = src.split('listInstalledSkills(').length - 1;
  const status = src.split('installedSkillsRoots(').length - 1;
  assert.ok(install >= 1, 'the install discovers');
  assert.ok(status >= 1, 'and so does status');
});

test('discovery cannot break an install when the CLI dir is gone', () => {
  // binEntry throws on a missing package.json; both call sites guard it.
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'v7-install', 'sequence.js'), 'utf8');
  const guarded = src.match(/try \{ \w*[Cc]liBin = binEntry\([^)]*\); \} catch \{ \w*[Cc]liBin = null; \}/g) || [];
  assert.strictEqual(guarded.length, 2, `both call sites guarded (found ${guarded.length})`);
});

console.log(`\n  ${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
