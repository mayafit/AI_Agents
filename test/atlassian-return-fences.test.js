'use strict';
/**
 * The Atlassian reduction cannot come back through `ma-agents` (Story 40.5 AC4, AC5, AC6; Decision P5-12.1,
 * P5-12.9).
 *
 * Epic 40 took an HTTP client, a personal-access-token flow and ~1,200 lines of Confluence JavaScript out of
 * the product. A reduction has a characteristic failure: it passes every story's tests and then comes back
 * one convenience at a time — a `curl` in a troubleshooting note, a `JIRA_PERSONAL_TOKEN` in an example, a
 * `.cjs` restored because something needed a page tree. Three fences stand against that here:
 *
 *   scripts      no file names `confluence_publish.cjs`, `confluence_page_tree.cjs`,
 *                `confluence_collision_check.cjs`, `jira_dc_mock.py`, `confluence_dc_mock.py` or
 *                `test_confluence_engine.py` (AC4). They were deleted in `ma-bmad-extensions`; a reference
 *                from here is a reference to a file that is gone.
 *   endpoints    no `rest/api/`, no `<site>/rest/`, no curl aimed at a site and no HTTP method used as a
 *                call, in shipped skill content or installer code (AC5).
 *   credentials  no `JIRA_PERSONAL_TOKEN`, no `CONFLUENCE_PERSONAL_TOKEN`, no `Authorization: Bearer` and no
 *                basic-authentication clause, in the same (AC6).
 *
 * The fourth fence, the four config answers FR300 deleted (AC7), is `test/atlassian-removed-answers.test.js`;
 * the last test here holds it in the chain so the set cannot lose a member quietly. The module half of all
 * four is `tools/test_atlassian_reduction.py` in `ma-bmad-extensions`. The surface spans two repositories, so
 * every fence does (Story 40.5 D5).
 *
 * Two rules this file follows, both of them lessons this project paid for:
 *
 *   A comment is content.   Twice a fence here matched its own explanatory comment and passed a file it
 *                           should have failed (Stories 39.2 and 39.3). These are ABSENCE checks over raw
 *                           text, comments included: a comment telling a reader to `curl` a site is the
 *                           defect, not an exception to it. Each pattern is proved to fire on a comment by a
 *                           mutant below. A fence that has never been seen to fail is not a fence.
 *   Exemptions are named.   Every exemption below is one PATH with its reason (D3). A directory-level
 *                           exemption would hide the leak the fence exists to catch.
 *
 * AC4 says "anywhere in either repository", and in `ma-bmad-extensions` the scan is literally the whole
 * repository. Here it is not, for one reason: `_bmad-output/` is this project's planning history, and the
 * decisions and stories that REMOVED those six files have to name them in order to say what they removed
 * (P5-12.1 names five of them in one sentence). AC5 makes planning history an exemption for the same reason.
 * It is outside the scanned roots rather than exempted file by file, because the set grows with every story
 * and a stale list would be worse than a stated boundary.
 *
 * The corpus is `git ls-files`, not a directory walk — see `tracked()` for why that distinction is the whole
 * difference between a fence that holds on a runner and one that does not.
 *
 * The one piece of scope, as opposed to exemption: `lib/bmad-cache/` is a verbatim vendored copy of upstream
 * BMAD-METHOD and its modules, rebuilt by `npm run build:bmad-cache`. It is not ma-agents' own shipped skill
 * content and not its installer code — AC5 and AC6 govern ours — and ma-agents cannot edit it. The `scripts`
 * fence DOES read it, because the six names are ours and a reference to one there would still be a
 * reintroduction; so does the `answers` fence of the sibling file. Only the endpoint and credential patterns,
 * which are about code we author, stop at its edge.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const THIS = path.join('test', 'atlassian-return-fences.test.js');

/** Shipped skill content and installer code: the two things AC5 and AC6 name. */
const SCAN = ['lib', 'bin', 'scripts', 'skills', '.agents', 'index.js', 'README.md', 'QUICK_START.md'];
/** Read by the `scripts` fence only; see the header. */
const VENDORED = path.join('lib', 'bmad-cache');

const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.ico', '.zip', '.tgz', '.woff', '.woff2', '.pdf',
  '.mp4', '.svg']);

/** The six files Decision P5-12.1 deleted. */
const DELETED = [
  'confluence_publish.cjs',
  'confluence_page_tree.cjs',
  'confluence_collision_check.cjs',
  'jira_dc_mock.py',
  'confluence_dc_mock.py',
  'test_confluence_engine.py',
];

const LOCAL = String.raw`(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal)`;
const SITE = String.raw`[A-Za-z0-9_.<>{}$()%-]+`;

