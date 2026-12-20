'use strict';
/**
 * Story 39.2 AC9 and AC10 — `update` and `status` (FR298, FR302).
 *
 * AC9's real requirement is a NEGATIVE: `update` must never call `npx skills
 * update` or the Skills CLI's own `update`, because both need the network and
 * this command exists for machines that have none. A behavioural test cannot
 * prove a negative about code that was not reached, so the negative is asserted
 * statically over the installer's source, and the behaviour — that `update`
 * re-runs the sequence from `install.json` and the bundle — is asserted
 * separately.
 *
 * AC10's trap is the opposite one: offline, `setup.py --status` reports every
 * module `could-not-check`, and that is the EXPECTED answer on an air-gapped
 * machine. A `status` that treated it as an error would be useless exactly
 * where this product runs, so the exit code is asserted to be 0.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sequence = require('../lib/v7-install/sequence');
const { writeManifest: writeWheelhouseManifest } = require('./helpers/wheelhouse-manifest');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-upd-${tag}-`));
  cleanup.push(d);
  return d;
}

function writeFile(abs, body) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body);
}

function record(dir, code, version, members) {
  writeFile(path.join(dir, `bmod-${code}`, 'bmod.toml'),
    `[bmod]\ncode = "${code}"\nversion = "${version}"\nskills = [\n${members.map((m) => `  "${m}",`).join('\n')}\n]\n`);
}

const PLATFORM = sequence.hostPlatform();

/** A bundle at a given ma-ops version, so `update` has something to move. */
function makeBundle(maOpsVersion) {
  const b = tmpDir('bundle');
  const core = path.join(b, 'bmad-method', 'skills');
  const ext = path.join(b, 'ma-bmad-extensions', 'skills');
  record(core, 'core-tools', '6.13.0', ['bmad']);
  record(core, 'method', '6.13.0', ['bmad-agent-po']);
  record(ext, 'ma-ops', maOpsVersion, ['ma-agent-sre']);
  record(ext, 'ma-atlassian', '4.0.0-beta.1', ['ma-atlassian-bind']);

  const cli = path.join(b, 'skills-cli');
  writeFile(path.join(cli, 'package.json'), JSON.stringify({ name: 'skills', version: '1.7.6', bin: { skills: './bin/cli.mjs' } }));
  writeFile(path.join(cli, 'bin', 'cli.mjs'), "console.log('skills');\n");
  writeFile(path.join(cli, 'node_modules', 'dep', 'package.json'), '{"name":"dep"}\n');

  const rt = path.join(b, 'runtime', PLATFORM);
  writeFile(path.join(rt, 'bin', process.platform === 'win32' ? 'uv.exe' : 'uv'), 'fake uv\n');
  writeFile(path.join(rt, 'wheelhouse', PLATFORM, 'README'), 'wheels\n');
  writeWheelhouseManifest(rt);

  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) { walk(abs); continue; }
      const rel = path.relative(b, abs).split(path.sep).join('/');
      if (rel === 'manifest.json') return;
      const body = fs.readFileSync(abs);
      files.push({ path: rel, size: body.length, sha256: crypto.createHash('sha256').update(body).digest('hex') });
    }
  };
  walk(b);
  writeFile(path.join(b, 'manifest.json'), `${JSON.stringify({
    schema: 1,
    bmadRef: { core: 'c0ffee', skillsCli: '1.7.6', tea: 'v4.0.1', cis: '', extensions: 'v4.0.0-beta.1' },
    modules: ['bmad-method', 'ma-bmad-extensions'],
    items: [{ name: 'bundle', path: '', repository: 'fixture', requestedRef: 'fixture', fileCount: files.length, size: 0, treeSha256: 'b'.repeat(64), files }],
  }, null, 2)}\n`);
  return b;
}

/**
 * A stand-in Skills CLI that actually writes the skill folders.
 *
 * Doing the real thing matters here: `setup.py` lives inside the installed
 * `bmad` skill, so a spawn that only returned 0 would leave the sequence
 * unable to find it, and both the headless setup and `status` would be
 * silently skipped in every test that used it.
 */
function spawnInstalling(projectRoot) {
  return (file, args) => {
    const skills = args.filter((a, i) => args[i - 1] === '--skill');
    const root = path.join(projectRoot, '.claude', 'skills');
    for (const s of skills) {
      writeFile(path.join(root, s, 'SKILL.md'), `---\nname: ${s}\n---\n`);
      if (s === 'bmad') writeFile(path.join(root, s, 'scripts', 'setup.py'), '# fake setup.py\n');
    }
    return { status: 0, stdout: '', stderr: '', error: null };
  };
}

