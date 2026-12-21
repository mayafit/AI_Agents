'use strict';
/**
 * Story 39.15 — the installer asks questions a person at a terminal can answer.
 *
 * The defect was invisible to every existing test because every existing test
 * asserts the DECLARATION or the resulting answer object, and the declaration
 * was never wrong. What was wrong was the string handed to `ask()`. So the
 * assertions here are on the rendered question: the message, its choices, and
 * what was logged beneath it (AC8).
 *
 * The last test in the file compares the override table against the BUILT
 * bundle rather than a fixture, because a fixture cannot notice a re-pin. It
 * is skipped, loudly, when `bundle/` has not been built.
 */

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const qt = require('../lib/v7-install/question-text');
const wizard = require('../lib/v7-install/wizard');
const { discoverModules } = require('../lib/v7-install/modules');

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

// The two declarations verbatim, as bmad-method v7.2.0 writes them. Copied
// rather than read from the bundle so the presentation tests run without one.
const REPO_TOPOLOGY = 'Is this workspace a single repo (`monorepo`: everything in this one '
  + 'repository) or one repo of several (`polyrepo`: sibling repositories that together make '
  + 'up the product)? Inspect first for clues, such as other `.git` repositories in the parent '
  + 'folder, a workspace file, or a sibling `_bmad-output` or `_bmad-obeya` folder, and propose '
  + 'what you find for the user to confirm.';
const DESIGN_SYSTEM = 'Path to a brand or design system that documents and visuals should '
  + 'follow (a DESIGN.md, brand guide, CSS tokens, or a folder of them). If the project already '
  + 'has one, offer its path. Leave empty for none; it can be set later.';

console.log('\nStory 39.15 — the rendered question\n');

// ─── AC1 / AC2: the shortening rule ──────────────────────────────────────────

test('AC1 a 375-character prompt is shown as its first sentence, the rest kept', () => {
  assert.strictEqual(REPO_TOPOLOGY.length, 375, 'the declaration under test');
  const { message, detail } = qt.shortenPrompt(REPO_TOPOLOGY);
  assert.ok(message.length < 180, `the question must fit a terminal line or two, got ${message.length}`);
  assert.ok(message.startsWith('Is this workspace a single repo'), message);
  assert.ok(message.endsWith('make up the product)?'), `the question must end at the question: ${message}`);
  assert.ok(detail.startsWith('Inspect first for clues'),
    'the agent-directed remainder is what moves out of the way');
  assert.strictEqual(`${message} ${detail}`, REPO_TOPOLOGY,
    'nothing may be lost: the two parts must reconstruct the declaration');
});

test('AC1 the 225-character design_system prompt is shortened the same way', () => {
  const { message, detail } = qt.shortenPrompt(DESIGN_SYSTEM);
  assert.ok(message.endsWith('or a folder of them).'), message);
  assert.ok(detail.includes('Leave empty for none'), 'the "none" hint is kept, just not as the question');
  assert.strictEqual(`${message} ${detail}`, DESIGN_SYSTEM);
});

test('AC2 a prompt at or under the threshold is shown exactly as declared', () => {
  for (const p of [
    'Default Jira project key (required)',
    'Confluence space key of the planning destination (required)',
    'Folder the Knowledge Atlas is written to (empty: {output_folder}/knowledge-atlas)',
    'Where should the creative record live (voice bible, exemplars, audience, canon, braindumps, threads)?',
    'Optional path to an existing writing or speaking voice guide. Leave empty to use {record_folder}/voice-bible.md.',
  ]) {
    assert.ok(p.length <= qt.HEAD_MAX, `${p.length} should be within the threshold`);
    assert.deepStrictEqual(qt.shortenPrompt(p), { message: p, detail: '' }, p);
  }
});

test('AC2 `(required)` survives: it is the only sign a blank answer fails', () => {
  const long = 'Default Jira project key (required). This must match the key in the URL of any '
    + 'issue in the project, and it is upper case by convention, such as ABC or PLATFORM.';
  assert.ok(long.length > qt.HEAD_MAX);
  const { message } = qt.shortenPrompt(long);
  assert.ok(message.includes('(required)'), `the marker must stay in the question: ${message}`);
});

test('AC2 a short opening clause is NOT mistaken for the question', () => {
  const p = 'Leave empty for none. Path to the brand or design system that the documents and '
    + 'the visuals produced by this project are expected to follow in every detail.';
  assert.ok(p.length > qt.HEAD_MAX);
  assert.deepStrictEqual(qt.shortenPrompt(p), { message: p, detail: '' },
    'below the floor the full prompt is shown rather than a misleading fragment');
});

test('AC2 one enormous sentence is shown whole, never chopped mid-word', () => {
  const p = `${'a'.repeat(qt.HEAD_CEILING + 10)}. And a second sentence.`;
  const { message, detail } = qt.shortenPrompt(p);
  assert.strictEqual(detail, '');
  assert.strictEqual(message, p, 'past the ceiling there is no good cut, so nothing is hidden');
});

