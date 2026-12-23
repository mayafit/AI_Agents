'use strict';
/**
 * Story 39.2 AC6 — headless setup (FR284).
 *
 * The two claims that matter are upstream's own refusals: `setup.py` rejects an
 * answers file holding a non-pending key, and rejects a pending question with no
 * answer. Both are asserted here against a fake runner, together with the one
 * guarantee that is ours alone: the temporary answers file is gone after BOTH
 * the success and the failure path.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sq = require('../lib/v7-install/setup-questions');

const SETUP = '/p/.claude/skills/bmad/scripts/setup.py';
const ROOT = '/p';
const SKILL = '/p/.claude/skills/bmad';

function questions(list) {
  return JSON.stringify(list.map((q) => ({
    module: q.module, key: q.key, prompt: q.prompt || `${q.key}?`,
    default: q.default === undefined ? '' : q.default, scope: q.scope || 'team',
  })));
}

/** A runner that records its calls and answers from a script of results. */
function fakeRun(results) {
  const calls = [];
  const run = (argv, opts) => {
    calls.push({ argv, opts });
    const r = results[calls.length - 1];
    if (!r) throw new Error(`unexpected run #${calls.length}: ${argv.join(' ')}`);
    return { status: 0, stdout: '', stderr: '', ...r };
  };
  return { run, calls };
}

// ─── argv ────────────────────────────────────────────────────────────────────

test('the listing argv carries one --root per folder and no answers file', () => {
  const argv = sq.listQuestionsArgv({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, roots: ['/p/.claude/skills', '/p/.agents/skills'] });
  assert.deepStrictEqual(argv, [
    SETUP, '--project-root', ROOT, '--skill', SKILL,
    '--root', '/p/.claude/skills', '--root', '/p/.agents/skills',
    '--list-config-questions',
  ]);
  assert.ok(!argv.includes('--module-answers'), 'setup.py refuses the two modes together');
});

test('the answers argv names the file and keeps the same roots', () => {
  const argv = sq.answersArgv({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, roots: ['/p/.claude/skills'], file: '/tmp/a.toml' });
  assert.deepStrictEqual(argv.slice(-2), ['--module-answers', '/tmp/a.toml']);
  assert.ok(!argv.includes('--list-config-questions'));
});

test('an argv without the three required paths is refused', () => {
  assert.throws(() => sq.listQuestionsArgv({ setupPy: SETUP, projectRoot: ROOT }), /skillPath/);
  assert.throws(() => sq.answersArgv({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL }), /answers file/);
});

// Story 39.16 retired `kilocode` and `roo-code`, which were two of the three
// tools this case collided on disk. `copilot` is the only SUPPORTED tool left
// pointing at `.agents/skills`, so a registry-driven version of this test
// would no longer collide anything and would pass for a trivial reason. The
// collision is supplied by a stub registry instead — `.agents/skills` is a
// shared tree by upstream's design and the registry can put a tool back on it
// at any time, so what must be tested is the dedup, not today's tool list.
test('shared skills folders are listed once', () => {
  const shared = {
    getAgent: (id) => ({
      'tool-a': { id: 'tool-a', skillsDir: '.agents/skills' },
      'tool-b': { id: 'tool-b', skillsDir: '.agents/skills' },
      'claude-code': { id: 'claude-code', skillsDir: '.claude/skills' },
    }[id] || null),
  };
  const roots = sq.skillsRoots({
    projectRoot: '/p', tools: ['tool-a', 'tool-b', 'claude-code'], agents: shared,
  });
  assert.strictEqual(roots.length, 2, `tool-a and tool-b share .agents/skills: ${roots}`);
  assert.ok(roots.some((r) => r.endsWith(path.join('.agents', 'skills'))));
  assert.ok(roots.some((r) => r.endsWith(path.join('.claude', 'skills'))));
});

// …and the real registry still puts copilot on the shared tree, so the dedup
// above is not testing a situation that can no longer arise.
test('copilot still resolves to the shared .agents/skills tree', () => {
  assert.deepStrictEqual(sq.skillsRoots({ projectRoot: '/p', tools: ['copilot'] }),
    [path.resolve('/p', '.agents/skills')]);
});

test('a tool with no skills folder contributes no root', () => {
  assert.deepStrictEqual(sq.skillsRoots({ projectRoot: '/p', tools: ['not-a-tool'] }), []);
});

// ─── the listing ─────────────────────────────────────────────────────────────

test('a listing is parsed into questions', () => {
  const parsed = sq.parseQuestionListing(questions([
    { module: 'ma-atlassian', key: 'jira_project_key', default: '' },
    { module: 'method', key: 'user_name', default: 'dev', scope: 'user' },
  ]));
  assert.deepStrictEqual(parsed.map((q) => `${q.module}.${q.key}`), ['ma-atlassian.jira_project_key', 'method.user_name']);
  assert.strictEqual(parsed[1].scope, 'user');
});

