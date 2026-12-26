'use strict';
/**
 * Story 39.19 — the install says what it left unconfigured.
 *
 * Two defects, one transcript. A question whose prompt says `(required)` was
 * accepted blank in silence, and the instruction-file question explained
 * nothing about itself.
 *
 * The PO's decision shapes what is tested here. Enforcing `(required)` at the
 * prompt was turned down: the wizard still accepts a blank, and the gap is
 * carried to the agent that will later need the answer. So there is NO test
 * that a blank is refused — a test asserting that would be asserting against
 * the decision. What is tested is that a blank is never again SILENT: it
 * reaches the block, the install record and the run's own output.
 *
 * The last two tests read the BUILT bundle rather than a fixture, because a
 * fixture cannot notice a re-pin that changes which questions are required.
 * They skip, loudly, when `bundle/` has not been built.
 */

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const modulesLib = require('../lib/v7-install/modules');
const { questionRequired, requiredGaps, readQuestions } = modulesLib;
const inject = require('../lib/v7-install/inject');
const wizard = require('../lib/v7-install/wizard');
const { buildInstallRecord } = require('../lib/v7-install/record');

let passed = 0;
let failed = 0;
let skipped = 0;

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

async function atest(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, why) { console.log(`  ‣ SKIPPED ${name} — ${why}`); skipped++; }

/** `bmod-ma-atlassian/bmod.toml` as the bundle ships it, trimmed to the questions. */
const ATLASSIAN = `[bmod]
code = "ma-atlassian"
version = "4.0.0-beta.7"

[[bmod.config_questions]]
key = "jira_project_key"
prompt = "Default Jira project key (required)"
default = ""
scope = "team"

[[bmod.config_questions]]
key = "planning_space"
prompt = "Confluence space key of the planning destination (required)"
default = ""
scope = "team"

[[bmod.config_questions]]
key = "tickets_space"
prompt = "Confluence space key of the tickets destination (empty: the planning space)"
default = ""
scope = "team"
`;

const BLOCK_ARGS = {
  version: '4.0.0-beta.8',
  modules: ['core-tools', 'method', 'ma-atlassian'],
  uvConfig: '{project-root}/.ma-agents/uv.toml',
  requiredPython: '>=3.11,<3.14',
};

console.log('\nStory 39.19 — required answers and the block that reports them\n');

// ─── AC1: what makes a question required ─────────────────────────────────────

test('AC1 a prompt ending (required) is required', () => {
  assert.strictEqual(questionRequired('', 'Default Jira project key (required)'), true);
});

test('AC1 a prompt with no marker is not required', () => {
  assert.strictEqual(
    questionRequired('', 'Confluence space key of the tickets destination (empty: the planning space)'),
    false,
  );
});

test('AC1 the marker is case-insensitive and tolerates spacing', () => {
  assert.strictEqual(questionRequired('', 'Jira key (Required)'), true);
  assert.strictEqual(questionRequired('', 'Jira key ( required )'), true);
});

test('AC1 the word `required` in prose is NOT the marker', () => {
  // The narrowness is the point: a false positive puts a line in every
  // project's AGENTS.md for a question the user was right to skip.
  assert.strictEqual(questionRequired('', 'The required format is a space key.'), false);
  assert.strictEqual(questionRequired('', 'Path to a required-reading folder'), false);
});

test('AC1 an explicit `required = true` makes a question required with no marker', () => {
  assert.strictEqual(questionRequired('required = true\n', 'Atlas output folder'), true);
});

test('AC1 an explicit `required = false` OVERRIDES the prompt marker', () => {
  // A record that bothers to state the fact outranks its own prose.
  assert.strictEqual(questionRequired('required = false\n', 'Jira key (required)'), false);
});

test('AC1 readQuestions marks each declared question', () => {
  const qs = readQuestions(ATLASSIAN, 'bmod.toml', 'ma-atlassian');
  assert.deepStrictEqual(
    qs.map((q) => [q.key, q.required]),
    [['jira_project_key', true], ['planning_space', true], ['tickets_space', false]],
  );
});

test('AC10 the declared prompt text is carried through untouched', () => {
  const qs = readQuestions(ATLASSIAN, 'bmod.toml', 'ma-atlassian');
  assert.strictEqual(qs[0].prompt, 'Default Jira project key (required)',
    'this story changes presentation and reporting, never a declaration');
});