test('AC2 a period inside a word or an abbreviation is not a sentence boundary', () => {
  const p = 'Path to the file (a DESIGN.md, a brand guide, e.g. tokens.css, or a folder of them) '
    + 'that every document produced by this project is expected to follow.';
  assert.ok(p.length > qt.HEAD_MAX);
  const { message } = qt.shortenPrompt(p);
  assert.ok(!message.endsWith('DESIGN.md,'), 'must not cut at DESIGN.md');
  assert.strictEqual(message, p, 'with no real boundary, the whole prompt is the question');
});

test('AC2 a prompt with no sentence end at all is left alone', () => {
  const p = `Where should this go ${'x'.repeat(200)}`;
  assert.deepStrictEqual(qt.shortenPrompt(p), { message: p, detail: '' });
});

// ─── AC3 / AC4: repo_topology is a select, from a verified table ─────────────

test('AC3 repo_topology offers exactly monorepo and polyrepo, default preselected', () => {
  const got = qt.choicesFor({ module: 'method', key: 'repo_topology', prompt: REPO_TOPOLOGY, default: 'monorepo' });
  assert.deepStrictEqual(got, { choices: ['monorepo', 'polyrepo'], initial: 0 });
});

test('AC4 the table is checked against the declaration: a changed prompt falls back', () => {
  const notes = [];
  const got = qt.choicesFor(
    { module: 'method', key: 'repo_topology', prompt: 'Is this one repository or several?', default: 'monorepo' },
    { log: (m) => notes.push(m) },
  );
  assert.strictEqual(got, null, 'a prompt that no longer names the choices must not drive a select');
  assert.ok(notes.join('\n').includes('polyrepo'), `the run must say why: ${notes.join('\n')}`);
});

test('AC4 a default outside the table falls back too, and says so', () => {
  const notes = [];
  const got = qt.choicesFor(
    { module: 'method', key: 'repo_topology', prompt: REPO_TOPOLOGY, default: 'workspace' },
    { log: (m) => notes.push(m) },
  );
  assert.strictEqual(got, null);
  assert.ok(notes.join('\n').includes('workspace'), notes.join('\n'));
});

test('AC4 every other question stays free text', () => {
  assert.strictEqual(qt.choicesFor({ module: 'core-tools', key: 'design_system', prompt: DESIGN_SYSTEM, default: '' }), null);
  assert.strictEqual(qt.choicesFor({ module: 'ma-knowledge', key: 'atlas_output', prompt: 'Folder', default: '' }), null);
  assert.strictEqual(qt.choicesFor(null), null);
});

test('AC4 the same key under another module is not the same question', () => {
  assert.strictEqual(
    qt.choicesFor({ module: 'ma-ops', key: 'repo_topology', prompt: REPO_TOPOLOGY, default: 'monorepo' }),
    null,
    'the table is keyed by module and key, not by key alone',
  );
});

// ─── AC8: what the wizard actually hands to ask() ────────────────────────────

/** Drive the wizard over one declared question and capture the ask() calls. */
async function render(question, { answer = '' } = {}) {
  const modules = new Map([
    ['method', { code: 'method', version: '7.2.0', members: [], questions: [{ module: 'method', scope: 'team', ...question }] }],
    ['core-tools', { code: 'core-tools', version: '7.2.0', members: [], questions: [] }],
  ]);
  const asked = [];
  const logged = [];
  const { answers } = await wizard.runWizard({
    modules,
    preset: { scope: 'project', tools: ['claude-code'], modules: [], inject: false },
    log: (m) => logged.push(m),
    ask: async (q) => {
      asked.push(q);
      if (q.name === 'source') return '';
      if (q.name === 'inject') return false;
      return answer;
    },
  });
  return { asked, logged, answers };
}

