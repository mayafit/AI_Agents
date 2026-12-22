#!/usr/bin/env node
/**
 * Story 39.16 — Roo Code and Kilocode are retired.
 *
 * The three dedicated test files this story deleted (`roo-code-agent`,
 * `roo-code-injection`, `roomodes`) asserted that two tools WORKED. This file
 * is their inverse, and it exists because "we deleted some code" is not a
 * testable claim while "the id is refused by name, the leftovers still
 * migrate, and `update` still runs" is.
 *
 * Each case below is one acceptance criterion:
 *   AC1  the registry no longer knows either id
 *   AC2  `--tools <retired>` is refused BEFORE anything is written, by name
 *   AC5  the `.agents/skills` sharing logic survives the smaller tool set
 *   AC6  the `.kilocode/skills` migration still runs on an upgrading tree
 *   AC9  an `install.json` naming a retired tool can still be updated
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
    passed++;
  } catch (err) {
    console.error(`  \u2717 ${name}: ${err.stack || err.message}`);
    failed++;
  }
}

function mktemp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-agents-39-16-'));
}
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } }

const agents = require('../lib/agents');
const answers = require('../lib/v7-install/answers');
const sequence = require('../lib/v7-install/sequence');
const setupQuestions = require('../lib/v7-install/setup-questions');
const installer = require('../lib/installer');

const RETIRED = ['roo-code', 'kilocode'];

console.log('\n Story 39.16 — retired tools\n');

(async () => {
  // ── AC1 ────────────────────────────────────────────────────────────────────

  await test('AC1 the registry returns nothing for either id', () => {
    for (const id of RETIRED) {
      assert.strictEqual(agents.getAgent(id), undefined, `getAgent(${id}) must be undefined`);
    }
    const ids = agents.getAllAgents().map((a) => a.id);
    for (const id of RETIRED) assert.ok(!ids.includes(id), `${id} must be gone from getAllAgents()`);
  });

  // A half-populated record is worse than none: `resolveTools` tests
  // `agent && target && agent.skillsDir`, so an entry that kept its id and
  // lost its `skillsDir` would be "skipped" rather than refused.
  await test('AC1 getBmadPlatformCode falls back to the id rather than inventing a target', () => {
    for (const id of RETIRED) {
      assert.strictEqual(agents.getBmadPlatformCode(id), id);
    }
    const { usable, skippedTools } = sequence.resolveTools(RETIRED);
    assert.deepStrictEqual(usable, [], 'a retired id must never reach the Skills CLI');
    assert.strictEqual(skippedTools.length, 2);
  });

  await test('AC1 the retirement record names both tools and the release that dropped them', () => {
    assert.deepStrictEqual(Object.keys(agents.RETIRED_AGENTS).sort(), ['kilocode', 'roo-code']);
    for (const id of RETIRED) {
      const rec = agents.getRetiredAgent(id);
      assert.ok(rec && rec.name && rec.retiredIn, `${id} needs a name and a retiredIn`);
    }
    assert.strictEqual(agents.getRetiredAgent('claude-code'), null, 'a supported tool is not retired');
    // Not a prototype walk: `getRetiredAgent('toString')` must not return a function.
    assert.strictEqual(agents.getRetiredAgent('toString'), null);
  });

  // ── AC2 ────────────────────────────────────────────────────────────────────

  await test('AC2 a retired tool is a validation problem, named, with the supported list', () => {
    for (const id of RETIRED) {
      const a = answers.normalizeAnswers({ tools: [id] });
      const problems = answers.validateAnswers(a, { yes: true });
      assert.strictEqual(problems.length, 1, `${id} must produce exactly one problem`);
      const [p] = problems;
      assert.ok(p.includes(id), `the message must name ${id}: ${p}`);
      assert.ok(/no longer supported/.test(p), `the message must say it was retired: ${p}`);
      assert.ok(p.includes('4.0.0'), `the message must name the release that dropped it: ${p}`);
      assert.ok(p.includes('claude-code') && p.includes('copilot') && p.includes('cline'),
        `the message must list the supported tools: ${p}`);
      // The distinction that matters to the user: this is not a typo.
      assert.ok(!/no Skills CLI/.test(p),
        `a retired tool must not be reported as an unusable unknown one: ${p}`);
    }
  });

  // The boundary of AC2, pinned so it is not widened by accident. Story 39.2
  // decided that an id the registry does not know is SKIPPED, not fatal, so
  // one typo among five tools does not throw the other four away. Only an id
  // we can name as retired stops the run.
  await test('AC2 an id that was never a tool is still skipped, not fatal (Story 39.2 holds)', () => {
    const a = answers.normalizeAnswers({ tools: ['banana'] });
    assert.deepStrictEqual(answers.validateAnswers(a, { yes: true }), [],
      'an unknown id must still reach resolveTools, which skips and reports it');
    const { usable, skippedTools } = sequence.resolveTools(['banana']);
    assert.deepStrictEqual(usable, []);
    assert.strictEqual(skippedTools.length, 1);
    assert.strictEqual(skippedTools[0].tool, 'banana');
  });

  await test('AC2 a retired tool alongside a good one still stops the whole run', () => {
    const a = answers.normalizeAnswers({ tools: ['claude-code', 'kilocode'] });
    const problems = answers.validateAnswers(a, { yes: true });
    assert.strictEqual(problems.length, 1, 'the good tool is no excuse to carry on');
    assert.ok(problems[0].includes('kilocode'), problems[0]);
  });

  await test('AC2 every supported tool still validates clean', () => {
    const supported = agents.getAllAgents().filter((a) => a.category === 'ide').map((a) => a.id);
    assert.ok(supported.length >= 5, `expected a real tool list, got ${supported.join(', ')}`);
    const a = answers.normalizeAnswers({ tools: supported });
    assert.deepStrictEqual(answers.validateAnswers(a, { yes: true }), [],
      'no supported tool may be refused by the check that refuses retired ones');
  });

  // The seam, so this does not silently become a test of the real registry
  // once someone retires a third tool.
  await test('AC2 the supported list in the message comes from the registry, not a copy', () => {
    const fake = {
      getAllAgents: () => [{ id: 'only-tool', category: 'ide' }],
      getRetiredAgent: (id) => (id === 'gone' ? { name: 'Gone', retiredIn: '9.9.9' } : null),
    };
    const a = answers.normalizeAnswers({ tools: ['gone'] });
    const problems = answers.validateAnswers(a, { yes: true, agents: fake });
    assert.strictEqual(problems.length, 1);
    assert.ok(problems[0].includes('only-tool'), `the list must be derived: ${problems[0]}`);
    assert.ok(problems[0].includes('9.9.9'), `the release must be derived: ${problems[0]}`);
  });

  // ── AC5 ────────────────────────────────────────────────────────────────────

  await test('AC5 copilot still targets the shared .agents/skills tree', () => {
    const copilot = agents.getAgent('copilot');
    assert.ok(copilot, 'copilot must still be registered');
    assert.strictEqual(copilot.skillsDir, '.agents/skills');
    assert.deepStrictEqual(installer.getAgentsSharedSkillAgentIds().sort(), ['copilot'],
      'the shared-dir derivation must still find copilot and nothing else');
  });

  await test('AC5 skillsRoots still deduplicates, and still skips an unknown id', () => {
    const root = path.sep === '\\' ? 'C:\\proj' : '/proj';
    // Two agents, one directory: proves the dedup is live with the smaller set.
    const twoOnOneDir = {
      getAgent: (id) => ({
        copilot: { id: 'copilot', skillsDir: '.agents/skills' },
        'other-shared': { id: 'other-shared', skillsDir: '.agents/skills' },
      }[id] || null),
    };
    const roots = setupQuestions.skillsRoots({
      projectRoot: root, tools: ['copilot', 'other-shared'], agents: twoOnOneDir,
    });
    assert.strictEqual(roots.length, 1, `two tools on one directory must yield one --root: ${roots}`);
    assert.strictEqual(roots[0], path.resolve(root, '.agents/skills'));

    // And a retired id contributes no root at all, rather than a bare project root.
    const real = setupQuestions.skillsRoots({ projectRoot: root, tools: ['claude-code', ...RETIRED] });
    assert.deepStrictEqual(real, [path.resolve(root, '.claude/skills')]);
  });

  // ── AC6 ────────────────────────────────────────────────────────────────────

  await test('AC6 the .kilocode/skills and .roo/skills migration entries are still registered', () => {
    const obsolete = installer.OBSOLETE_TOOL_SKILL_DIRS.map((e) => e.obsolete);
    for (const dir of ['.kilocode/skills', '.roo/skills']) {
      const entry = installer.OBSOLETE_TOOL_SKILL_DIRS.find((e) => e.obsolete === dir);
      assert.ok(entry, `${dir} must still be in the registry; it is migration history, not a tool list. `
        + `Have: ${obsolete.join(', ')}`);
      assert.strictEqual(entry.replacedBy, '.agents/skills');
    }
  });

  await test('AC6 a tree upgrading from .kilocode/skills still migrates after the tool is gone', async () => {
    const dir = mktemp();
    try {
      // The shape a pre-4.0.0 machine is in: skills under the old per-tool
      // directory, recorded in that directory's own manifest, and the
      // replacement directory already populated by a later install.
      const old = path.join(dir, '.kilocode', 'skills');
      fs.mkdirSync(path.join(old, 'add-sprint'), { recursive: true });
      fs.writeFileSync(path.join(old, 'add-sprint', 'SKILL.md'), '# add-sprint\n', 'utf-8');
      fs.writeFileSync(path.join(old, '.ma-agents.json'), JSON.stringify({
        manifestVersion: '1.2.0', agent: 'kilocode', agents: ['kilocode'], scope: 'project',
        skills: { 'add-sprint': { version: '1.0.0', installedAt: '2026-01-01T00:00:00Z' } },
      }), 'utf-8');
      const shared = path.join(dir, '.agents', 'skills');
      fs.mkdirSync(path.join(shared, 'add-sprint'), { recursive: true });

      const results = await installer.migrateObsoleteToolDirs(dir);
      const kilo = results.find((r) => r.entry.obsolete === '.kilocode/skills');
      assert.ok(kilo, 'the sweep must still visit .kilocode/skills');
      assert.strictEqual(kilo.error, null, `the migration must not error: ${kilo.error}`);
      assert.notStrictEqual(kilo.action, 'noop',
        'a populated .kilocode/skills must be acted on, not skipped because the tool is retired');
      assert.ok(!fs.existsSync(path.join(old, 'add-sprint')),
        'the ma-agents-recorded skill must be removed from the obsolete directory');
    } finally { cleanup(dir); }
  });

  // ── AC9 ────────────────────────────────────────────────────────────────────

  await test('AC9 update drops a retired tool from the recorded answers and says so', () => {
    const said = [];
    const kept = sequence.dropRetiredTools(['claude-code', 'roo-code'], { log: (m) => said.push(m) });
    assert.deepStrictEqual(kept, ['claude-code'], 'the supported tool survives');
    assert.strictEqual(said.length, 1, `exactly one line about the drop: ${said.join(' | ')}`);
    assert.ok(said[0].includes('roo-code') && said[0].includes('4.0.0'), said[0]);
    // What it must NOT do: validation would refuse the run.
    assert.deepStrictEqual(
      answers.validateAnswers(answers.normalizeAnswers({ tools: kept }), { yes: true }), [],
      'what update replays must be answers the installer accepts');
  });

  await test('AC9 a record naming ONLY retired tools stops, and says what to do', () => {
    assert.throws(
      () => sequence.dropRetiredTools(['roo-code', 'kilocode']),
      (err) => /every tool this install recorded has been retired/.test(err.message)
        && err.message.includes('roo-code') && err.message.includes('kilocode')
        && /install/.test(err.message),
      'dropping every tool must stop the update by name, not install for nothing'
    );
  });

  await test('AC9 an id that was never supported is NOT dropped — it stays on the skip path', () => {
    assert.deepStrictEqual(sequence.dropRetiredTools(['banana', 'claude-code']), ['banana', 'claude-code'],
      'only ids we can name as retired are dropped; anything else is reported by resolveTools');
  });

  // The review found this the hard way: `install.json`'s `tools` array holds
  // **bmad platform codes**, not ma-agents ids. `buildInstallRecord` derives
  // it from the `add` runs, and those were invoked with `--agent roo`. Every
  // AC9 case above would have passed on hand-written `['roo-code']` arrays
  // while doing nothing at all to a real record.
  await test('AC9 the retirement record is found by platform code, as install.json spells it', () => {
    for (const [code, id] of [['roo', 'roo-code'], ['kilo', 'kilocode']]) {
      const rec = agents.getRetiredAgent(code);
      assert.ok(rec, `install.json records "${code}", so ${code} must resolve`);
      assert.strictEqual(rec, agents.getRetiredAgent(id), `${code} and ${id} are the same tool`);
    }
    assert.deepStrictEqual(sequence.dropRetiredTools(['github-copilot', 'roo', 'kilo']),
      ['github-copilot'], 'a REAL record is spelled in platform codes and must still be cleaned');
  });

  await test('AC9 update keeps the retired tool\'s add entry, so uninstall can still remove it', () => {
    // What this prevents: `update` rebuilds `adds` from the tools it installed
    // for, the retired one is not among them, and `uninstall` reads `adds`
    // alone — so without this the one command a user runs to stay current is
    // the command that makes those skills unremovable.
    const previous = {
      scope: 'project',
      tools: ['claude-code', 'roo'],
      adds: [
        { source: '/b/method', tool: 'claude-code', codes: ['method'], skills: ['bmad-prd'] },
        { source: '/b/method', tool: 'roo', codes: ['method'], skills: ['bmad-prd', 'bmad-dev'] },
      ],
    };
    const result = { record: {
      scope: 'project',
      tools: ['claude-code'],
      installedSkills: ['bmad-prd'],
      adds: [{ source: '/b/method', tool: 'claude-code', codes: ['method'], skills: ['bmad-prd'] }],
    } };
    let wrote = 0;
    sequence.carryRetiredAdds(previous, result, {
      where: { projectRoot: mktemp(), platform: process.platform, env: {} },
      log: () => {},
      write: () => { wrote += 1; },
    });
    const { removalPlan } = require('../lib/v7-install/uninstall');
    assert.deepStrictEqual(removalPlan(result.record), [
      { tool: 'claude-code', skills: ['bmad-prd'] },
      { tool: 'roo', skills: ['bmad-dev', 'bmad-prd'] },
    ], 'the retired tool must still be in the removal plan after an update');
    assert.ok(result.record.tools.includes('roo'), 'and still named in tools');
    assert.strictEqual(wrote, 1, 'the merged record must be persisted, not just returned');
  });

  await test('AC9 carrying is a no-op when no retired tool was recorded', () => {
    const previous = { scope: 'project', tools: ['claude-code'],
      adds: [{ source: '/b', tool: 'claude-code', codes: ['m'], skills: ['s'] }] };
    const record = { scope: 'project', tools: ['claude-code'], installedSkills: ['s'],
      adds: [{ source: '/b', tool: 'claude-code', codes: ['m'], skills: ['s'] }] };
    const snapshot = JSON.stringify(record);
    let wrote = 0;
    sequence.carryRetiredAdds({ ...previous }, { record }, {
      where: { projectRoot: mktemp(), platform: process.platform, env: {} },
      write: () => { wrote += 1; },
    });
    assert.strictEqual(JSON.stringify(record), snapshot, 'an ordinary install must be untouched');
    assert.strictEqual(wrote, 0, 'and its record must not be rewritten (AC11)');
  });

  await test('AC9 status names a retired tool in the record instead of staying silent', () => {
    // Driven through a real `.ma-agents/install.json`, because the claim is
    // that `status` READS THE RECORD — injecting the record would assume
    // exactly what is under test.
    const dir = mktemp();
    fs.mkdirSync(path.join(dir, '.ma-agents'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.ma-agents', 'install.json'), JSON.stringify({
      schema: 1, scope: 'project', installer: { version: 'x', installedAt: 'then' },
      modules: [], tools: ['claude-code', 'roo'], adds: [], installedSkills: [],
    }), 'utf-8');
    const lines = [];
    sequence.runStatus({
      version: '4.0.0-beta.5',
      projectRoot: dir,
      home: dir,
      print: (m) => lines.push(m),
      run: () => ({ status: 1, stdout: '', stderr: 'no setup.py' }),
    });
    const text = lines.join('\n');
    assert.ok(/\broo\b/.test(text), `status must name the recorded tool:\n${text}`);
    assert.ok(/no longer supported/.test(text), `and say it is retired:\n${text}`);
    assert.ok(/uninstall/.test(text), `and say the skills can still be removed:\n${text}`);
    assert.ok(/^    claude-code$/m.test(text),
      `a supported tool is listed plainly, with no retirement noise:\n${text}`);
    cleanup(dir);
  });

  await test('AC9 status and uninstall read the record, so an old install still reports', () => {
    // Both commands work from `install.json`, never from the registry: that is
    // what makes a project installed with roo-code still inspectable and still
    // removable. Asserted on the two pure functions rather than through a full
    // install, because the claim is about which SOURCE they read.
    const { removalPlan } = require('../lib/v7-install/uninstall');
    const record = {
      tools: ['roo-code'],
      adds: [{ source: '/b/method', tool: 'roo', codes: ['method'], skills: ['bmad-prd'] }],
      installedSkills: ['bmad-prd'],
    };
    assert.deepStrictEqual(removalPlan(record), [{ tool: 'roo', skills: ['bmad-prd'] }],
      'uninstall must still target the agent the install actually added for');
  });

  console.log(`\n ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
})();