const ENDPOINTS = new Map([
  ['a REST endpoint', /rest\/api\//],
  ['a <site>/rest/ path', new RegExp(SITE + String.raw`\/rest\/`)],
  // `curl`, then its flags, then its TARGET. Modelled on the command's shape and not on "the word curl is on
  // the line", because prose that names a curl call is not a client, and because the Docker skills probe
  // `localhost` legitimately — a container probe is not an Atlassian endpoint.
  ['a curl aimed at a site',
    new RegExp(String.raw`\bcurl\s+(?:-{1,2}[A-Za-z][\w-]*\s+|\d+\s+)*["']?` +
      String.raw`(?:https?:\/\/(?!` + LOCAL + String.raw`)[A-Za-z0-9_.<>{}$%-]|[$<{][A-Za-z_])`)],
  ['an HTTP method used as a call',
    /\b(?:GET|POST|PUT|PATCH|DELETE)\s+(?:https?:\/\/|\/[A-Za-z<{])|-X\s+(?:GET|POST|PUT|PATCH|DELETE)\b/],
]);

const CREDENTIALS = new Map([
  ['a Jira credential variable', /JIRA_PERSONAL_TOKEN/],
  ['a Confluence credential variable', /CONFLUENCE_PERSONAL_TOKEN/],
  ['a bearer header', /Authorization:\s*Bearer/i],
  ['a basic-authentication clause', /Authorization:\s*Basic|\bbasic[\s-]auth|\bcurl\s+(?:-\w+\s+)*-u\b/i],
]);

/**
 * Exempt by PATH, with the reason. Never by directory.
 *
 * Redundant today: `test/` is not one of the scanned roots, so this file is already outside the corpus. It is
 * written down anyway, because the day someone adds `test/` to SCAN the fence would otherwise go red on its
 * own banned-token list and the quickest fix would be to widen the exemption to the whole folder. Stating it
 * here costs one line and removes that temptation.
 */
const EXEMPT = new Map([
  [THIS, 'this file, which names every banned token in order to ban it'],
]);

/**
 * The repository's TRACKED files: exactly what it ships and authors.
 *
 * Not a directory walk. `.agents/` is both a committed source tree and the folder the installer fills, and on
 * CI it also holds the upstream BMAD modules a build step installs — `bmad-tea`'s testing knowledge alone
 * carries dozens of `GET /api/...` lines. A walk makes the fence depend on what happens to be on disk, which
 * is how a fence passes locally and fails on a runner (or, worse, the other way). `git ls-files` is the same
 * set everywhere. There is no fallback: a fence that cannot determine its own corpus must fail, not pass.
 */
function tracked() {
  const out = require('child_process').spawnSync('git', ['-C', ROOT, 'ls-files', '-z'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.strictEqual(out.status, 0,
    `git ls-files failed (${out.status}): the fence cannot read its corpus\n${out.stderr || ''}`);
  return out.stdout.split('\0').filter(Boolean).map((p) => p.split('/').join(path.sep));
}

/** Every scanned file as [relative path, text]; `includeVendored` decides whether the cache is read. */
function corpus(includeVendored) {
  const prefixes = SCAN.map((top) => ({ top, dir: top + path.sep }));
  const out = [];
  for (const rel of tracked()) {
    if (!prefixes.some(({ top, dir }) => rel === top || rel.startsWith(dir))) continue;
    if (EXEMPT.has(rel)) continue;
    if (BINARY.has(path.extname(rel).toLowerCase())) continue;
    if (!includeVendored && (rel === VENDORED || rel.startsWith(VENDORED + path.sep))) continue;
    let text;
    try {
      text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    } catch {
      continue;
    }
    out.push([rel.split(path.sep).join('/'), text]);
  }
  return out;
}

/**
 * The one scanner every fence and every mutant runs. `tokens` is a Map of what -> pattern; the text is read
 * raw, comments included, because these are absence checks.
 */
function scan(files, tokens) {
  const found = [];
  for (const [rel, text] of files) {
    const lines = text.split(/\r?\n/);
    for (const [what, pattern] of tokens) {
      lines.forEach((line, i) => {
        if (pattern.test(line)) found.push(`${rel}:${i + 1} holds ${what}`);
      });
    }
  }
  return found;
}

const DELETED_TOKENS = new Map(DELETED.map((name) => [`a reference to ${name}`,
  new RegExp(name.replace(/\./g, '\\.'))]));

// ---------------------------------------------------------------- AC4: the deleted scripts stay deleted

test('AC4 no file of ma-agents names a deleted engine script or Data Center mock', () => {
  const found = scan(corpus(true), DELETED_TOKENS);
  assert.deepStrictEqual(found, [], `a deleted file is named again:\n  ${found.join('\n  ')}`);
});

test('AC4 mutant: each of the six names is found when it comes back, in code and in a comment', () => {
  for (const name of DELETED) {
    const code = scan([['lib/made-up.js', `require('./${name}');`]], DELETED_TOKENS);
    assert.strictEqual(code.length, 1, `${name} was not found in code`);
    const comment = scan([['skills/x/SKILL.md', `<!-- run ${name} first -->`]], DELETED_TOKENS);
    assert.strictEqual(comment.length, 1, `${name} was not found in a comment`);
  }
  assert.deepStrictEqual(scan([['lib/x.js', 'confluence_publish_v2.mjs']], DELETED_TOKENS), [],
    'a different file name must not be mistaken for a deleted one');
});

// ---------------------------------------------------------------- AC5: no endpoint comes back

test('AC5 no endpoint, no <site>/rest/, no site-aimed curl and no HTTP call in shipped or installer code', () => {
  const found = scan(corpus(false), ENDPOINTS);
  assert.deepStrictEqual(found, [], `an Atlassian endpoint is back:\n  ${found.join('\n  ')}`);
});

test('AC5 mutant: every endpoint form is found, in code and in a comment', () => {
  const red = [
    ['lib/v7-install/x.js', "const url = `${site}/rest/api/content`;"],
    ['lib/v7-install/x.js', '// GET https://wiki.example.test/rest/api/space'],
    ['skills/s/SKILL.md', 'Run `curl -sS https://wiki.example.test/page`.'],
    ['skills/s/SKILL.md', 'curl -sS "$CONFLUENCE_URL"'],
    ['bin/cli.js', '// POST https://wiki.example.test/page'],
    ['scripts/x.sh', 'curl -X POST -d @body "$SITE"'],
    ['skills/s/workflow.md', 'GET /rest/api/2/myself'],
  ];
  for (const [rel, line] of red) {
    assert.ok(scan([[rel, line]], ENDPOINTS).length > 0, `not caught: ${line}`);
  }
  const green = [
    'no file holds a REST endpoint, a credential variable, a bearer header or a curl call',
    'curl -I http://localhost | grep Server',
    'curl http://localhost',
    "  method: 'POST',",
    'The agent POSTs nothing; the MCP server owns the endpoint.',
  ];
  for (const line of green) {
    assert.deepStrictEqual(scan([['skills/s/SKILL.md', line]], ENDPOINTS), [], `false positive: ${line}`);
  }
});

// ---------------------------------------------------------------- AC6: no credential comes back

test('AC6 no credential variable, bearer header or basic-authentication clause in shipped or installer code', () => {
  const found = scan(corpus(false), CREDENTIALS);
  assert.deepStrictEqual(found, [], `an Atlassian credential is back:\n  ${found.join('\n  ')}`);
});

test('AC6 mutant: every credential form is found, in code and in a comment', () => {
  const red = [
    ['lib/v7-install/x.js', "process.env.JIRA_PERSONAL_TOKEN"],
    ['skills/s/SKILL.md', '# export CONFLUENCE_PERSONAL_TOKEN=...'],
    ['skills/s/SKILL.md', 'Authorization: Bearer <PAT>'],
    ['skills/s/SKILL.md', 'Authorization: Basic <base64>'],
    ['skills/s/SKILL.md', 'Fall back to basic auth when the token is absent.'],
    ['skills/s/SKILL.md', 'basic-auth is the fallback'],
    ['scripts/x.sh', 'curl -sS -u "$USER:$PAT" "$SITE"'],
  ];
  for (const [rel, line] of red) {
    assert.ok(scan([[rel, line]], CREDENTIALS).length > 0, `not caught: ${line}`);
  }
  const green = [
    'An Atlassian MCP server holds its own credentials; that is the reason for using one.',
    'No answer of the module holds a credential.',
  ];
  for (const line of green) {
    assert.deepStrictEqual(scan([['skills/s/SKILL.md', line]], CREDENTIALS), [], `false positive: ${line}`);
  }
});

// ---------------------------------------------------------------- the set stays complete

test('AC4-AC7 all four fences are in the npm test chain', () => {
  const chain = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts.test;
  for (const file of ['test/atlassian-return-fences.test.js', 'test/atlassian-removed-answers.test.js']) {
    assert.ok(chain.includes(file), `${file} is not in the npm test chain; the fence would not run`);
  }
});

test('AC4-AC7 the scanned scope still exists (a renamed root must not silently empty a fence)', () => {
  const files = corpus(false);
  for (const top of SCAN) {
    assert.ok(files.some(([rel]) => rel === top || rel.startsWith(top.split(path.sep).join('/') + '/')),
      `${top} is in SCAN but no tracked file of the repository is under it`);
  }
  assert.ok(files.length > 200, 'the scanned corpus collapsed; a fence over nothing is not a fence');
  assert.ok(corpus(true).length > corpus(false).length, 'the vendored cache is no longer read by the scripts fence');
});