test('a uv banner in front of the JSON does not break the listing', () => {
  const stdout = `Installed 2 packages in 31ms\n${questions([{ module: 'm', key: 'k', default: 'd' }])}\n`;
  assert.deepStrictEqual(sq.parseQuestionListing(stdout).map((q) => q.key), ['k']);
});

test('a Windows path in the scripted instruction keeps its backslashes', () => {
  const lines = sq.setupInstructions(['ma-ops'], {
    setupPy: 'C:\\My Projects\\p\\.claude\\skills\\bmad\\scripts\\setup.py',
    projectRoot: 'C:\\My Projects\\p', skillPath: 'C:\\My Projects\\p\\.claude\\skills\\bmad', roots: [],
  }).join('\n');
  assert.ok(lines.includes('"C:\\My Projects\\p"'), lines);
  assert.ok(!lines.includes('\\\\'), 'JSON escaping would make the command unrunnable');
});

test('output that is not a list of questions is an error, not an empty listing', () => {
  assert.throws(() => sq.parseQuestionListing('not json'), /did not print JSON/);
  assert.throws(() => sq.parseQuestionListing('{"unknown_module":"x"}'), /not a list of questions/);
  assert.throws(() => sq.parseQuestionListing('[{"module":"m"}]'), /entry 0 has no string key/);
});

// ─── answering ───────────────────────────────────────────────────────────────

test('a pending question falls back to its declared default', () => {
  const resolved = sq.resolveAnswers(
    [{ module: 'ma-ops', key: 'team', default: 'platform' }, { module: 'ma-ops', key: 'env', default: 'dev' }],
    { 'ma-ops': { env: 'prod' } }
  );
  assert.deepStrictEqual(resolved.map((r) => [r.key, r.value, r.from]), [
    ['team', 'platform', 'default'],
    ['env', 'prod', 'answers'],
  ]);
});

test('an empty supplied answer is not an answer', () => {
  const [r] = sq.resolveAnswers([{ module: 'm', key: 'k', default: 'd' }], { m: { k: '   ' } });
  assert.strictEqual(r.value, 'd');
  assert.strictEqual(r.from, 'default');
});

test('every pending question gets a value — setup.py refuses a missing one', () => {
  const pending = [{ module: 'a', key: 'x', default: '' }, { module: 'b', key: 'y', default: 'd' }];
  for (const r of sq.resolveAnswers(pending, {})) assert.strictEqual(typeof r.value, 'string');
});

test('an answer for a question that is not pending is reported, never sent', () => {
  const pending = [{ module: 'ma-ops', key: 'team', default: '' }];
  const given = { 'ma-ops': { team: 't', already_set: 'v' }, method: { user_name: 'n' } };
  const toml = sq.renderAnswersToml(sq.resolveAnswers(pending, given));
  assert.ok(!toml.includes('already_set'), toml);
  assert.ok(!toml.includes('user_name'), toml);
  assert.deepStrictEqual(sq.unusedAnswers(pending, given), [
    { module: 'ma-ops', key: 'already_set' },
    { module: 'method', key: 'user_name' },
  ]);
});

// ─── the answers file ────────────────────────────────────────────────────────

test('the file is [modules."<code>"] tables of basic strings', () => {
  const toml = sq.renderAnswersToml([
    { module: 'ma-atlassian', key: 'planning_space', value: 'ENG' },
    { module: 'ma-atlassian', key: 'jira_project_key', value: 'MA' },
    { module: 'ma-ops', key: 'team', value: 'platform' },
  ]);
  assert.ok(toml.includes('[modules."ma-atlassian"]'), toml);
  assert.ok(toml.includes('[modules."ma-ops"]'), toml);
  // sorted within a module, so two runs with equal answers write equal bytes
  assert.ok(toml.indexOf('"jira_project_key"') < toml.indexOf('"planning_space"'), toml);
});

test('a dotted key round-trips as a quoted key path, not a re-nested table', () => {
  const toml = sq.renderAnswersToml([{ module: 'm', key: 'tickets.site', value: 'https://x' }]);
  assert.ok(toml.includes('"tickets"."site" = "https://x"'), toml);
});

test('a value with quotes or a backslash is escaped', () => {
  const toml = sq.renderAnswersToml([{ module: 'm', key: 'k', value: 'a"b\\c' }]);
  assert.ok(toml.includes('"a\\"b\\\\c"'), toml);
});

