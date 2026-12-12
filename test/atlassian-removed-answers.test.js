'use strict';
/**
 * The four `ma-atlassian` answers FR300 deleted stay deleted (Story 40.4 AC4 and AC8; Decision P5-12.6).
 *
 * The module asked nine config questions and asks five. `jira_site`, `jira_mcp_server`, `confluence_site`
 * and `confluence_mcp_server` went: an Atlassian MCP server holds the site, its own identity and its
 * credentials alike, and no answer of the module may hold an endpoint.
 *
 * Two things are checked here, and they are here TOGETHER on purpose. The fence below scans `lib/`, `bin/`
 * and `test/` for the four key names and exempts files BY PATH, never by directory — a blanket "skip the
 * tests" would hide a real leak in a test. Keeping the refusal test in the same file keeps the exemption
 * list at two entries:
 *
 *   lib/v7-install/answers.js   names the four in MA_ATLASSIAN_REMOVED, which is what refuses them. The
 *                               fence additionally requires that they appear there and nowhere else in the
 *                               file, so the exemption cannot quietly widen to the rest of the module.
 *   this file                   has to say the words to ban them, and to prove the refusal names the key.
 *
 * The module half of the same fence is `tools/test_atlassian_reduction.py` in `ma-bmad-extensions` (its
 * `answers` check). The names span two repositories, so the fence does too.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const a = require('../lib/v7-install/answers.js');

const ROOT = path.resolve(__dirname, '..');
const SCAN = ['lib', 'bin', 'test'];
const REMOVED = ['jira_site', 'jira_mcp_server', 'confluence_site', 'confluence_mcp_server'];
const DECLARATION = path.join('lib', 'v7-install', 'answers.js');
const EXEMPT = new Map([
  [DECLARATION, 'declares MA_ATLASSIAN_REMOVED, which is what refuses the four'],
  [path.join('test', 'atlassian-removed-answers.test.js'), 'this file, which names them to ban them'],
]);
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage']);
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.ico', '.zip', '.tgz', '.woff', '.woff2', '.pdf']);

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(path.join(dir, entry.name));
    } else if (entry.isFile() && !BINARY.has(path.extname(entry.name).toLowerCase())) {
      yield path.join(dir, entry.name);
    }
  }
}

/** Every `file:line` under `lib/`, `bin/` and `test/` naming one of the four, exemptions aside. */
function leaks() {
  const re = new RegExp(`\\b(${REMOVED.join('|')})\\b`);
  const found = [];
  for (const top of SCAN) {
    const dir = path.join(ROOT, top);
    if (!fs.existsSync(dir)) continue;
    for (const file of walk(dir)) {
      const rel = path.relative(ROOT, file);
      if (EXEMPT.has(rel)) continue;
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, i) => {
        if (re.test(line)) found.push(`${rel.split(path.sep).join('/')}:${i + 1}`);
      });
    }
  }
  return found;
}

test('AC4 no live reference to a removed ma-atlassian answer in lib/, bin/ or test/', () => {
  assert.deepStrictEqual(leaks(), [],
    'these lines name an answer FR300 deleted; the only files that may are '
    + [...EXEMPT.keys()].join(' and '));
});

test('AC4 the fence would FIND a reintroduced key (it is not vacuously green)', () => {
  // The scan, run against a line the repository does not contain: the regex and the walk are what this
  // asserts, so a later refactor that quietly stops matching cannot leave the fence passing.
  const re = new RegExp(`\\b(${REMOVED.join('|')})\\b`);
  for (const key of REMOVED) {
    assert.ok(re.test(`const x = answers.${key};`), `${key} would not be found`);
    assert.ok(re.test(`# ask the user for ${key}`), `${key} would not be found in a comment`);
  }
  assert.ok(!re.test('const jira_sites = 1;'), 'a longer key must not be mistaken for a removed one');
  assert.ok(fs.existsSync(path.join(ROOT, DECLARATION)), 'the exempt declaration file must exist');
});

test('AC4 the exempt declaration names the four ONLY inside MA_ATLASSIAN_REMOVED', () => {
  const text = fs.readFileSync(path.join(ROOT, DECLARATION), 'utf8');
  const block = /const MA_ATLASSIAN_REMOVED = Object\.freeze\(\{[\s\S]*?\n\}\);/.exec(text);
  assert.ok(block, 'MA_ATLASSIAN_REMOVED is not declared as a frozen object literal');
  // Blank the declaration, do not delete it: removing the lines would shift every line number after it, and
  // an offender would then be reported at a line that holds something else.
  const outside = text.replace(block[0], block[0].replace(/[^\n]/g, ' '));
  const re = new RegExp(`\\b(${REMOVED.join('|')})\\b`);
  const offenders = outside.split(/\r?\n/)
    .map((line, i) => (re.test(line) ? `${DECLARATION}:${i + 1}` : null))
    .filter(Boolean);
  assert.deepStrictEqual(offenders, [], 'the exemption covers the declaration, not the rest of the file');
  assert.deepStrictEqual(Object.keys(a.MA_ATLASSIAN_REMOVED).sort(), [...REMOVED].sort());
});

test('AC3 a removed key is NOT in the required set', () => {
  for (const key of REMOVED) {
    assert.ok(!a.MA_ATLASSIAN_REQUIRED.includes(key), `${key} is back in MA_ATLASSIAN_REQUIRED`);
  }
});

// ─── AC8: an --answers file naming a removed key is refused, not ignored ─────

test('AC8 --answers naming a removed ma-atlassian key is REFUSED, and the refusal names the key', () => {
  for (const key of REMOVED) {
    assert.throws(
      () => a.parseAnswersToml(`[ma-atlassian]\n${key} = "x"\n`, 'answers.toml'),
      (err) => {
        assert.ok(err.message.includes(key), `the refusal must name ${key}: ${err.message}`);
        assert.ok(/no longer exists/.test(err.message), `the refusal must say the key is gone: ${err.message}`);
        assert.ok(/answers\.toml:2:/.test(err.message), `the refusal must name the line: ${err.message}`);
        return true;
      },
      `${key} was accepted`
    );
  }
});

test('AC8 the same key under ANOTHER module table is not this error', () => {
  // The refusal is about ma-atlassian's own question set; another module's key of the same name is its own
  // business, and a fence that refused it everywhere would be guessing.
  assert.deepStrictEqual(a.parseAnswersToml('[ma-ops]\njira_site = "x"\n'), { 'ma-ops': { jira_site: 'x' } });
});

test('AC8 the five questions the module DOES ask are accepted', () => {
  const text = ['[ma-atlassian]', 'jira_project_key = "KAN"', 'planning_space = "PLAN"',
    'planning_root_page = ""', 'tickets_space = ""', 'tickets_root_page = ""'].join('\n');
  assert.deepStrictEqual(a.parseAnswersToml(text), {
    'ma-atlassian': {
      jira_project_key: 'KAN', planning_space: 'PLAN', planning_root_page: '',
      tickets_space: '', tickets_root_page: '',
    },
  });
});
