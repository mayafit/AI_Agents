'use strict';
/**
 * Story 39.2 AC1, AC2 and AC11 — the wizard and `--yes` on one code path, the
 * `ma-atlassian` refusal, and idempotence (FR298).
 *
 * The claim AC1 makes is not "both paths work" but "both paths produce the
 * same thing". A test that drove each path and checked each result against an
 * expectation would pass while the two drifted, as long as both expectations
 * were updated together — which is exactly how this class of bug survives. So
 * the comparison here is between the two RESULTS: a scripted interactive run
 * and a `--yes` run with equal answers, compared tree for tree, with the
 * install record's timestamp the only excluded field.
 *
 * The bundle, the Skills CLI and the runtime are fixtures. The Skills CLI's
 * `add` is a recording spawn: this file is about the sequence's decisions, and
 * a real CLI would make it a test of the CLI instead.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const flags = require('../lib/v7-install/flags');
const wizard = require('../lib/v7-install/wizard');
const sequence = require('../lib/v7-install/sequence');
const { discoverModules } = require('../lib/v7-install/modules');
const answersModule = require('../lib/v7-install/answers');
const { writeManifest: writeWheelhouseManifest } = require('./helpers/wheelhouse-manifest');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

async function atest(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-flow-${tag}-`));
  cleanup.push(d);
  return d;
}

function writeFile(abs, body) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body);
}

function record(dir, code, version, members, questions = []) {
  const q = questions.map((x) => (
    `\n[[bmod.config_questions]]\nkey = "${x.key}"\nprompt = "${x.prompt || x.key}"\ndefault = "${x.default || ''}"\nscope = "${x.scope || 'team'}"\n`
  )).join('');
  writeFile(path.join(dir, `bmod-${code}`, 'bmod.toml'),
    `[bmod]\ncode = "${code}"\nversion = "${version}"\nskills = [\n${members.map((m) => `  "${m}",`).join('\n')}\n]\n${q}`);
}

/** A bundle complete enough for the whole sequence, with a correct manifest. */
// `python` lets a test build a bundle that declares a DIFFERENT supported set,
// which is how the anti-drift property gets exercised through the whole flow
// rather than only at installRuntime (Story 39.14). It must be applied before
// the file walk below, because the bundle manifest hashes this file.
function makeBundle(platform, python = undefined) {
  const b = tmpDir('bundle');
  const core = path.join(b, 'bmad-method', 'skills');
  const ext = path.join(b, 'ma-bmad-extensions', 'skills');
  record(core, 'core-tools', '6.13.0', ['bmad', 'bmad-build']);
  record(core, 'method', '6.13.0', ['bmad-agent-po']);
  record(ext, 'ma-ops', '4.0.0-beta.1', ['ma-agent-sre'], [{ key: 'team', default: 'platform' }]);
  // The five questions of FR300 (Decision P5-12.6), as bmod-ma-atlassian declares them since Story 40.4.
  record(ext, 'ma-atlassian', '4.0.0-beta.1', ['ma-atlassian-bind'], [
    { key: 'jira_project_key', default: '' }, { key: 'planning_space', default: '' },
    { key: 'planning_root_page', default: '' }, { key: 'tickets_space', default: '' },
    { key: 'tickets_root_page', default: '' },
  ]);

  const cli = path.join(b, 'skills-cli');
  writeFile(path.join(cli, 'package.json'), JSON.stringify({ name: 'skills', version: '1.7.6', bin: { skills: './bin/cli.mjs' } }, null, 2));
  writeFile(path.join(cli, 'bin', 'cli.mjs'), "console.log('skills');\n");
  writeFile(path.join(cli, 'node_modules', 'dep', 'package.json'), '{"name":"dep"}\n');

  // A runtime with a uv that is never actually run: `run` is injected.
  const rt = path.join(b, 'runtime', platform);
  writeFile(path.join(rt, 'bin', process.platform === 'win32' ? 'uv.exe' : 'uv'), 'fake uv\n');
  writeFile(path.join(rt, 'wheelhouse', platform, 'README'), 'wheels\n');
  writeWheelhouseManifest(rt, python || {});
  writeFile(path.join(rt, 'python', 'marker'), 'python\n');

  // The manifest, as a bijection with the tree — what verifyBundle requires.
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) { walk(abs); continue; }
      const rel = path.relative(b, abs).split(path.sep).join('/');
      if (rel === 'manifest.json') continue;
      const body = fs.readFileSync(abs);
      files.push({ path: rel, size: body.length, sha256: crypto.createHash('sha256').update(body).digest('hex') });
    }
  };
  walk(b);
  writeFile(path.join(b, 'manifest.json'), `${JSON.stringify({
    schema: 1,
    bmadRef: { core: 'c0ffee', skillsCli: '1.7.6', tea: 'v4.0.1', cis: '', extensions: 'v4.0.0-beta.1' },
    modules: ['bmad-method', 'ma-bmad-extensions'],
    omitted: [{ name: 'cis', reason: 'bmadRef.cis is empty' }],
    items: [{ name: 'bundle', path: '', repository: 'fixture', requestedRef: 'fixture', fileCount: files.length, size: 0, treeSha256: 'a'.repeat(64), files }],
  }, null, 2)}\n`);
  return b;
}

