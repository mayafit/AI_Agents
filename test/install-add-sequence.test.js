#!/usr/bin/env node
/**
 * Story 39.2 AC5 (FR283) — the Skills CLI `add` sequence, and AC7 (FR298) —
 * the install record.
 *
 * The `add` call shape is asserted EXACTLY, as a pure argv, rather than
 * recorded from whatever an install happened to produce. Two of its mistakes
 * are silent and opposite, which is why each has its own mutant here:
 *
 *   - an `add` with no `--skill` installs EVERY skill of the source;
 *   - a record passed without its members installs NO member.
 *
 * Both leave an install that exits 0 and a project that is wrong, so neither
 * can be left to a smoke test that only checks the exit code.
 *
 * The member list comes from each `bmod.toml`, never from a list in the
 * installer — the same drift hazard as a hardcoded wheelhouse, failing the same
 * way: upstream adds a member, the installer never installs it, and nobody
 * notices until the skill is missing.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const modulesLib = require('../lib/v7-install/modules');
const cli = require('../lib/v7-install/skills-cli');
const rec = require('../lib/v7-install/record');
const { resolveScope } = require('../lib/v7-install/scope');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `v7-add-${tag}-`));
  cleanup.push(d);
  return d;
}

function writeRecord(dir, code, version, members, extra = '') {
  const folder = path.join(dir, `bmod-${code}`);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'bmod.toml'),
    `[bmod]\ncode = "${code}"\nversion = "${version}"\nskills = [\n${members.map((m) => `  "${m}",`).join('\n')}\n]\n${extra}`);
  return folder;
}

/** A bundle with two sources, as a real one has. */
function makeBundle() {
  const b = tmpDir('bundle');
  const core = path.join(b, 'bmad-method', 'skills');
  const ext = path.join(b, 'ma-bmad-extensions', 'skills');
  fs.mkdirSync(core, { recursive: true });
  fs.mkdirSync(ext, { recursive: true });
  writeRecord(core, 'core-tools', '6.13.0', ['bmad', 'bmad-build']);
  writeRecord(core, 'method', '6.13.0', ['bmad-agent-po']);
  writeRecord(ext, 'ma-ops', '4.0.0-beta.1', ['ma-agent-sre', 'sre-day-2-ops']);
  writeRecord(ext, 'ma-knowledge', '4.0.0-beta.1', ['ma-knowledge-atlas']);
  // A Skills CLI, complete enough for copySkillsCli.
  const c = path.join(b, 'skills-cli');
  fs.mkdirSync(path.join(c, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(c, 'node_modules', 'dep'), { recursive: true });
  fs.writeFileSync(path.join(c, 'package.json'), JSON.stringify({ name: 'skills', version: '1.7.6', bin: { skills: './bin/cli.mjs' } }, null, 2));
  fs.writeFileSync(path.join(c, 'bin', 'cli.mjs'), "console.log('skills');\n");
  fs.writeFileSync(path.join(c, 'node_modules', 'dep', 'package.json'), '{"name":"dep","version":"1.0.0"}\n');
  return b;
}

/** A spawn that records invocations and succeeds. */
function recordingSpawn(calls, { status = 0 } = {}) {
  return (file, args, opts) => {
    calls.push({ file, args, opts });
    return { status, stdout: '', stderr: '', error: null };
  };
}

console.log('\nStory 39.2 AC5/AC7: the Skills CLI add sequence and the install record\n');

// ─── module discovery ────────────────────────────────────────────────────────

const bundle = makeBundle();
const { modules: discovered, problems } = modulesLib.discoverModules(bundle);

test('every module in the bundle is discovered, from both sources', () => {
  assert.deepStrictEqual(problems, []);
  assert.deepStrictEqual([...discovered.keys()].sort(), ['core-tools', 'ma-knowledge', 'ma-ops', 'method']);
  assert.ok(discovered.get('ma-ops').source.endsWith('ma-bmad-extensions'), discovered.get('ma-ops').source);
  assert.ok(discovered.get('core-tools').source.endsWith('bmad-method'), discovered.get('core-tools').source);
});

test('MEMBERS come from the record, not from a list in the installer', () => {
  assert.deepStrictEqual(discovered.get('ma-ops').members, ['ma-agent-sre', 'sre-day-2-ops']);
  // Add a member to the record; discovery must follow it with no code change.
  const b2 = makeBundle();
  writeRecord(path.join(b2, 'ma-bmad-extensions', 'skills'), 'ma-ops', '4.0.0-beta.1',
    ['ma-agent-sre', 'sre-day-2-ops', 'sre-brand-new']);
  const again = modulesLib.discoverModules(b2).modules.get('ma-ops');
  assert.ok(again.members.includes('sre-brand-new'), 'a member added to the record was not picked up');
});

test('the --skill list is the record folder PLUS every member', () => {
  assert.deepStrictEqual(modulesLib.skillsFor(discovered.get('ma-ops')),
    ['bmod-ma-ops', 'ma-agent-sre', 'sre-day-2-ops']);
});

// Story 39.18 overturned the first half of this case. It used to assert that a
// record with no `skills` list was an error — a rule that made upstream's two
// single-skill modules (`founder`, `creative`) unreadable, and killed any
// install that selected one. Absent now means "the record's own folder is the
// whole module". MALFORMED is still an error, which is the half that was
// actually protecting anything: an unreadable list would install a module
// short of its members, silently. See test/module-discovery.test.js.
test('a record with no skills list is a single-skill module, not an error', () => {
  const d = tmpDir('solorec');
  const folder = path.join(d, 'bmad-solo-agent');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'bmod.toml'), '[bmod]\ncode = "solo"\nversion = "1.0.0"\n');
  const rec = modulesLib.readModuleRecord(path.join(folder, 'bmod.toml'));
  assert.strictEqual(rec.singleSkill, true);
  assert.deepStrictEqual(rec.members, []);
  assert.deepStrictEqual(modulesLib.skillsFor({ ...rec, recordFolder: 'bmad-solo-agent' }),
    ['bmad-solo-agent'], 'the one skill is the record folder itself');
});