function fakeUv({ statusOut = null } = {}) {
  return (argv) => {
    if (argv.includes('--list-config-questions')) return { status: 0, stdout: '[]', stderr: '' };
    if (argv.includes('--status')) {
      return statusOut || { status: 0, stdout: JSON.stringify({ modules: [{ code: 'ma-ops', current: true, update: 'could-not-check' }] }), stderr: '' };
    }
    if (argv[0] === 'python') return { status: 0, stdout: '3.11.18\n', stderr: '' };
    return { status: 0, stdout: '', stderr: '' };
  };
}

/**
 * Story 39.11: the Python preflight goes through the QUERY runner (uv is asked
 * `python find <spec>`), which is a different injection point from the script
 * runner. Without this, these fixtures reach the real uv and the install
 * refuses on any machine without a supported interpreter - as CI did.
 *
 * Story 39.14: the argument is a SPECIFIER, not a single version. The exact
 * string is asserted because that is the whole of the fix - `uv python find
 * 3.11` refuses a machine whose only interpreter is 3.12, which is what
 * `4.0.0-beta.4` shipped, while `uv python find '>=3.11,<3.14'` selects it.
 * It comes from the fake bundle's wheelhouse manifest, so this also proves the
 * manifest is what feeds the preflight.
 */
function fakeUvQuery(argv) {
  assert.deepStrictEqual(argv, ['python', 'find', '>=3.11,<3.14'],
    'the preflight must ask uv verbatim for the supported RANGE, with no `run --no-cache` head');
  return { status: 0, stdout: '/usr/bin/python3.12', stderr: '' };
}

function install(root, bundleDir, modules = ['ma-ops']) {
  return sequence.runInstall({
    answers: {
      scope: 'project', tools: ['claude-code'], modules: ['core-tools', 'method', ...modules],
      moduleAnswers: {}, sources: [], inject: true, bundleDir,
    },
    packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
    platform: PLATFORM, projectRoot: root, home: root, yes: true,
    run: fakeUv(), runQuery: fakeUvQuery, spawn: spawnInstalling(root), log: () => {}, warn: () => {},
  });
}

console.log('\nStory 39.2 AC9/AC10: update and status\n');

// ─── AC9, the negative ───────────────────────────────────────────────────────

test('AC9 no installer source calls `npx skills` or `skills update`', () => {
  const dir = path.join(__dirname, '..', 'lib', 'v7-install');
  const offenders = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js')) continue;
    const src = fs.readFileSync(path.join(dir, name), 'utf8');
    // Strip block and line comments: the prohibition is on what the installer
    // DOES, and the modules explain the rule in prose.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const needle of ['npx skills', "'update'"]) {
      if (code.includes(needle)) offenders.push(`${name} contains ${JSON.stringify(needle)}`);
    }
  }
  assert.deepStrictEqual(offenders, [],
    `update must never reach the network through the Skills CLI:\n  ${offenders.join('\n  ')}`);
});

test('MUTANT a `skills update` call in the installer would be caught', () => {
  const code = "runAdd({ bin, source, skills: ['x'] });\nspawn(node, [bin, 'update']);\n";
  assert.ok(code.includes("'update'"), 'the needle the guard greps for must match this mutant');
});

// ─── AC9, the behaviour ──────────────────────────────────────────────────────

test('update re-runs the sequence for the recorded modules, from the bundle', () => {
  const root = tmpDir('upd');
  const before = makeBundle('4.0.0-beta.1');
  install(root, before);

  const after = makeBundle('4.0.1');
  const lines = [];
  const r = sequence.runUpdate({
    packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
    bundleDir: after, projectRoot: root, home: root,
    platform: PLATFORM, run: fakeUv(), runQuery: fakeUvQuery, spawn: spawnInstalling(root),
    log: (m) => lines.push(m), warn: () => {},
  });
  assert.deepStrictEqual(r.moved, ['ma-ops 4.0.0-beta.1 -> 4.0.1'], JSON.stringify(r.moved));
  assert.ok(lines.join('\n').includes('bmad migrate'), 'the migrate instruction must be printed');
  assert.strictEqual(r.record.modules.find((m) => m.code === 'ma-ops').version, '4.0.1');
});

test('update prints no migration instruction when no version moved', () => {
  const root = tmpDir('upd-same');
  const bundle = makeBundle('4.0.0-beta.1');
  install(root, bundle);
  const lines = [];
  const r = sequence.runUpdate({
    packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
    bundleDir: bundle, projectRoot: root, home: root,
    platform: PLATFORM, run: fakeUv(), runQuery: fakeUvQuery, spawn: spawnInstalling(root),
    log: (m) => lines.push(m), warn: () => {},
  });
  assert.deepStrictEqual(r.moved, []);
  assert.ok(lines.join('\n').includes('No module changed version'), lines.join('\n'));
  assert.ok(!lines.join('\n').includes('bmad migrate'));
});