/**
 * A stand-in Skills CLI that records its calls AND writes the skill folders.
 *
 * Writing them matters: `setup.py` lives inside the installed `bmad` skill, so
 * a spawn that only returned 0 would leave the sequence unable to find it and
 * the headless setup step would be silently skipped in every case below.
 */
function recordingSpawn(calls, projectRoot) {
  return (file, args, opts) => {
    calls.push({ file, args, opts });
    if (projectRoot) {
      const skills = args.filter((a, i) => args[i - 1] === '--skill');
      for (const s of skills) {
        writeFile(path.join(projectRoot, '.claude', 'skills', s, 'SKILL.md'), `---\nname: ${s}\n---\n`);
        if (s === 'bmad') writeFile(path.join(projectRoot, '.claude', 'skills', s, 'scripts', 'setup.py'), '# fake\n');
      }
    }
    return { status: 0, stdout: '', stderr: '', error: null };
  };
}

/**
 * A uv runner that answers the two calls the sequence makes: the config
 * question listing and the post-install Python check.
 */
function fakeUv(listing = '[]') {
  return (argv) => {
    if (argv.includes('--list-config-questions')) return { status: 0, stdout: listing, stderr: '' };
    if (argv.includes('--module-answers')) return { status: 0, stdout: '{}', stderr: '' };
    if (argv[0] === 'python') return { status: 0, stdout: '3.11.18\n', stderr: '' };
    return { status: 0, stdout: '', stderr: '' };
  };
}

/** Every file under `root`, as path -> sha256, with the volatile parts excluded. */
function treeOf(root, { exclude = [] } = {}) {
  const out = {};
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const abs = path.join(dir, e.name);
      const rel = path.relative(root, abs).split(path.sep).join('/');
      if (exclude.includes(rel)) continue;
      if (e.isDirectory()) { walk(abs); continue; }
      out[rel] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
    }
  };
  walk(root);
  return out;
}

const PLATFORM = sequence.hostPlatform();
const BUNDLE = makeBundle(PLATFORM);

function install(projectRoot, answers, opts = {}) {
  return sequence.runInstall({
    answers: { ...answers, bundleDir: BUNDLE },
    packageRoot: path.resolve(__dirname, '..'),
    version: '4.0.0-beta.1',
    platform: PLATFORM,
    projectRoot,
    home: opts.home || projectRoot,
    now: new Date('2026-12-05T00:00:00.000Z'),
    run: opts.run || fakeUv(opts.listing),
    // Story 39.11: the Python preflight goes through the QUERY runner, not the
    // script runner, so it needs its own fixture. Defaults to "3.11 is here".
    runQuery: opts.runQuery || (() => ({ status: 0, stdout: '/usr/bin/python3.11', stderr: '' })),
    spawn: recordingSpawn(opts.calls || [], projectRoot),
    yes: opts.yes === undefined ? true : opts.yes,
    log: () => {}, warn: () => {},
  });
}

console.log('\nStory 39.2 AC1/AC2/AC11: one code path, the --yes refusal and idempotence\n');

// ─── the flag parser ─────────────────────────────────────────────────────────