test('a record with a MALFORMED skills list is still an error', () => {
  const d = tmpDir('badrec');
  const folder = path.join(d, 'bmod-broken');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'bmod.toml'),
    '[bmod]\ncode = "broken"\nversion = "1.0.0"\nskills = [not-a-string]\n');
  assert.throws(() => modulesLib.readModuleRecord(path.join(folder, 'bmod.toml')),
    /cannot read skills entry/);
});

test('two records claiming the same code is reported, not silently last-wins', () => {
  const b3 = makeBundle();
  writeRecord(path.join(b3, 'bmad-method', 'skills'), 'ma-ops', '9.9.9', ['imposter']);
  const r = modulesLib.discoverModules(b3);
  assert.ok(r.problems.some((p) => /declared twice/.test(p) && /ma-ops/.test(p)), JSON.stringify(r.problems));
});

// ─── AC5: the argv ───────────────────────────────────────────────────────────

test('the argv is exactly the documented call shape', () => {
  const argv = cli.addArgv({ bin: '/s/bin/cli.mjs', source: '/b/ma-bmad-extensions', skills: ['bmod-ma-ops', 'ma-agent-sre'], tool: 'claude-code', node: '/usr/bin/node' });
  assert.deepStrictEqual(argv, [
    '/usr/bin/node', '/s/bin/cli.mjs', 'add', '/b/ma-bmad-extensions',
    '--skill', 'bmod-ma-ops', '--skill', 'ma-agent-sre',
    '-y', '--agent', 'claude-code',
  ]);
});

test('MUTANT an add with NO --skill is refused: it would install every skill of the source', () => {
  assert.throws(() => cli.addArgv({ bin: '/s/b', source: '/b/src', skills: [], tool: 'claude-code' }),
    /installs EVERY skill of the source/);
});

test('an add with no --agent is refused', () => {
  assert.throws(() => cli.addArgv({ bin: '/s/b', source: '/b/src', skills: ['x'], tool: '' }), /no --agent/);
});

test('every skill gets its OWN --skill flag (not one comma-joined argument)', () => {
  const argv = cli.addArgv({ bin: 'b', source: 's', skills: ['a', 'b', 'c'], tool: 't' });
  assert.strictEqual(argv.filter((x) => x === '--skill').length, 3);
  assert.ok(!argv.some((x) => typeof x === 'string' && x.includes(',')), `an argument was joined: ${argv.join(' ')}`);
});