test('update asks only PENDING questions — it sends the recorded answers, not the wizard', () => {
  const root = tmpDir('upd-q');
  const bundle = makeBundle('4.0.0-beta.1');
  install(root, bundle);
  const asked = [];
  sequence.runUpdate({
    packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
    bundleDir: bundle, projectRoot: root, home: root, platform: PLATFORM,
    run: (argv) => { asked.push(argv); return fakeUv()(argv); },
    runQuery: fakeUvQuery,
    spawn: spawnInstalling(root), log: () => {}, warn: () => {},
  });
  assert.ok(asked.some((a) => a.includes('--list-config-questions')),
    'update must still ask setup.py what is pending');
});

test('update with no install record refuses by name', () => {
  assert.throws(() => sequence.runUpdate({
    packageRoot: path.resolve(__dirname, '..'), version: '4.0.0-beta.1',
    projectRoot: tmpDir('empty'), home: tmpDir('empty-home'),
  }), /nothing to update/);
});

// ─── AC10 ────────────────────────────────────────────────────────────────────

test('AC10 status prints the version, every bmadRef, the scope and the modules', () => {
  const root = tmpDir('st');
  install(root, makeBundle('4.0.0-beta.1'));
  const out = [];
  const r = sequence.runStatus({
    version: '4.0.0-beta.1', projectRoot: root, home: root,
    run: fakeUv(), print: (m) => out.push(m),
  });
  const text = out.join('\n');
  assert.ok(r.installed);
  for (const needle of ['ma-agents 4.0.0-beta.1', 'v4.0.0-beta.1', 'c0ffee', '1.7.6', 'project', 'ma-ops', 'core-tools']) {
    assert.ok(text.includes(needle), `status must print ${needle}:\n${text}`);
  }
});

test('39.14 status survives a beta.4 runtime (schema-1 manifest) and says what to do', () => {
  // The upgrade path, and the one a real customer hits first: they installed
  // `4.0.0-beta.4`, whose runtime carries a schema-1 wheelhouse manifest, and
  // then run `v7 status` to find out why skills are failing. readPythonSupport
  // throws on schema 1 - correctly, for an install - so status must catch it.
  // Before this guard, status crashed part way through its own output.
  const root = tmpDir('st-schema1');
  install(root, makeBundle('4.0.0-beta.1'));
  const installed = path.join(root, '.ma-agents', 'runtime', 'wheelhouse', 'wheelhouse-manifest.json');
  fs.writeFileSync(installed, '{"schema":1,"python_version":"3.11"}\n');

  const out = [];
  let r;
  assert.doesNotThrow(() => {
    r = sequence.runStatus({
      version: '4.0.0-beta.1', projectRoot: root, home: root,
      run: fakeUv(), runQuery: fakeUvQuery, print: (m) => out.push(m),
    });
  }, 'status threw on a runtime left by an older release');
  const text = out.join('\n');
  assert.ok(r.installed, 'status must still report the install it can plainly see');
  assert.match(text, /re-run `v7 install`/,
    `status must say how to fix it, not merely that it failed:\n${text}`);
  // The rest of the report still gets printed - the point of not throwing.
  assert.ok(text.includes('ma-ops'), `the module list was lost:\n${text}`);
});

test('AC10 offline, could-not-check is a FACT and status still succeeds', () => {
  const root = tmpDir('st-offline');
  install(root, makeBundle('4.0.0-beta.1'));
  const out = [];
  const r = sequence.runStatus({
    version: '4.0.0-beta.1', projectRoot: root, home: root,
    // The real shape, as `setup.py --status` prints it at bmadRef.core.
    run: fakeUv({ statusOut: { status: 0, stderr: '', stdout: JSON.stringify({ modules: [{ module: 'ma-ops', version: '4.0.0-beta.1', skills: ['ma-agent-sre'], scripts: 'current', update: { state: 'could-not-check' } }] }) } }),
    runQuery: fakeUvQuery,
    print: (m) => out.push(m),
  });
  const text = out.join('\n');
  assert.ok(text.includes('could-not-check'), text);
  assert.ok(text.includes('that is what offline looks like, not an error'), 'status must say so in words');
  assert.ok(r.setupStatus === null || r.setupStatus.status === 0);
});