test('the file contains only the modules table — setup.py refuses anything else', () => {
  const toml = sq.renderAnswersToml([{ module: 'm', key: 'k', value: 'v' }]);
  for (const line of toml.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    assert.ok(/^\[modules\./.test(line) || /^"/.test(line), `unexpected line: ${line}`);
  }
});

// ─── the run ─────────────────────────────────────────────────────────────────

test('with NO pending questions setup still runs — without an answers file', () => {
  // `setup.py` with no mode flag is the run that builds `_bmad/`; the answers
  // file only supplies what it needs along the way. Skipping the call because
  // nothing was pending installed the skills and left the project unset up,
  // which is exactly what the first real install produced: 72 skills and no
  // `_bmad/`.
  const { run, calls } = fakeRun([{ stdout: '[]' }, { stdout: '{}' }]);
  const r = sq.headlessSetup({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, modules: ['ma-ops'], run });
  assert.strictEqual(r.ran, true, 'setup must run even with nothing pending');
  assert.strictEqual(calls.length, 2, 'the listing, then setup itself');
  assert.deepStrictEqual(calls[1].argv, [SETUP, '--project-root', ROOT, '--skill', SKILL],
    'no --module-answers: setup.py refuses answers for questions that are not pending');
});

test('setupArgv is the plain setup form, with the roots', () => {
  assert.deepStrictEqual(
    sq.setupArgv({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, roots: ['/p/.claude/skills'] }),
    [SETUP, '--project-root', ROOT, '--skill', SKILL, '--root', '/p/.claude/skills']
  );
});

test('the temporary answers file is deleted after a successful run', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ac6-ok-'));
  let seen = null;
  const { run, calls } = fakeRun([
    { stdout: questions([{ module: 'ma-ops', key: 'team', default: 'platform' }]) },
    { stdout: '{}' },
  ]);
  const wrapped = (argv, opts) => {
    const i = argv.indexOf('--module-answers');
    if (i >= 0) {
      seen = { file: argv[i + 1], text: fs.readFileSync(argv[i + 1], 'utf8') };
      assert.ok(fs.existsSync(seen.file), 'the file must exist while setup.py reads it');
    }
    return run(argv, opts);
  };
  const r = sq.headlessSetup({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, modules: ['ma-ops'], run: wrapped, tmpDir: tmp });
  assert.strictEqual(r.ran, true);
  assert.strictEqual(calls.length, 2);
  assert.ok(seen && seen.text.includes('"team" = "platform"'), seen && seen.text);
  assert.ok(!fs.existsSync(seen.file), 'the answers file must be gone after a successful run');
  assert.deepStrictEqual(fs.readdirSync(tmp), [], 'its directory too');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('the temporary answers file is deleted after a failed run', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ac6-fail-'));
  let file = null;
  const run = (argv) => {
    const i = argv.indexOf('--module-answers');
    if (i < 0) return { status: 0, stdout: questions([{ module: 'ma-ops', key: 'team', default: 'platform' }]), stderr: '' };
    file = argv[i + 1];
    return { status: 1, stdout: '', stderr: 'boom' };
  };
  assert.throws(
    () => sq.headlessSetup({ setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, modules: ['ma-ops', 'ma-standards'], run, tmpDir: tmp }),
    (err) => {
      assert.strictEqual(err.name, 'SetupFailed');
      assert.strictEqual(err.stderr, 'boom');
      const text = err.instructions.join('\n');
      for (const code of ['ma-ops', 'ma-standards']) {
        assert.ok(text.includes(`bmad setup ${code}`), `missing the conversational form for ${code}`);
        assert.ok(text.includes(`--module ${code}`), `missing the scripted form for ${code}`);
      }
      return true;
    }
  );
  assert.ok(file && !fs.existsSync(file), 'the answers file must be gone after a failed run');
  assert.deepStrictEqual(fs.readdirSync(tmp), []);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('a failed listing never writes an answers file at all', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ac6-list-'));
  assert.throws(
    () => sq.headlessSetup({
      setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, modules: ['ma-ops'], tmpDir: tmp,
      run: () => ({ status: 2, stdout: '', stderr: 'no such file' }),
    }),
    /--list-config-questions failed/
  );
  assert.deepStrictEqual(fs.readdirSync(tmp), []);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('both runs go through the uv runner with the installer environment', () => {
  const { run, calls } = fakeRun([
    { stdout: questions([{ module: 'ma-ops', key: 'team', default: 'platform' }]) },
    { stdout: '{}' },
  ]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ac6-env-'));
  sq.headlessSetup({
    setupPy: SETUP, projectRoot: ROOT, skillPath: SKILL, modules: ['ma-ops'], run, tmpDir: tmp,
    uv: '/p/.ma-agents/runtime/win-x64/uv.exe', env: { UV_OFFLINE: '1', UV_NO_CACHE: '1' },
  });
  for (const c of calls) {
    assert.strictEqual(c.opts.uv, '/p/.ma-agents/runtime/win-x64/uv.exe');
    assert.strictEqual(c.opts.env.UV_OFFLINE, '1');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});