test('the documented flag set parses into the canonical answers', () => {
  const answersFile = path.join(tmpDir('ans'), 'a.toml');
  fs.writeFileSync(answersFile, '[ma-ops]\nteam = "platform"\n');
  const { answers, yes, bundleDir } = flags.parseInstallFlags([
    '--yes', '--scope', 'global', '--tools', 'claude-code,cursor',
    '--modules', 'ma-ops', '--answers', answersFile,
    '--source', '/a/b', '--source', 'https://git/x', '--bundle', '/tmp/bundle', '--no-inject',
  ]);
  assert.strictEqual(yes, true);
  assert.strictEqual(answers.scope, 'global');
  assert.deepStrictEqual(answers.tools, ['claude-code', 'cursor']);
  assert.deepStrictEqual(answers.modules, ['core-tools', 'method', 'ma-ops']);
  assert.deepStrictEqual(answers.moduleAnswers, { 'ma-ops': { team: 'platform' } });
  assert.deepStrictEqual(answers.sources, ['/a/b', 'https://git/x']);
  assert.strictEqual(answers.inject, false);
  assert.ok(bundleDir.endsWith('bundle'));
});

test('an unknown flag is refused by name, with the valid set', () => {
  assert.throws(() => flags.parseInstallFlags(['--nope']), /unknown flag --nope/);
  assert.throws(() => flags.parseInstallFlags(['install']), /unexpected argument/);
  assert.throws(() => flags.parseInstallFlags(['--scope']), /--scope needs a value/);
  assert.throws(() => flags.parseInstallFlags(['--scope', '--yes']), /--scope needs a value/);
});

test('a GLOBAL install states ABSOLUTE paths in the block, not a string of ..', () => {
  const root = process.platform === 'win32' ? 'C:\\p\\project' : '/p/project';
  const inside = path.join(root, '.ma-agents', 'uv.toml');
  const outside = path.join(process.platform === 'win32' ? 'C:\\Users\\x' : '/home/x', '.ma-agents', 'uv.toml');
  assert.strictEqual(sequence.forTheBlock(root, inside), '.ma-agents/uv.toml');
  assert.strictEqual(sequence.forTheBlock(root, outside), outside,
    'a path outside the project must stay absolute: `..` segments break when the project moves');
});

test('-y is --yes and nothing else is abbreviated', () => {
  assert.strictEqual(flags.parseInstallFlags(['-y']).yes, true);
  assert.throws(() => flags.parseInstallFlags(['-s', 'global']), /unknown flag -s/);
});

// ─── AC1: the two producers agree ────────────────────────────────────────────