test('the setup.py report is rendered, not dumped — and the offline note is conditional', () => {
  const online = sequence.renderSetupStatus(JSON.stringify({
    modules: [{ module: 'ma-ops', version: '4.0.1', skills: ['a', 'b'], scripts: 'current', update: { state: 'current' } }],
  })).join('\n');
  assert.ok(online.includes('ma-ops 4.0.1 — 2 skills'), online);
  assert.ok(!online.includes('offline'), 'status must not claim to be offline when nothing said could-not-check');

  const offline = sequence.renderSetupStatus(JSON.stringify({
    modules: [{ module: 'm', version: '1', skills: [], scripts: 'current', update: { state: 'could-not-check' } }],
    problems: ['a problem'],
    unmet_requirements: [{ requires: 'bmad', state: 'missing', install: 'npx skills add ...' }],
  })).join('\n');
  assert.ok(offline.includes('offline'), offline);
  assert.ok(offline.includes('problem: a problem'), 'a problem must survive the rendering');
  assert.ok(offline.includes('unmet requirement: bmad'), 'and so must an unmet requirement');
});

test('output that is not JSON is passed through rather than swallowed', () => {
  assert.deepStrictEqual(sequence.renderSetupStatus('HALT: no _bmad\n'), ['HALT: no _bmad']);
});

test('a report in an UNKNOWN shape is printed raw, never as "undefined"', () => {
  const raw = '{"modules":[{"code":"ma-ops","update":"could-not-check"}]}';
  assert.deepStrictEqual(sequence.renderSetupStatus(raw), [raw],
    'upstream changing the report shape must be visible, not rendered as undefined');
});

test('status on a project with nothing installed says so and does not throw', () => {
  const out = [];
  const r = sequence.runStatus({
    version: '4.0.0-beta.1', projectRoot: tmpDir('st-none'), home: tmpDir('st-none-home'),
    run: fakeUv(), print: (m) => out.push(m),
  });
  assert.strictEqual(r.installed, false);
  assert.ok(out.join('\n').includes('nothing installed by this installer'));
});

test('AC10 the ma-atlassian line is an INSTRUCTION: the skill carries no script to run', () => {
  assert.strictEqual(sequence.atlassianBindLine({ modules: [{ code: 'ma-ops' }] }), null);
  const line = sequence.atlassianBindLine({ modules: [{ code: 'ma-atlassian' }] });
  assert.ok(/ma-atlassian-bind/.test(line), line);
  assert.ok(/ask `bmad`/.test(line), 'it must be an instruction, not a claim about having checked');
  assert.ok(/carries no script/.test(line), 'and must say why the installer cannot report it');
});

// ─── Story 39.7: the managed-blocks fact, end to end through the record ──────

const mf = require('../lib/v7-install/managed-blocks-fact');
const { runUninstall } = require('../lib/v7-install/uninstall');

test('39.7 the install writes the managed-blocks fact and records that it is there', () => {
  const root = tmpDir('fact');
  const r = install(root, makeBundle('4.0.0-beta.1'));
  assert.strictEqual(r.record.managedBlocksFact.present, true);
  assert.strictEqual(r.record.managedBlocksFact.file, `_bmad/custom/${mf.FACT_SKILL}.toml`);
  const text = fs.readFileSync(path.join(root, '_bmad', 'custom', `${mf.FACT_SKILL}.toml`), 'utf8');
  assert.ok(mf.findFactBlock(text), 'no bracketed region in the override file');
});

test('39.7 a LATER collision does not orphan the region an earlier run wrote', () => {
  // THE RECORD IS A STATE, NOT AN ACTION. If `present` came from this run's
  // outcome, a run that refuses over a collision would flip it to false — and
  // `uninstall`, which reads the record, would then walk past a region that
  // is still sitting in the user's customization file.
  const root = tmpDir('fact-collide');
  const bundle = makeBundle('4.0.0-beta.1');
  install(root, bundle);
  const file = path.join(root, '_bmad', 'custom', `${mf.FACT_SKILL}.toml`);

  // The user adds their own `persistent_facts`, outside our markers.
  fs.appendFileSync(file, `\n[workflow]\n${mf.FACT_KEY} = ["mine"]\n`);
  const again = install(root, bundle);
  assert.strictEqual(again.record.managedBlocksFact.present, true,
    'the record says the region is gone while it is still in the file');
  assert.ok(mf.findFactBlock(fs.readFileSync(file, 'utf8')), 'setup: the region was removed after all');

  runUninstall({
    projectRoot: root, home: root, log: () => {}, warn: () => {},
    spawn: () => ({ status: 0, stdout: '', stderr: '', error: null }),
    run: fakeUv(), runQuery: fakeUvQuery, yes: true,
  });
  assert.strictEqual(mf.findFactBlock(fs.readFileSync(file, 'utf8')), null,
    'ma-agents left its region in the user\'s file after a clean uninstall');
  assert.ok(fs.readFileSync(file, 'utf8').includes('"mine"'), 'the user\'s own fact was taken with it');
});

console.log(`\nStory 39.2 update/status: ${passed} passed, ${failed} failed\n`);
for (const d of cleanup) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
if (failed) process.exit(1);
