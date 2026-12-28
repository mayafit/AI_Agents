#!/usr/bin/env node
/**
 * Story 39.1 AC1 (FR302, FR297) — `ma-bmad-extensions` is bundled at exactly
 * `bmadRef.extensions`, with its files UNCHANGED.
 *
 * "Unchanged" is the part worth testing, and the way to test it is not to read
 * the builder's own copy back. This file compares the bundled tree against
 * `git archive <tag>` — git's own answer to "what is at this tag" — produced
 * independently of anything lib/bundle.js did. A builder that normalised line
 * endings, dropped a dotfile or quietly took the branch tip fails that
 * comparison; it would pass a self-consistency check.
 *
 * The fixtures are local git repositories, so this runs with no network.
 *
 * Two traps are covered explicitly because both have bitten this repository
 * before: a checkout must not bring `.git/` into the bundle, and the extension
 * tree is taken WHOLE rather than `skills/` only — the modules, their bmod.toml
 * records and the tools the gates run all live outside `skills/`.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const bundle = require('../lib/bundle');

let passed = 0;
let failed = 0;
let skipped = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, reason) { console.log(`  - SKIP ${name}: ${reason}`); skipped++; }

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `ext-tag-${tag}-`));
  cleanup.push(d);
  return d;
}

function git(args, cwd) {
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${(r.stderr || '').trim()}`);
  return (r.stdout || '').trim();
}

function writeFiles(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** `<sha256>  <path>` for every file, sorted — comparable across two trees. */
function treeListing(root) {
  return bundle.listFiles(root)
    .map((rel) => `${sha(fs.readFileSync(path.join(root, ...rel.split('/'))))}  ${rel}`)
    .join('\n');
}

const TREE = {
  'README.md': '# ma-bmad-extensions\n',
  '.gitattributes': '*.py text eol=lf\n',
  'bmod-ma-atlassian/bmod.toml': '[bmod]\ncode = "ma-atlassian"\nversion = "4.0.0-beta.1"\n',
  'bmod-ma-standards/bmod.toml': '[bmod]\ncode = "ma-standards"\nversion = "4.0.0-beta.1"\n',
  'skills/ma-jira/SKILL.md': '---\nname: ma-jira\n---\n',
  'tools/validate_customize.py': '#!/usr/bin/env python3\nprint("tool")\n',
  // A CRLF file: a builder that "helpfully" normalises line endings changes
  // these bytes, and the git archive comparison is what notices.
  'docs/windows-notes.md': '# notes\r\nline two\r\n',
};

function makeRepo() {
  const dir = tmpDir('repo');
  git(['init', '-q', '-b', 'main'], dir);
  git(['config', 'user.email', 'fixture@example.invalid'], dir);
  git(['config', 'user.name', 'fixture'], dir);
  writeFiles(dir, TREE);
  git(['add', '-A'], dir);
  git(['commit', '-q', '-m', 'fixture tree'], dir);
  git(['tag', 'v4.0.0-beta.1'], dir);
  // A later commit on the branch tip: a builder that fetched the BRANCH rather
  // than the TAG would pick this up, and the comparison below would catch it.
  writeFiles(dir, { 'README.md': '# ma-bmad-extensions (after the tag)\n' });
  git(['add', '-A'], dir);
  git(['commit', '-q', '-m', 'after the tag'], dir);
  return dir;
}

/** `git archive <tag>` expanded to a directory — git's own answer. */
function gitArchive(repo, tag) {
  const dest = path.join(tmpDir('archive'), 'tree');
  fs.mkdirSync(dest, { recursive: true });
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', '-o', path.join(dest, 'archive.tar'), tag], {
    cwd: repo, encoding: 'utf8', windowsHide: true,
  });
  if (r.status !== 0) throw new Error(`git archive: ${(r.stderr || '').trim()}`);
  // The archive name stays RELATIVE and tar runs inside `dest`: GNU tar reads
  // `C:\...` as a remote host and fails with "Cannot connect to C".
  const x = spawnSync('tar', ['-xf', 'archive.tar'], { cwd: dest, encoding: 'utf8', windowsHide: true });
  if (x.status !== 0) throw new Error(`tar -xf: ${(x.stderr || '').trim()}`);
  fs.rmSync(path.join(dest, 'archive.tar'));
  return dest;
}

function hasGit() {
  const r = spawnSync('git', ['--version'], { encoding: 'utf8', windowsHide: true });
  return !r.error && r.status === 0;
}

console.log('\nStory 39.1 AC1: ma-bmad-extensions is bundled at the tag, unchanged (FR302, FR297)\n');

