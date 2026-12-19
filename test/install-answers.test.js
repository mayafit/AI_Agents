#!/usr/bin/env node
/**
 * Story 39.2 AC1 and AC2 (FR298) — the answer model, and the `--yes` refusal.
 *
 * AC1's real claim is that the wizard and `--yes` cannot drift apart. That is a
 * claim about SHAPE, not about two runs happening to agree today: the install
 * sequence takes one input type, and the two producers both build it. So the
 * cases here pin the normal form — the same answers given in any order produce
 * the same object, deeply equal and equally ordered — because that is what
 * makes "equal answers, equal tree" true by construction rather than by luck.
 *
 * AC2 is the refusal: with `ma-atlassian` selected and a required answer empty,
 * `--yes` must stop BEFORE writing anything and name every missing key. The
 * "before anything is written" half is proved in install-runtime.test.js, where
 * there is a tree to leave untouched; here the rule itself is pinned, including
 * the part that is easy to get backwards — interactively it is NOT an error,
 * because the wizard can still ask.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const a = require('../lib/v7-install/answers');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpFile(body) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'answers-'));
  cleanup.push(d);
  const f = path.join(d, 'answers.toml');
  fs.writeFileSync(f, body);
  return f;
}

console.log('\nStory 39.2 AC1/AC2: the answer model and the --yes refusal (FR298)\n');

// ─── the normal form ─────────────────────────────────────────────────────────

test('core-tools and method are always installed, however the answers arrive', () => {
  for (const modules of [[], ['ma-ops'], ['method'], ['core-tools', 'method']]) {
    const n = a.normalizeAnswers({ modules });
    assert.ok(n.modules.includes('core-tools'), `core-tools missing for ${JSON.stringify(modules)}`);
    assert.ok(n.modules.includes('method'), `method missing for ${JSON.stringify(modules)}`);
  }
});

test('the same answers in a different ORDER normalize to the identical object', () => {
  const one = a.normalizeAnswers({
    scope: 'project', tools: ['claude-code', 'cline'], modules: ['ma-knowledge', 'ma-ops'],
    moduleAnswers: { 'ma-knowledge': { atlas_output: '' }, 'ma-ops': {} },
  });
  const two = a.normalizeAnswers({
    scope: 'project', tools: ['cline', 'claude-code'], modules: ['ma-ops', 'ma-knowledge'],
    moduleAnswers: { 'ma-ops': {}, 'ma-knowledge': { atlas_output: '' } },
  });
  assert.deepStrictEqual(one, two, 'answer order changed the normal form');
  assert.strictEqual(JSON.stringify(one), JSON.stringify(two), 'the two differ in KEY ORDER, so a serialized record would differ');
});

test('a duplicated module or tool is collapsed, not installed twice', () => {
  const n = a.normalizeAnswers({ tools: ['claude-code', 'claude-code'], modules: ['ma-ops', 'ma-ops', 'core-tools'] });
  assert.strictEqual(n.tools.filter((t) => t === 'claude-code').length, 1);
  assert.strictEqual(n.modules.filter((m) => m === 'ma-ops').length, 1);
  assert.strictEqual(n.modules.filter((m) => m === 'core-tools').length, 1);
});

test('the default selection is the one the PRD states', () => {
  // `ma-knowledge` left this set on 2026-12-19 (Story 39.17 AC4, PO decision):
  // a module nobody asked for was being installed and then configured. It
  // stays SELECTABLE, and the wizard's modules question — unreachable until
  // Story 39.17 — is now how a user takes it.
  assert.deepStrictEqual([...a.DEFAULT_MODULES].sort(),
    ['core-tools', 'ma-ops', 'ma-standards', 'method'].sort());
  assert.ok(a.SELECTABLE.includes('ma-knowledge'),
    'removing it from the defaults must not remove it from the choices');
});

// ─── AC2: the --yes refusal ──────────────────────────────────────────────────

// The two answers FR300 marks required (Decision P5-12.6; Story 40.4 reduced the set from four).
const ATLASSIAN_OK = {
  jira_project_key: 'KAN',
  planning_space: 'PLAN',
};

test('the --yes required set is exactly the two answers FR300 marks required', () => {
  // A set assertion, not a membership one: re-adding a member turns this red, which is what Story 40.4 AC3
  // asks for. The names it would be re-adding are fenced out of this file by
  // test/atlassian-removed-answers.test.js, so this check names neither.
  assert.deepStrictEqual([...a.MA_ATLASSIAN_REQUIRED], ['jira_project_key', 'planning_space']);
});

test('--yes with every ma-atlassian answer present is accepted', () => {
  const n = a.normalizeAnswers({ modules: ['ma-atlassian'], moduleAnswers: { 'ma-atlassian': ATLASSIAN_OK } });
  assert.deepStrictEqual(a.validateAnswers(n, { yes: true }), []);
});

test('--yes NAMES every missing ma-atlassian answer, not just the first', () => {
  const n = a.normalizeAnswers({
    modules: ['ma-atlassian'],
    moduleAnswers: { 'ma-atlassian': { planning_root_page: 'Home' } },
  });
  const problems = a.validateAnswers(n, { yes: true });
  assert.strictEqual(problems.length, 1, `expected one problem, got ${JSON.stringify(problems)}`);
  for (const k of ['jira_project_key', 'planning_space']) {
    assert.ok(problems[0].includes(k), `${k} is not named: ${problems[0]}`);
  }
  assert.ok(!problems[0].includes('planning_root_page'), 'an answer that is not required is reported as missing');
});

test('--yes with only ONE of the two required answers still refuses, naming the other', () => {
  for (const [given, missing] of [['jira_project_key', 'planning_space'], ['planning_space', 'jira_project_key']]) {
    const n = a.normalizeAnswers({ modules: ['ma-atlassian'], moduleAnswers: { 'ma-atlassian': { [given]: 'X' } } });
    const problems = a.validateAnswers(n, { yes: true });
    assert.strictEqual(problems.length, 1, `expected one problem, got ${JSON.stringify(problems)}`);
    assert.ok(problems[0].includes(missing), `${missing} is not named: ${problems[0]}`);
    assert.ok(!problems[0].includes(given), `${given} was given but is reported missing: ${problems[0]}`);
  }
});

test('an EMPTY or whitespace answer counts as missing, not as an answer', () => {
  for (const bad of ['', '   ', undefined, null]) {
    const n = a.normalizeAnswers({
      modules: ['ma-atlassian'],
      moduleAnswers: { 'ma-atlassian': { ...ATLASSIAN_OK, planning_space: bad } },
    });
    const problems = a.validateAnswers(n, { yes: true });
    assert.strictEqual(problems.length, 1, `${JSON.stringify(bad)} was accepted as an answer`);
    assert.ok(problems[0].includes('planning_space'), problems[0]);
  }
});

test('INTERACTIVELY the same missing answers are NOT an error: the wizard can still ask', () => {
  const n = a.normalizeAnswers({ modules: ['ma-atlassian'], moduleAnswers: {} });
  assert.deepStrictEqual(a.validateAnswers(n, { yes: false }), [],
    'the interactive path refused answers it is able to ask for');
});

test('without ma-atlassian selected, --yes needs none of those answers', () => {
  const n = a.normalizeAnswers({ modules: ['ma-ops'] });
  assert.deepStrictEqual(a.validateAnswers(n, { yes: true }), []);
});

// ─── conditional modules follow the manifest ─────────────────────────────────

test('tea and cis are refused with the manifest\'s own reason when the bundle omits them', () => {
  const manifest = {
    modules: ['bmad-method', 'tea'],
    omitted: [{ name: 'cis', reason: 'bmadRef.cis is empty: no cis tag carries a bmod record' }],
  };
  const n = a.normalizeAnswers({ modules: ['cis'] });
  const problems = a.validateAnswers(n, { manifest });
  assert.strictEqual(problems.length, 1, JSON.stringify(problems));
  assert.ok(problems[0].includes('no cis tag carries a bmod record'), `the recorded reason is not printed: ${problems[0]}`);
});

test('an unknown module is refused by name', () => {
  const n = a.normalizeAnswers({ modules: ['ma-nonsense'] });
  const problems = a.validateAnswers(n);
  assert.ok(problems.some((p) => p.includes('ma-nonsense')), JSON.stringify(problems));
});

// ─── the --answers file, parsed strictly ─────────────────────────────────────

test('a well-formed --answers file parses to tables of scalars', () => {
  const parsed = a.parseAnswersToml([
    '# a comment',
    '[ma-atlassian]',
    'planning_space = "PLAN"  # trailing comment',
    'jira_project_key = "KAN"',
    '',
    '[ma-knowledge]',
    'atlas_output = ""',
    'enabled = true',
    'depth = 3',
  ].join('\n'));
  assert.deepStrictEqual(parsed, {
    'ma-atlassian': { planning_space: 'PLAN', jira_project_key: 'KAN' },
    'ma-knowledge': { atlas_output: '', enabled: true, depth: 3 },
  });
});

test('an UNKNOWN module table is refused, naming the line and the valid codes', () => {
  assert.throws(() => a.parseAnswersToml('[not-a-module]\nx = "1"\n'),
    (err) => /:1:/.test(err.message) && /not-a-module/.test(err.message) && /ma-atlassian/.test(err.message));
});

test('a key outside any table is refused rather than silently dropped', () => {
  assert.throws(() => a.parseAnswersToml('planning_space = "x"\n'), /outside any \[module-code\] table/);
});

test('a value shape the installer does not understand is REFUSED, not guessed at', () => {
  for (const bad of ['[ma-ops]\nx = [1, 2]\n', '[ma-ops]\nx = { a = 1 }\n', '[ma-ops]\nx = 1.5\n']) {
    assert.throws(() => a.parseAnswersToml(bad), /is not a value this file may contain/, `accepted: ${bad.trim()}`);
  }
});

test('a nested or dotted table header is refused (it is not a flat module table)', () => {
  assert.throws(() => a.parseAnswersToml('[modules."ma-ops"]\nx = "1"\n'), /not a plain \[module-code\] table header/);
});

test('a DOTTED key is accepted — setup.py reports pending keys as dotted paths', () => {
  const parsed = a.parseAnswersToml('[ma-atlassian]\ntickets.site = "https://x"\n');
  assert.deepStrictEqual(parsed, { 'ma-atlassian': { 'tickets.site': 'https://x' } });
});

test('a malformed dotted key is still refused', () => {
  for (const bad of ['[ma-ops]\n.x = "1"\n', '[ma-ops]\nx. = "1"\n', '[ma-ops]\na..b = "1"\n']) {
    assert.throws(() => a.parseAnswersToml(bad), /is not a key = value pair/, `accepted: ${bad.trim()}`);
  }
});

test('the same key twice is an error, not last-one-wins', () => {
  assert.throws(() => a.parseAnswersToml('[ma-ops]\nx = "1"\nx = "2"\n'), /set twice/);
});

test('readAnswersFile reports a missing file by path', () => {
  assert.throws(() => a.readAnswersFile(path.join(os.tmpdir(), 'definitely-not-here-39-2.toml')), /--answers file not found/);
});

test('readAnswersFile reads a real file', () => {
  const f = tmpFile('[ma-ops]\nk = "v"\n');
  assert.deepStrictEqual(a.readAnswersFile(f), { 'ma-ops': { k: 'v' } });
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