// ─── AC5: the sequence ───────────────────────────────────────────────────────

test('one add per source, carrying every selected module\'s record AND members', () => {
  const calls = [];
  const chosen = ['core-tools', 'method', 'ma-ops'].map((c) => discovered.get(c));
  const runs = cli.addModules({ bin: '/s/bin/cli.mjs', modules: chosen, tool: 'claude-code', cwd: '/p', spawn: recordingSpawn(calls) });
  assert.strictEqual(calls.length, 2, 'expected one add per source');
  const ext = calls.find((c) => c.args[2].endsWith('ma-bmad-extensions'));
  const core = calls.find((c) => c.args[2].endsWith('bmad-method'));
  const skillsOf = (c) => c.args.filter((a, i) => c.args[i - 1] === '--skill');
  assert.deepStrictEqual(skillsOf(ext), ['bmod-ma-ops', 'ma-agent-sre', 'sre-day-2-ops']);
  assert.deepStrictEqual(skillsOf(core).sort(),
    ['bmad', 'bmad-agent-po', 'bmad-build', 'bmod-core-tools', 'bmod-method'].sort());
  assert.strictEqual(runs.length, 2);
});

test('MUTANT a record passed WITHOUT its members installs no member — the test sees it', () => {
  const calls = [];
  const crippled = { ...discovered.get('ma-ops'), members: [] };
  cli.addModules({ bin: 'b', modules: [crippled], tool: 't', cwd: '/p', spawn: recordingSpawn(calls) });
  const skills = calls[0].args.filter((a, i) => calls[0].args[i - 1] === '--skill');
  assert.deepStrictEqual(skills, ['bmod-ma-ops']);
  assert.ok(!skills.includes('ma-agent-sre'),
    'the members are still present, so this mutant proves nothing about the real path');
});

test('stdin is CLOSED and telemetry is off on every add (D4)', () => {
  const calls = [];
  cli.addModules({ bin: 'b', modules: [discovered.get('ma-ops')], tool: 't', cwd: '/p', spawn: recordingSpawn(calls) });
  const { opts } = calls[0];
  assert.strictEqual(opts.stdio[0], 'ignore', 'stdin is readable: the CLI can block on a prompt');
  assert.strictEqual(opts.env.DISABLE_TELEMETRY, '1');
  assert.strictEqual(opts.env.DO_NOT_TRACK, '1');
  assert.strictEqual(opts.shell, false, 'the add runs through a shell');
});

test('a failing add is an error naming the source, not a silent skip', () => {
  const calls = [];
  assert.throws(
    () => cli.addModules({ bin: 'b', modules: [discovered.get('ma-ops')], tool: 't', cwd: '/p', spawn: recordingSpawn(calls, { status: 3 }) }),
    (err) => /exited 3/.test(err.message) && /ma-bmad-extensions/.test(err.message));
});

test('the add order is stable, so two installs with the same answers add alike', () => {
  const a = [];
  const b = [];
  const chosen = ['ma-ops', 'core-tools', 'ma-knowledge'].map((c) => discovered.get(c));
  cli.addModules({ bin: 'b', modules: chosen, tool: 't', cwd: '/p', spawn: recordingSpawn(a) });
  cli.addModules({ bin: 'b', modules: [...chosen].reverse(), tool: 't', cwd: '/p', spawn: recordingSpawn(b) });
  assert.deepStrictEqual(a.map((c) => c.args), b.map((c) => c.args), 'module order changed the add sequence');
});

// ─── the CLI copy ────────────────────────────────────────────────────────────

test('the Skills CLI is copied into the scope with its node_modules', () => {
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj') });
  const { bin } = cli.copySkillsCli({ bundleDir: bundle, dest: paths.skillsCliDir });
  assert.ok(fs.existsSync(bin), `no bin entry at ${bin}`);
  assert.ok(fs.existsSync(path.join(paths.skillsCliDir, 'node_modules', 'dep', 'package.json')),
    'node_modules did not travel: the CLI would resolve dependencies online');
});