// ─── AC2: which gaps are reported ────────────────────────────────────────────

const RECORDS = new Map([
  ['ma-atlassian', { code: 'ma-atlassian', questions: readQuestions(ATLASSIAN, 'f', 'ma-atlassian') }],
  ['ma-knowledge', {
    code: 'ma-knowledge',
    questions: [{ key: 'atlas_output', prompt: 'Folder (empty: default)', required: false }],
  }],
]);

test('AC2 a required question left blank is a gap', () => {
  assert.deepStrictEqual(
    requiredGaps(['ma-atlassian'], RECORDS, {}),
    [{ module: 'ma-atlassian', keys: ['jira_project_key', 'planning_space'] }],
  );
});

test('AC2 an answered required question is not a gap', () => {
  assert.deepStrictEqual(
    requiredGaps(['ma-atlassian'], RECORDS, { 'ma-atlassian': { jira_project_key: 'ABC', planning_space: 'PLAN' } }),
    [],
  );
});

test('AC2 a partially answered module reports only what is missing', () => {
  assert.deepStrictEqual(
    requiredGaps(['ma-atlassian'], RECORDS, { 'ma-atlassian': { jira_project_key: 'ABC' } }),
    [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  );
});

test('AC2 a whitespace-only answer is blank', () => {
  assert.deepStrictEqual(
    requiredGaps(['ma-atlassian'], RECORDS, { 'ma-atlassian': { jira_project_key: '   ', planning_space: '\t' } }),
    [{ module: 'ma-atlassian', keys: ['jira_project_key', 'planning_space'] }],
  );
});

test('AC2 a module with no required questions never appears', () => {
  assert.deepStrictEqual(requiredGaps(['ma-knowledge'], RECORDS, {}), []);
});

test('AC2 a module that was not selected is not reported', () => {
  // ma-atlassian has gaps, but the user did not install it.
  assert.deepStrictEqual(requiredGaps(['ma-knowledge'], RECORDS, {}), []);
});

test('AC2 an unknown code is skipped, not crashed on', () => {
  // Validation has already refused it; this must not be the thing that throws.
  assert.deepStrictEqual(requiredGaps(['banana'], RECORDS, {}), []);
});

test('AC2 modules are reported in a stable order', () => {
  const two = new Map(RECORDS);
  two.set('ma-ops', { code: 'ma-ops', questions: [{ key: 'z', prompt: 'Z (required)', required: true }] });
  assert.deepStrictEqual(
    requiredGaps(['ma-ops', 'ma-atlassian'], two, {}).map((u) => u.module),
    ['ma-atlassian', 'ma-ops'],
  );
});

// ─── AC3 / AC4: what the block says ──────────────────────────────────────────

test('AC3 with no gaps the block is byte-identical to the one before this story', () => {
  const before = inject.blockBody(BLOCK_ARGS);
  const after = inject.blockBody({ ...BLOCK_ARGS, unconfigured: [] });
  assert.strictEqual(before, after);
  assert.ok(!/was installed without/.test(after), 'a clean install gets no remark');
});

test('AC3 a gap adds one line naming the module, its keys and the fix', () => {
  const body = inject.blockBody({
    ...BLOCK_ARGS,
    unconfigured: [{ module: 'ma-atlassian', keys: ['jira_project_key', 'planning_space'] }],
  });
  const line = body.split('\n').find((l) => l.includes('was installed without'));
  assert.ok(line && line.includes('`ma-atlassian`'), `the module is named: ${line}`);
  assert.ok(!/-\*` skill/.test(line),
    'the remark must not assume skills are named after their module; upstream\'s are not');
  assert.ok(line.includes('`jira_project_key`') && line.includes('`planning_space`'), line);
  assert.ok(line.includes('bmad setup ma-atlassian'), `the fix must be in the line: ${line}`);
});

test('AC3 one line per module, not per key', () => {
  const body = inject.blockBody({
    ...BLOCK_ARGS,
    unconfigured: [{ module: 'ma-atlassian', keys: ['jira_project_key', 'planning_space'] }],
  });
  assert.strictEqual(body.split('\n').filter((l) => l.includes('ma-atlassian was installed')
    || l.includes('`ma-atlassian` was installed')).length, 1);
});

test('AC3 two unconfigured modules get two lines', () => {
  const body = inject.blockBody({
    ...BLOCK_ARGS,
    unconfigured: [
      { module: 'ma-atlassian', keys: ['planning_space'] },
      { module: 'ma-ops', keys: ['z'] },
    ],
  });
  assert.strictEqual(body.split('\n').filter((l) => l.includes('was installed without')).length, 2);
});

test('AC3 an empty key list produces no line', () => {
  const body = inject.blockBody({ ...BLOCK_ARGS, unconfigured: [{ module: 'ma-ops', keys: [] }] });
  assert.ok(!/was installed without/.test(body));
});

test('AC4 the remark tells the reader to CHECK, so a stale one self-corrects', () => {
  // The block is rewritten only by an install, while `bmad setup` fixes the
  // answers without touching AGENTS.md. A remark phrased as a statement of
  // fact would be false from the moment the user complies, and would stay
  // false in front of every agent that reads the file.
  const body = inject.blockBody({
    ...BLOCK_ARGS, unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  });
  const line = body.split('\n').find((l) => l.includes('was installed without'));
  assert.ok(/check whether/i.test(line), `the remark must ask the agent to verify first: ${line}`);
  assert.ok(/if not/i.test(line), `the remark must be conditional on what it finds: ${line}`);
});

test('AC4 the remark does not assert the key is currently unset', () => {
  const line = inject.blockBody({
    ...BLOCK_ARGS, unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  }).split('\n').find((l) => l.includes('was installed without'));
  assert.ok(!/\bis unset\b/.test(line) && !/\bare unset\b/.test(line),
    `a present-tense claim about state goes stale: ${line}`);
});

test('AC3 singular and plural read correctly', () => {
  const one = inject.blockBody({ ...BLOCK_ARGS, unconfigured: [{ module: 'm', keys: ['a'] }] });
  const two = inject.blockBody({ ...BLOCK_ARGS, unconfigured: [{ module: 'm', keys: ['a', 'b'] }] });
  assert.ok(/without an answer for/.test(one), one);
  assert.ok(/without answers for/.test(two), two);
});

// ─── AC11: the headless guard reads the records, not a constant ──────────────

const { validateAnswers, normalizeAnswers, MA_ATLASSIAN_REQUIRED } = require('../lib/v7-install/answers');

function headless(moduleCodes, moduleAnswers, knownModules) {
  return validateAnswers(
    normalizeAnswers({ scope: 'project', tools: ['claude-code'], modules: moduleCodes, moduleAnswers }),
    { yes: true, knownModules, agents: require('../lib/agents') },
  );
}

test('AC11 --yes still refuses ma-atlassian with no answers, from the records', () => {
  const problems = headless(['core-tools', 'method', 'ma-atlassian'], {}, RECORDS);
  const p = problems.find((x) => x.includes('--yes cannot install'));
  assert.ok(p, `expected the guard to fire: ${JSON.stringify(problems)}`);
  assert.ok(p.includes('jira_project_key, planning_space'), p);
  assert.ok(p.includes('--answers under [ma-atlassian]'), p);
});

test('AC11 --yes passes once the required answers are given', () => {
  const problems = headless(['core-tools', 'method', 'ma-atlassian'],
    { 'ma-atlassian': { jira_project_key: 'ABC', planning_space: 'PLAN' } }, RECORDS);
  assert.deepStrictEqual(problems.filter((x) => x.includes('--yes cannot install')), []);
});

test('AC11 the guard now covers a module that is not ma-atlassian', () => {
  // The old rule was two keys of one module, hardcoded. A re-pin that marks
  // any other question required was guarded by nothing.
  const records = new Map(RECORDS);
  records.set('ma-ops', {
    code: 'ma-ops',
    questions: [{ key: 'tenant', prompt: 'Tenant (required)', required: true }],
  });
  const p = headless(['core-tools', 'method', 'ma-ops'], {}, records)
    .find((x) => x.includes('--yes cannot install'));
  assert.ok(p && p.includes('ma-ops: tenant'), `expected ma-ops to be guarded: ${p}`);
  assert.ok(p.includes('--answers under [ma-ops]'), p);
});

test('AC11 with no records the floor still applies', () => {
  const p = headless(['core-tools', 'method', 'ma-atlassian'], {}, null)
    .find((x) => x.includes('--yes cannot install'));
  assert.ok(p && p.includes(MA_ATLASSIAN_REQUIRED.join(', ')), `${p}`);
});

test('AC11 a record declaring NO questions cannot switch the guard off', () => {
  // The failure mode of a data-derived rule: thin data, silent rule. The
  // records may only add to the floor.
  const thin = new Map([['ma-atlassian', { code: 'ma-atlassian', questions: [] }]]);
  const p = headless(['core-tools', 'method', 'ma-atlassian'], {}, thin)
    .find((x) => x.includes('--yes cannot install'));
  assert.ok(p && p.includes('jira_project_key, planning_space'),
    `a thin record must not disarm the guard: ${p}`);
});

test('AC11 the floor is not double-reported when the records agree', () => {
  const problems = headless(['core-tools', 'method', 'ma-atlassian'], {}, RECORDS)
    .filter((x) => x.includes('--yes cannot install'));
  assert.strictEqual(problems.length, 1, problems.join(' | '));
  assert.strictEqual((problems[0].match(/planning_space/g) || []).length, 1, problems[0]);
});

test('AC9 a module with no required gaps is not refused by --yes', () => {
  assert.deepStrictEqual(
    headless(['core-tools', 'method', 'ma-knowledge'], {}, RECORDS)
      .filter((x) => x.includes('--yes cannot install')),
    [],
  );
});

// ─── AC5: the install record ─────────────────────────────────────────────────

function recordArgs(extra) {
  return {
    version: '4.0.0-beta.8',
    bmadRef: null,
    scope: 'project',
    platform: 'win-x64',
    paths: { base: 'b', runtimeDir: 'r', skillsCliDir: 's', uvConfig: 'u', uvConfigIsShared: false },
    modules: [],
    ...extra,
  };
}

test('AC5 install.json carries the gaps', () => {
  const rec = buildInstallRecord(recordArgs({
    unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  }));
  assert.deepStrictEqual(rec.unconfigured, [{ module: 'ma-atlassian', keys: ['planning_space'] }]);
});

test('AC5 a clean install records an empty array, never undefined', () => {
  // `status` and support transcripts read this field; absent and empty must
  // not look alike.
  assert.deepStrictEqual(buildInstallRecord(recordArgs({})).unconfigured, []);
});

test('AC5 the record holds a copy, not the caller\'s array', () => {
  const gaps = [{ module: 'ma-atlassian', keys: ['planning_space'] }];
  const rec = buildInstallRecord(recordArgs({ unconfigured: gaps }));
  gaps[0].keys.push('jira_project_key');
  assert.deepStrictEqual(rec.unconfigured[0].keys, ['planning_space']);
});

// ─── AC7: --no-inject suppresses the remark, not the finding ─────────────────

test('AC7 --no-inject writes no block at all', () => {
  const out = inject.injectBlock({
    projectRoot: 'nowhere', ...BLOCK_ARGS, noInject: true,
    unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  });
  assert.strictEqual(out.disabled, true);
  assert.deepStrictEqual(out.written, []);
});

test('AC7 the record still carries the gaps when the block is off', () => {
  const rec = buildInstallRecord(recordArgs({
    unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
  }));
  assert.strictEqual(rec.unconfigured.length, 1, 'the finding does not ride on the block');
});

test('AC3 the remark reaches a real AGENTS.md', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-19-'));
  try {
    inject.injectBlock({
      projectRoot: dir, ...BLOCK_ARGS,
      unconfigured: [{ module: 'ma-atlassian', keys: ['planning_space'] }],
    });
    const text = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
    assert.ok(text.includes('bmad setup ma-atlassian'), 'the written file carries the fix');
    assert.ok(text.includes('<!-- ma-agents'), 'and it is inside the markers');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── AC8 / AC9: the instruction-file question ────────────────────────────────

async function driveWizard({ preset = {}, answers = {} } = {}) {
  const asked = [];
  const logged = [];
  const modules = new Map([['ma-ops', { code: 'ma-ops', questions: [] }]]);
  const result = await wizard.runWizard({
    preset: { scope: 'project', tools: ['claude-code'], modules: ['ma-ops'], ...preset },
    modules,
    log: (m) => logged.push(m),
    ask: async (q) => {
      asked.push(q);
      if (Object.prototype.hasOwnProperty.call(answers, q.name)) return answers[q.name];
      if (q.type === 'confirm') return true;
      return '';
    },
  });
  return { asked, logged, result };
}

(async () => {
  await atest('AC8 the question says ADD rather than WRITE', async () => {
    const { asked } = await driveWizard();
    const q = asked.find((a) => a.name === 'inject');
    assert.ok(q, 'the question is still asked');
    assert.strictEqual(q.message, 'Add the ma-agents block to this project\'s instruction files?');
  });

  await atest('AC8 the question keeps one line and a default of yes', async () => {
    const { asked } = await driveWizard();
    const q = asked.find((a) => a.name === 'inject');
    assert.strictEqual(q.type, 'confirm');
    assert.strictEqual(q.initial, true);
    assert.ok(q.message.length <= 80, `the question must fit a line: ${q.message.length}`);
  });

  await atest('AC8 the detail names the files, the purpose and the cost of `n`', async () => {
    const { logged } = await driveWizard();
    const detail = logged.join('\n');
    assert.ok(/AGENTS\.md/.test(detail), 'which file is always written');
    assert.ok(/CLAUDE\.md/.test(detail), 'and which are written when present');
    assert.ok(/`bmad` skill/.test(detail), 'what the block is for');
    assert.ok(/Python/.test(detail), 'and the second thing it carries');
    assert.ok(/will not know to use them/.test(detail), 'the consequence of answering n');
  });

  await atest('AC8 the detail is printed BEFORE the question', async () => {
    // The prompt owns the last line of the screen until it is answered, so
    // anything printed after it is never seen beside it.
    const order = [];
    const modules = new Map([['ma-ops', { code: 'ma-ops', questions: [] }]]);
    await wizard.runWizard({
      preset: { scope: 'project', tools: ['claude-code'], modules: ['ma-ops'] },
      modules,
      log: (m) => { if (/AGENTS\.md/.test(m)) order.push('detail'); },
      ask: async (q) => { if (q.name === 'inject') order.push('question'); return q.type === 'confirm' ? true : ''; },
    });
    assert.deepStrictEqual(order, ['detail', 'question']);
  });

  await atest('AC9 --inject=false asks nothing and prints no detail', async () => {
    const { asked, logged } = await driveWizard({ preset: { inject: false } });
    assert.ok(!asked.some((a) => a.name === 'inject'), 'a scripted answer is not re-asked');
    assert.ok(!logged.some((l) => /AGENTS\.md/.test(l)),
      'and the explanation of a question nobody was asked is noise');
  });

  await atest('AC9 the answer still lands in the answers object', async () => {
    const { result } = await driveWizard({ answers: { inject: false } });
    assert.strictEqual(result.answers.inject, false);
  });

  // ─── against the built bundle ──────────────────────────────────────────────

  const bundleDir = path.join(__dirname, '..', 'bundle');
  if (!fs.existsSync(path.join(bundleDir, 'manifest.json'))) {
    skip('the shipped bundle marks exactly two questions required', 'bundle/ is not built');
    skip('every required question in the bundle is reachable from the wizard', 'bundle/ is not built');
  } else {
    const { modules } = modulesLib.discoverModules(bundleDir);

    test('the shipped bundle marks exactly two questions required', () => {
      const required = [];
      for (const [code, record] of modules) {
        for (const q of record.questions || []) if (q.required) required.push(`${code}.${q.key}`);
      }
      assert.deepStrictEqual(required.sort(),
        ['ma-atlassian.jira_project_key', 'ma-atlassian.planning_space'],
        'a re-pin that marks a new question required should show up here, not in a user transcript');
    });

    test('AC11 the floor constant still agrees with the shipped records', () => {
      // The one direction the floor and the records can drift. If a future
      // extensions release drops `(required)` from a prompt, this fails here
      // rather than leaving `--yes` refusing an answer nothing asks for.
      const declared = (modules.get('ma-atlassian').questions || [])
        .filter((q) => q.required).map((q) => q.key).sort();
      assert.deepStrictEqual(declared, [...MA_ATLASSIAN_REQUIRED].sort());
    });

    test('a real install of ma-atlassian with no answers reports both keys', () => {
      assert.deepStrictEqual(
        requiredGaps(['core-tools', 'method', 'ma-atlassian'], modules, {}),
        [{ module: 'ma-atlassian', keys: ['jira_project_key', 'planning_space'] }],
        'the exact transcript that raised this story',
      );
    });
  }

  console.log(`\n  ${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}\n`);
  process.exit(failed ? 1 : 0);
})();