if (!hasGit()) {
  skip('all cases', 'git is not available');
} else {
  const repo = makeRepo();
  const fetched = tmpDir('fetched');
  const resolvedCommit = bundle.fetchTag(repo, 'v4.0.0-beta.1', fetched, { sparse: false });

  const bundled = tmpDir('bundled');
  bundle.copyTree(fetched, bundled, { skip: bundle.isGitMetadata });

  test('the bundled tree is byte-identical to `git archive` of the tag', () => {
    const archive = gitArchive(repo, 'v4.0.0-beta.1');
    assert.strictEqual(treeListing(bundled), treeListing(archive),
      'the bundled tree differs from git archive of the same tag');
  });

  test('the TAG is taken, not the branch tip', () => {
    const readme = fs.readFileSync(path.join(bundled, 'README.md'), 'utf8');
    assert.strictEqual(readme, TREE['README.md'], 'the bundle carries the post-tag commit');
    assert.strictEqual(resolvedCommit, git(['rev-parse', 'v4.0.0-beta.1^{commit}'], repo));
  });

  test('CRLF bytes survive: nothing is normalised on the way in', () => {
    const raw = fs.readFileSync(path.join(bundled, 'docs', 'windows-notes.md'));
    assert.ok(raw.includes('\r\n'), 'CRLF line endings were rewritten');
    assert.strictEqual(sha(raw), sha(Buffer.from(TREE['docs/windows-notes.md'], 'utf8')));
  });

  test('the WHOLE tree is bundled, not skills/ alone', () => {
    for (const rel of ['bmod-ma-atlassian/bmod.toml', 'tools/validate_customize.py', 'README.md', '.gitattributes']) {
      assert.ok(fs.existsSync(path.join(bundled, ...rel.split('/'))), `missing ${rel} — only skills/ was copied?`);
    }
  });

  test('.git/ never reaches the bundle', () => {
    assert.ok(!fs.existsSync(path.join(bundled, '.git')), 'the checkout\'s .git was copied into the bundle');
    assert.ok(bundle.listFiles(bundled).every((p) => !p.startsWith('.git/')), 'git metadata is in the bundle');
  });

  test('a dotfile that is NOT git metadata is kept (the exclusion is not a dot-prefix rule)', () => {
    assert.ok(fs.existsSync(path.join(bundled, '.gitattributes')), '.gitattributes was dropped');
    assert.strictEqual(bundle.isGitMetadata('.gitattributes'), false);
    assert.strictEqual(bundle.isGitMetadata('.git'), true);
    assert.strictEqual(bundle.isGitMetadata('.git/config'), true);
  });

  test('an empty bmadRef.extensions is a build error naming the field', () => {
    const problems = bundle.validateBmadRef({
      core: '1'.repeat(40), skillsCli: '1.2.3', tea: '', cis: '', extensions: '',
    });
    assert.strictEqual(problems.length, 1, `expected one problem, got ${JSON.stringify(problems)}`);
    assert.ok(/bmadRef\.extensions/.test(problems[0]), 'the field is not named');
    assert.ok(/empty/.test(problems[0]), 'the problem is not described as emptiness');
  });

  test('package.json records the tag this story bundles', () => {
    const ref = require('../package.json').bmadRef;
    // A deliberate tripwire, not a derived value: moving the bundled extension
    // tree is a release decision, so the literal is edited by the story that
    // moves it and by nothing else. Story 39.1 wrote `v4.0.0-beta.1`; Story
    // 39.9 moved it to the tag carrying Epics 38-40 and the v7.2.1 re-pin;
    // Story 39.11 moved it to `v4.0.0-beta.3`, which carries NO module change
    // at all - the shared version line (NFR86) moved because `4.0.0-beta.2`
    // was deprecated as uninstallable, and the tag follows the line.
    // `v4.0.0-beta.5` was another such tag: Stories 39.14-39.17 are all in
    // ma-agents, and the extensions moved only because the line does. So is
    // `v4.0.0-beta.6`, which exists because beta.5 shipped without its bundle
    // and was deprecated - exactly the beta.2 -> beta.3 situation. And so is
    // `v4.0.0-beta.7`: Story 39.18 is entirely in ma-agents (module discovery
    // and the wizard's menu), and the extensions tag moves only because the
    // shared line does. `v4.0.0-beta.8` is the same again: Story 39.19 lives
    // in the installer, and `ma-atlassian`'s two `(required)` prompts — the
    // case that raised it — are unchanged in the records. `v4.0.0-beta.9` too:
    // Story 39.13 is release engineering — the publish path, the LF pin and
    // the build checks — and touches no module.
    // `v4.0.0-beta.10` likewise: Stories 39.20 and 39.21 are both installer
    // defects — an executable bit and where the skills folder is — and
    // neither touches a module.
    // `v4.0.0-beta.11` too: Story 41.1's re-pin is upstream's tree and our
    // test model, not a module change.
    // `v4.0.0` is the formal release (Story 39.5), and unlike every move
    // above it is NOT a bare follow of the shared line. The tag is cut one
    // commit past `v4.0.0-beta.11`, at `8da22fe`, because beta.11's module
    // records declare bmad `7.2.1` while `bmadRef.core` is pinned to the
    // `v7.3.0` tag; `8da22fe` moves the records to `7.3.0` and carries the
    // Amelia migration. Tagging at beta.11 would have shipped the two halves
    // out of step. The records also move to `4.0.0` there (NFR86).
    // `v4.0.1` is a bare follow of the shared line again, the first since the
    // release: Stories 41.3 and 41.4 are both in the installer — what the
    // instruction block says, and removing the 3.x block on upgrade — and the
    // diff in the extensions repository is four version lines and nothing
    // else. Same shape as beta.2 -> beta.3.
    assert.strictEqual(ref.extensions, 'v4.0.1');
    assert.deepStrictEqual(bundle.validateBmadRef(ref), []);
  });
}

for (const c of cleanup) { try { bundle.removeTree(c); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped\n`);
process.exit(failed ? 1 : 0);