test('a Skills CLI copied WITHOUT node_modules is refused, not shipped broken', () => {
  const b4 = makeBundle();
  fs.rmSync(path.join(b4, 'skills-cli', 'node_modules'), { recursive: true, force: true });
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj2') });
  assert.throws(() => cli.copySkillsCli({ bundleDir: b4, dest: paths.skillsCliDir }),
    /would resolve dependencies online/);
});

// ─── AC7: the install record ─────────────────────────────────────────────────

function buildRecord(extra = {}) {
  const paths = resolveScope({ scope: 'project', projectRoot: '/proj', home: '/home/u' });
  const chosen = ['core-tools', 'ma-ops'].map((c) => discovered.get(c));
  return rec.buildInstallRecord({
    version: '4.0.0-beta.1',
    bmadRef: { core: 'a'.repeat(40), extensions: 'v4.0.0-beta.1' },
    scope: 'project', paths, platform: 'linux-x64', modules: chosen,
    runs: [
      { source: '/b/bmad-method', tool: 'claude-code', codes: ['core-tools'], skills: ['bmod-core-tools', 'bmad', 'bmad-build'] },
      { source: '/b/ma-bmad-extensions', tool: 'claude-code', codes: ['ma-ops'], skills: ['bmod-ma-ops', 'ma-agent-sre', 'sre-day-2-ops'] },
    ],
    now: new Date('2026-12-03T10:00:00Z'),
    ...extra,
  });
}

test('the record lists every skill the install actually added', () => {
  const r = buildRecord();
  assert.deepStrictEqual(r.installedSkills,
    ['bmad', 'bmad-build', 'bmod-core-tools', 'bmod-ma-ops', 'ma-agent-sre', 'sre-day-2-ops']);
  assert.deepStrictEqual(r.tools, ['claude-code']);
});

test('the record is enough for uninstall: every added skill, with its source and tool', () => {
  const r = buildRecord();
  const fromAdds = new Set(r.adds.flatMap((x) => x.skills));
  assert.deepStrictEqual([...fromAdds].sort(), r.installedSkills,
    'the flat skill list and the per-add lists disagree; uninstall would trust one and miss the other');
  for (const add of r.adds) {
    assert.ok(add.source, 'an add has no source');
    assert.ok(add.tool, 'an add has no tool');
  }
});

test('a tool that was SKIPPED is recorded with its reason, not dropped', () => {
  const r = buildRecord({ skipped: [{ tool: 'notepad', reason: 'no Skills CLI --agent target' }] });
  assert.strictEqual(r.skippedTools.length, 1);
  assert.strictEqual(r.skippedTools[0].tool, 'notepad');
  assert.ok(r.skippedTools[0].reason.length > 5);
  assert.ok(!r.tools.includes('notepad'), 'a skipped tool is recorded as installed');
});

test('the record is deterministic apart from the timestamp (AC11 rests on this)', () => {
  const one = rec.comparable(buildRecord({ now: new Date('2026-12-03T10:00:00Z') }));
  const two = rec.comparable(buildRecord({ now: new Date('2027-01-01T00:00:00Z') }));
  assert.strictEqual(JSON.stringify(one), JSON.stringify(two), 'two records differ by more than the timestamp');
  const full1 = buildRecord({ now: new Date('2026-12-03T10:00:00Z') });
  const full2 = buildRecord({ now: new Date('2027-01-01T00:00:00Z') });
  assert.notStrictEqual(full1.installer.installedAt, full2.installer.installedAt,
    'the timestamp does not move, so excluding it proves nothing');
});

test('the record round-trips through disk', () => {
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj3') });
  const written = buildRecord();
  const file = rec.writeInstallRecord(paths, written);
  assert.ok(fs.existsSync(file));
  assert.deepStrictEqual(rec.readInstallRecord(paths), JSON.parse(JSON.stringify(written)));
});

test('a record from a future schema is refused rather than misread', () => {
  const paths = resolveScope({ scope: 'project', projectRoot: tmpDir('proj4') });
  rec.writeInstallRecord(paths, { ...buildRecord(), schema: 99 });
  assert.throws(() => rec.readInstallRecord(paths), /schema 99, this installer writes 1/);
});

test('no record yet reads as null, not as an error', () => {
  assert.strictEqual(rec.readInstallRecord(resolveScope({ scope: 'project', projectRoot: tmpDir('proj5') })), null);
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