(async () => {
  await atest('AC8 the message passed to ask() is the short question, not 375 characters', async () => {
    const { asked, logged } = await render({ key: 'repo_topology', prompt: REPO_TOPOLOGY, default: 'monorepo' });
    const q = asked.find((a) => a.name === 'method.repo_topology');
    assert.ok(q, `the question must still be asked: ${asked.map((a) => a.name).join(', ')}`);
    assert.ok(q.message.length < 180, `rendered ${q.message.length} characters: ${q.message}`);
    assert.ok(!q.message.includes('Inspect first'), 'the agent instruction must not be the question');
    assert.ok(logged.some((l) => l.includes('Inspect first for clues')),
      `and must still be printed beneath it: ${JSON.stringify(logged)}`);
  });

  await atest('AC3 the wizard asks repo_topology as a select with the default preselected', async () => {
    const { asked, answers } = await render(
      { key: 'repo_topology', prompt: REPO_TOPOLOGY, default: 'monorepo' }, { answer: 'polyrepo' },
    );
    const q = asked.find((a) => a.name === 'method.repo_topology');
    assert.strictEqual(q.type, 'select', 'two valid answers must not be a free-text field');
    assert.deepStrictEqual(q.choices, [
      { title: 'monorepo', value: 'monorepo' }, { title: 'polyrepo', value: 'polyrepo' },
    ]);
    assert.strictEqual(q.initial, 0, 'the declared default is the preselected choice (AC5)');
    assert.strictEqual(answers.moduleAnswers.method.repo_topology, 'polyrepo',
      'and the chosen value reaches the answer model');
  });

  await atest('AC5 a text question carries its default as `initial`, not twice in the message', async () => {
    const { asked } = await render({ key: 'atlas_output', prompt: 'Folder the Knowledge Atlas is written to', default: 'docs/atlas' });
    const q = asked.find((a) => a.name === 'method.atlas_output');
    assert.strictEqual(q.type, 'text');
    assert.strictEqual(q.initial, 'docs/atlas');
    assert.ok(!q.message.includes('[docs/atlas]'),
      `the default is prefilled, so restating it in the message shows it twice: ${q.message}`);
  });

  await atest('AC6 the module source is asked ONCE, and not at all when --source gave one', async () => {
    const one = await render({ key: 'atlas_output', prompt: 'Folder', default: '' });
    const sourceQuestions = one.asked.filter((a) => a.name === 'source');
    assert.strictEqual(sourceQuestions.length, 1, 'asked once, not in a loop until a blank line');
    assert.ok(/Enter for none/.test(sourceQuestions[0].message),
      `the "none" default must be in the question: ${sourceQuestions[0].message}`);

    // The loop exited on the FIRST blank answer, so counting questions in a
    // run that answers blank cannot see it. Answer with a real source: the
    // old code would come back and ask for another one.
    const answeredOnce = [];
    const given = await wizard.runWizard({
      modules: new Map(),
      preset: { scope: 'project', tools: ['claude-code'], modules: [], inject: false },
      ask: async (q) => {
        answeredOnce.push(q.name);
        // A wizard that loops on this question never returns; fail instead of hanging.
        if (answeredOnce.length > 20) throw new Error('the wizard is still asking: ' + answeredOnce.join(', '));
        return q.name === 'source' ? '/opt/mods' : '';
      },
    });
    assert.strictEqual(answeredOnce.filter((n) => n === 'source').length, 1,
      'answering the question must not produce the same question again');
    assert.deepStrictEqual(given.answers.sources, ['/opt/mods']);

    const asked = [];
    const { answers } = await wizard.runWizard({
      modules: new Map(),
      preset: { scope: 'project', tools: ['claude-code'], modules: [], sources: ['/opt/mods'], inject: false },
      ask: async (q) => { asked.push(q.name); return ''; },
    });
    assert.ok(!asked.includes('source'), `a source given by flag must not be asked for: ${asked.join(', ')}`);
    assert.deepStrictEqual(answers.sources, ['/opt/mods']);
  });

  // ─── AC4 drift guard: the table against the real declaration ───────────────

  const bundle = path.join(__dirname, '..', 'bundle');
  if (!fs.existsSync(path.join(bundle, 'manifest.json'))) {
    console.log('  ↷ skipped: the override table against the BUILT bundle — no bundle/ here. '
      + 'Run `node bin/cli.js bundle build --skip-runtime` to check a re-pin; CI always has one.');
    skipped++;
  } else await atest('AC4 the override table still matches the BUILT bundle', async () => {
    const { modules } = discoverModules(bundle);
    const declared = [];
    for (const [code, rec] of modules) {
      for (const q of rec.questions || []) declared.push([`${code}.${q.key}`, q]);
    }
    for (const [id, choices] of qt.ENUMERATED) {
      const found = declared.find(([d]) => d === id);
      assert.ok(found, `${id} is in the override table but the bundle no longer declares it. `
        + 'Remove the entry or re-point it (lib/v7-install/question-text.js).');
      const got = qt.choicesFor(found[1]);
      assert.ok(got, `${id} is declared but no longer passes the table's own checks: `
        + `prompt=${JSON.stringify(found[1].prompt)} default=${JSON.stringify(found[1].default)}`);
      assert.deepStrictEqual(got.choices, choices);
    }
    // And the shortening rule, applied to every real declaration: a question
    // is never rendered as a fragment and never loses text.
    for (const [id, q] of declared) {
      const { message, detail } = qt.shortenPrompt(q.prompt);
      assert.ok(message.length >= Math.min(q.prompt.length, qt.MIN_HEAD),
        `${id} renders as a fragment: ${message}`);
      assert.strictEqual(detail ? `${message} ${detail}` : message, q.prompt.trim(),
        `${id} loses text in rendering`);
    }
  });

  console.log(`\n  ${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}\n`);
  process.exit(failed ? 1 : 0);
})();