(async () => {
  await atest('AC1 a scripted wizard run and a --yes run produce the SAME project tree', async () => {
    const scripted = {
      scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
      'ma-ops.team': 'platform', source: '', inject: true,
    };
    const { modules } = discoverModules(BUNDLE);
    const { answers: fromWizard } = await wizard.runWizard({
      modules,
      manifest: JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8')),
      ask: async (q) => {
        if (q.name === 'source') return '';
        if (!(q.name in scripted)) throw new Error(`the wizard asked an unscripted question: ${q.name}`);
        return scripted[q.name];
      },
    });

    const { answers: fromFlags } = flags.parseInstallFlags([
      '--yes', '--scope', 'project', '--tools', 'claude-code', '--modules', 'ma-ops',
    ]);
    fromFlags.moduleAnswers = { 'ma-ops': { team: 'platform' } };

    assert.deepStrictEqual(fromWizard, { ...fromFlags, bundleDir: fromWizard.bundleDir },
      'the two producers must return the identical answer object');

    const a = tmpDir('wiz');
    const b = tmpDir('yes');
    install(a, fromWizard);
    install(b, fromFlags);
    // Two files legitimately differ: install.json records a timestamp, and
    // uv.toml records the ABSOLUTE runtime directory, which is per project by
    // definition. Both are compared below on their own terms rather than
    // waved through.
    const exclude = ['.ma-agents/install.json', '.ma-agents/uv.toml'];
    assert.deepStrictEqual(treeOf(a, { exclude }), treeOf(b, { exclude }),
      'the two installs must produce byte-identical trees');

    const uvOf = (root) => fs.readFileSync(path.join(root, '.ma-agents', 'uv.toml'), 'utf8')
      .split(root.split(path.sep).join('\\\\')).join('<root>')
      .split(root).join('<root>');
    assert.strictEqual(uvOf(a), uvOf(b),
      'uv.toml must differ ONLY in the project root it points at');

    const ra = JSON.parse(fs.readFileSync(path.join(a, '.ma-agents', 'install.json'), 'utf8'));
    const rb = JSON.parse(fs.readFileSync(path.join(b, '.ma-agents', 'install.json'), 'utf8'));
    delete ra.installer.installedAt; delete rb.installer.installedAt;
    delete ra.paths; delete rb.paths; // absolute, and the two live in different directories
    assert.deepStrictEqual(ra, rb, 'and identical install records but for the timestamp and the paths');
  });

  // ─── Story 39.17: the wizard must ASK, not inherit the defaults ──────
  //
  // The AC1 test above calls runWizard with NO preset, so scope and modules
  // are asked there and the comparison passes. `bin/cli.js:4915` does not do
  // that — it passes `parseInstallFlags(rest).answers`, which has been through
  // normalizeAnswers and therefore always carries scope='project' and the five
  // DEFAULT_MODULES. The wizard then skips both questions. These tests drive
  // the wizard the way the CLI drives it, which is the only way to see it.

  await atest('39.17 the wizard asks for the scope and the modules when no flag gave them', async () => {
    const { modules } = discoverModules(BUNDLE);
    const { supplied: preset } = flags.parseInstallFlags([]); // exactly what bin/cli.js hands it
    const asked = [];
    await wizard.runWizard({
      preset,
      modules,
      manifest: JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8')),
      ask: async (q) => {
        asked.push(q.name);
        if (q.name === 'scope') return 'global';
        if (q.name === 'tools') return ['claude-code'];
        if (q.name === 'modules') return ['ma-ops'];
        if (q.name === 'source') return '';
        if (q.name === 'inject') return true;
        return '';
      },
    });
    assert.ok(asked.includes('scope'),
      `the wizard must ask for the install scope; it asked ${JSON.stringify(asked)}`);
    assert.ok(asked.includes('modules'),
      `the wizard must ask which modules to install; it asked ${JSON.stringify(asked)}`);
  });

  await atest('39.17 a flag the user DID pass is honoured and not asked again', async () => {
    const { modules } = discoverModules(BUNDLE);
    const { supplied: preset } = flags.parseInstallFlags(['--scope', 'global', '--modules', 'ma-ops']);
    const asked = [];
    const { answers } = await wizard.runWizard({
      preset,
      modules,
      manifest: JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8')),
      ask: async (q) => {
        asked.push(q.name);
        if (q.name === 'tools') return ['claude-code'];
        if (q.name === 'source') return '';
        if (q.name === 'inject') return true;
        return '';
      },
    });
    assert.ok(!asked.includes('scope'), 'a scope given by flag must not be asked again');
    assert.ok(!asked.includes('modules'), 'modules given by flag must not be asked again');
    assert.strictEqual(answers.scope, 'global', 'and the flag value must survive');
    assert.deepStrictEqual(answers.modules, ['core-tools', 'method', 'ma-ops']);
  });

  await atest('39.17 the wizard answers win over the defaults the parser filled in', async () => {
    // The sharp edge: with no flags the preset carries scope='project' and the
    // five DEFAULT_MODULES. If the wizard reads the preset rather than the
    // answer, a user who picks 'global' and one module still gets 'project'
    // and five. Equality against the DEFAULTS is the failure, so assert
    // against the chosen values.
    const { modules } = discoverModules(BUNDLE);
    const { supplied: preset } = flags.parseInstallFlags([]);
    const { answers } = await wizard.runWizard({
      preset,
      modules,
      manifest: JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8')),
      ask: async (q) => {
        if (q.name === 'scope') return 'global';
        if (q.name === 'tools') return ['claude-code'];
        if (q.name === 'modules') return ['ma-ops'];
        if (q.name === 'source') return '';
        if (q.name === 'inject') return true;
        return '';
      },
    });
    assert.strictEqual(answers.scope, 'global', 'the chosen scope, not the default');
    assert.deepStrictEqual(answers.modules, ['core-tools', 'method', 'ma-ops'],
      'the chosen modules, not DEFAULT_MODULES');
  });

  test('39.17 `supplied` carries only what argv said; `answers` carries the defaults', () => {
    const bare = flags.parseInstallFlags([]);
    assert.ok(!('scope' in bare.supplied), '`supplied` must not invent a scope');
    assert.ok(!('modules' in bare.supplied), '`supplied` must not invent a module set');
    assert.ok(!('tools' in bare.supplied), '`supplied` must not invent a tool set');
    assert.strictEqual(bare.answers.scope, 'project', '`answers` still defaults, for --yes and runInstall');
    assert.ok(bare.answers.modules.length > 0, '`answers` still defaults the module set');

    const given = flags.parseInstallFlags(['--scope', 'global', '--modules', 'ma-ops']);
    assert.strictEqual(given.supplied.scope, 'global', 'a supplied scope is carried');
    assert.deepStrictEqual(given.supplied.modules, ['ma-ops'],
      'a supplied module set is carried RAW - without ALWAYS folded in, so the wizard can tell it was given');
  });

  test('39.17 the CLI hands the wizard `supplied`, never `answers`', () => {
    // A fence, in the style of test/atlassian-removed-answers.test.js. The two
    // tests above drive runWizard directly, so they cannot see a regression in
    // the one line of bin/cli.js that chooses which object to pass - and that
    // single line is the whole of the beta.4 defect.
    const cli = fs.readFileSync(path.join(__dirname, '..', 'bin', 'cli.js'), 'utf8');
    const call = /await v7Wizard\(\s*([A-Za-z_$][\w$]*)/.exec(cli);
    assert.ok(call, 'could not find the v7Wizard call in bin/cli.js');
    assert.strictEqual(call[1], 'supplied',
      `bin/cli.js passes "${call[1]}" to v7Wizard; it must pass "supplied", or the wizard `
      + 'treats every defaulted field as already answered and asks nothing');
  });

  await atest('a tool with no Skills CLI target is reported and skipped, not fatal', async () => {
    const root = tmpDir('skip');
    const r = install(root, {
      scope: 'project', tools: ['claude-code', 'not-an-editor'], modules: ['ma-ops'],
      moduleAnswers: {}, sources: [], inject: true,
    });
    assert.ok(r.record.skippedTools.some((s) => s.tool === 'not-an-editor'), JSON.stringify(r.record.skippedTools));
    assert.ok(r.warnings.some((w) => /not-an-editor/.test(w)), 'the skip must be reported');
    assert.ok(r.record.installedSkills.length > 0, 'the usable tool must still have been installed');
  });

  // ─── Story 40.4 AC8: the wizard and --answers ask the same five ──────

  await atest('AC8 the wizard asks ma-atlassian EXACTLY the five questions its record declares', async () => {
    const { modules } = discoverModules(BUNDLE);
    const declared = modules.get('ma-atlassian').questions.map((q) => q.key);
    assert.deepStrictEqual(declared,
      ['jira_project_key', 'planning_space', 'planning_root_page', 'tickets_space', 'tickets_root_page'],
      'the bundled record must declare the five questions of FR300');

    const asked = [];
    const { answers } = await wizard.runWizard({
      modules,
      manifest: JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8')),
      ask: async (q) => {
        if (q.name === 'source') return '';
        if (q.name.startsWith('ma-atlassian.')) {
          const key = q.name.slice('ma-atlassian.'.length);
          asked.push(key);
          return key === 'jira_project_key' ? 'KAN' : key === 'planning_space' ? 'PLAN' : '';
        }
        if (q.name === 'scope') return 'project';
        if (q.name === 'tools') return ['claude-code'];
        if (q.name === 'modules') return ['ma-atlassian'];
        if (q.name === 'inject') return true;
        throw new Error(`the wizard asked an unscripted question: ${q.name}`);
      },
    });
    assert.deepStrictEqual(asked, declared,
      "the wizard must ask the record's questions, all of them and nothing else");
    // The three left blank fall through to their declared default at setup time, so they are not recorded
    // as answers; the two that were answered are. An --answers file giving the same two is the same input.
    assert.deepStrictEqual(answers.moduleAnswers['ma-atlassian'], { jira_project_key: 'KAN', planning_space: 'PLAN' });
    assert.deepStrictEqual(answers.moduleAnswers['ma-atlassian'],
      answersModule.parseAnswersToml('[ma-atlassian]\njira_project_key = "KAN"\nplanning_space = "PLAN"\n')['ma-atlassian'],
      'the wizard and --answers must produce the identical moduleAnswers');
  });

  // ─── AC2: the --yes refusal ────────────────────────────────────────────────

  await atest('AC2 --yes with an incomplete ma-atlassian stops BEFORE writing anything', async () => {
    const root = tmpDir('refuse');
    const before = treeOf(root);
    assert.throws(
      () => install(root, {
        scope: 'project', tools: ['claude-code'], modules: ['ma-atlassian'],
        moduleAnswers: { 'ma-atlassian': { jira_project_key: 'KAN' } }, sources: [], inject: true,
      }, { yes: true }),
      (err) => {
        assert.ok(err.message.includes('planning_space'), `the refusal must name planning_space: ${err.message}`);
        assert.ok(!err.message.includes('jira_project_key'), 'and must not name the one that WAS given');
        return true;
      }
    );
    assert.deepStrictEqual(treeOf(root), before, 'the project tree must be untouched');
    assert.ok(!fs.existsSync(path.join(root, '.ma-agents')), 'not even .ma-agents/');
  });

  await atest('the same incomplete answers are NOT an error interactively', async () => {
    const root = tmpDir('interactive');
    const r = install(root, {
      scope: 'project', tools: ['claude-code'], modules: ['ma-atlassian'],
      moduleAnswers: { 'ma-atlassian': { jira_project_key: 'KAN' } }, sources: [], inject: true,
    }, { yes: false });
    assert.ok(r.record, 'the wizard can still ask, so the install proceeds');
  });

  // ─── AC11: idempotence ─────────────────────────────────────────────────────

  await atest('AC11 a second install with the same answers changes no file — bytes AND mtimes', async () => {
    const root = tmpDir('idem');
    const answers = {
      scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
      moduleAnswers: { 'ma-ops': { team: 'platform' } }, sources: [], inject: true,
    };
    install(root, answers);
    const first = treeOf(root);
    const stamps = {};
    for (const rel of Object.keys(first)) stamps[rel] = fs.statSync(path.join(root, rel)).mtimeMs;

    const second = install(root, answers, { calls: [] });
    assert.strictEqual(second.changed, false, 'the second run must report that nothing changed');
    assert.deepStrictEqual(treeOf(root), first, 'no file may differ in content');
    for (const rel of Object.keys(first)) {
      assert.strictEqual(fs.statSync(path.join(root, rel)).mtimeMs, stamps[rel], `${rel} was rewritten`);
    }
  });

  await atest('a CHANGED module selection is not mistaken for a no-op', async () => {
    const root = tmpDir('changed');
    const base = {
      scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
      moduleAnswers: {}, sources: [], inject: true,
    };
    install(root, base);
    const r = install(root, { ...base, modules: ['ma-ops', 'ma-atlassian'] }, { yes: false });
    assert.strictEqual(r.changed, true);
    assert.ok(r.record.modules.some((m) => m.code === 'ma-atlassian'));
  });

  await atest('the post-install check WARNS and does not fail the install', async () => {
    const root = tmpDir('broken-rt');
    const r = install(root, {
      scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
      moduleAnswers: {}, sources: [], inject: true,
    }, {
      // The preflight has its own runner (runQuery) and passes by default, so
      // this fixture governs only the POST-INSTALL check - which may warn but
      // must never fail an install that has already written a correct project
      // (D5). That separation is the point of this test.
      run: (argv) => {
        if (argv[0] === 'python') return { status: 1, stdout: '', stderr: 'No interpreter found' };
        if (argv.includes('--list-config-questions')) return { status: 0, stdout: '[]', stderr: '' };
        return { status: 0, stdout: '', stderr: '' };
      },
    });
    assert.strictEqual(r.check.ok, false);
    assert.ok(r.warnings.some((w) => /did not report a Python version/.test(w)), JSON.stringify(r.warnings));
    assert.ok(fs.existsSync(path.join(root, '.ma-agents', 'install.json')), 'the install still completed');
  });

  await atest('Story 39.11 AC3 / 39.14: no supported Python, no install, and nothing written', async () => {
    const root = tmpDir('no-python');
    const before = treeOf(root);
    let message = '';
    try {
      install(root, {
        scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
        moduleAnswers: {}, sources: [], inject: true,
      }, {
        runQuery: (argv) => {
          assert.deepStrictEqual(argv, ['python', 'find', '>=3.11,<3.14'],
            'the preflight must ask uv verbatim; a `run --no-cache` head would execute an interpreter on a script named `find`');
          return { status: 1, stdout: '', stderr: 'No interpreter found for >=3.11,<3.14 in managed installations or system path' };
        },
      });
      assert.fail('the install proceeded without a Python 3.11');
    } catch (err) {
      message = err.message;
    }
    // Names the whole supported SET, not one version (Story 39.14 AC4): the
    // beta.4 message told a 3.12 user to install an older Python.
    assert.match(message, /Python 3\.11, 3\.12 or 3\.13 is required/, message);
    assert.ok(!/that exact minor version/.test(message),
      'the refusal must not still demand one exact minor');
    assert.match(message, /nothing was written/, 'the refusal must say the project is untouched');
    assert.match(message, /No interpreter found for >=3\.11,<3\.14/, "uv's own words must reach the user");
    // The half that matters. A check that refuses AFTER a write leaves a
    // half-installed project on a machine with no network to repair it from.
    assert.deepStrictEqual(treeOf(root), before, 'the project tree changed despite the refusal');
  });

  // ─── the sequence's own order ──────────────────────────────────────────────

  await atest('39.14 the WHOLE flow follows the bundle\'s declared minors, not a constant', async () => {
    // The anti-drift property, tested where it can actually break. Every other
    // test writes the default 3.11-3.13 manifest and asserts 3.11-3.13 back,
    // so a mutant that hardcoded the range at the preflight or at the
    // injectBlock call would pass all of them. Here the bundle declares
    // 3.12-3.14 and NOTHING else changes: the uv argv, uv.toml and the
    // injected block must all move together, or they are not reading it.
    const bundle = makeBundle(PLATFORM, { versions: ['3.12', '3.13', '3.14'], requirement: '>=3.12,<3.15' });
    const root = tmpDir('other-minors');
    const asked = [];
    sequence.runInstall({
      answers: {
        scope: 'project', tools: ['claude-code'], modules: ['ma-ops'],
        moduleAnswers: {}, sources: [], inject: true, bundleDir: bundle,
      },
      packageRoot: path.resolve(__dirname, '..'),
      version: '4.0.0-beta.1', platform: PLATFORM, projectRoot: root, home: root,
      now: new Date('2026-12-05T00:00:00.000Z'),
      run: fakeUv(),
      runQuery: (argv) => { asked.push(argv); return { status: 0, stdout: '/usr/bin/python3.14', stderr: '' }; },
      spawn: recordingSpawn([], root),
      yes: true, log: () => {}, warn: () => {}, note: () => {},
    });

    assert.deepStrictEqual(asked[0], ['python', 'find', '>=3.12,<3.15'],
      'the preflight asked uv for a range the bundle never declared');
    const uvToml = fs.readFileSync(path.join(root, '.ma-agents', 'uv.toml'), 'utf8');
    assert.match(uvToml, /Python 3\.12, 3\.13 or 3\.14/, uvToml);
    const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
    assert.ok(agents.includes("UV_PYTHON='>=3.12,<3.15'"),
      `the injected block still names a different set from the bundle:\n${agents}`);
    // And no trace of the default anywhere, which is what a hardcode looks like.
    assert.ok(!uvToml.includes('3.11') && !agents.includes('3.11'),
      'the default 3.11 set leaked into an install of a bundle that does not support it');
  });

  await atest('AC3 a bundle that does not match its manifest stops before any write', async () => {
    const root = tmpDir('tampered');
    const broken = makeBundle(PLATFORM);
    fs.appendFileSync(path.join(broken, 'skills-cli', 'bin', 'cli.mjs'), 'tampered\n');
    assert.throws(
      () => sequence.runInstall({
        answers: {
          scope: 'project', tools: ['claude-code'], modules: ['core-tools', 'method'],
          moduleAnswers: {}, sources: [], inject: true, bundleDir: broken,
        },
        packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
        platform: PLATFORM, projectRoot: root, home: root,
        run: fakeUv(), spawn: recordingSpawn([], root), log: () => {}, warn: () => {},
      }),
      /does not match its manifest/
    );
    assert.ok(!fs.existsSync(path.join(root, '.ma-agents')), 'nothing may be written');
  });

  console.log(`\nStory 39.2 flow parity: ${passed} passed, ${failed} failed\n`);
  for (const d of cleanup) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
  if (failed) process.exit(1);
})();
