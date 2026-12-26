#!/usr/bin/env node
/**
 * Story 39.18 — the installer offers only what it can install.
 *
 * The defect these cases pin: the wizard offered `founder` from a hardcoded
 * array while discovery could not see it, so choosing it ended the run with
 * `the bundle carries no module founder; nothing was written`.
 *
 * Two independent causes, so two independent sets of cases — either fix alone
 * leaves the module uninstallable:
 *   AC1  a record is recognised by its `code`, not by a `bmod-` folder name
 *   AC2  a record with no `skills` list is a single-skill module, not an error
 *   AC3  discovery finds `founder` and `creative`, adding no problems
 *   AC4  the menu is built from discovery, so an offered module is installable
 *   AC5  labels are decoration: they cannot add or remove a module
 *   AC6  the offered set is BMAD's menu minus `loop`, which we do not bundle
 *   AC7  a single-skill module installs headlessly, end to end
 *   AC8  the defaults are unchanged by any of the above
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
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-agents-39-18-'));
}
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } }

const modules = require('../lib/v7-install/modules');
const wizard = require('../lib/v7-install/wizard');
const answersMod = require('../lib/v7-install/answers');

/** Write a `bmod.toml` at `dir/bmod.toml`, creating the folder. */
function writeRecord(dir, body) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'bmod.toml'), body);
  return dir;
}

/** The two shapes upstream ships, in one throwaway bundle. */
function buildBundle(root) {
  const src = path.join(root, 'bmad-method');
  // the `bmod-` shape: a record folder listing its members
  writeRecord(path.join(src, 'skills', 'method', 'bmod-method'),
    '[bmod]\ncode = "method"\nversion = "7.2.1"\nskills = ["bmad-prd", "bmad-spec"]\n');
  // the single-skill shape: the record lives in the skill's own folder,
  // which is NOT named `bmod-*`, and lists no members
  writeRecord(path.join(src, 'skills', 'founder', 'bmad-founder-agent-advisor'),
    '[bmod]\ncode = "founder"\nversion = "7.2.1"\n');
  // a plain skill manifest: a bmod.toml with no code, which is not a module
  writeRecord(path.join(src, 'skills', 'method', 'bmad-prd'),
    '[bmod]\nname = "PRD"\ndescription = "writes a PRD"\n');
  return src;
}

(async () => {
  console.log('\nStory 39.18 — module discovery and the module menu\n');

  // ---- AC1 / AC2: the two gates, each tested on its own ----

  await test('AC1 a record is found by its code, not by a bmod- folder name', () => {
    const root = mktemp();
    try {
      buildBundle(root);
      const found = modules.findRecords(path.join(root, 'bmad-method'));
      const folders = found.map((f) => f.recordFolder).sort();
      assert.deepStrictEqual(folders, ['bmad-founder-agent-advisor', 'bmod-method'],
        'both shapes must be found; the single-skill folder has no bmod- prefix');
    } finally { cleanup(root); }
  });

  await test('AC1 a bmod.toml with no code is not a module record', () => {
    const root = mktemp();
    try {
      buildBundle(root);
      const found = modules.findRecords(path.join(root, 'bmad-method'));
      assert.ok(!found.some((f) => f.recordFolder === 'bmad-prd'),
        'a skill manifest declares no code and must be ignored, not reported as broken');
      assert.strictEqual(
        modules.declaresModuleCode(path.join(root, 'bmad-method', 'skills', 'method', 'bmad-prd', 'bmod.toml')),
        false);
    } finally { cleanup(root); }
  });

  await test('AC2 a record with no skills list is a single-skill module', () => {
    const root = mktemp();
    try {
      const dir = writeRecord(path.join(root, 'bmad-solo'),
        '[bmod]\ncode = "solo"\nversion = "7.3.0"\n');
      const rec = modules.readModuleRecord(path.join(dir, 'bmod.toml'));
      assert.strictEqual(rec.code, 'solo');
      assert.strictEqual(rec.singleSkill, true);
      assert.deepStrictEqual(rec.members, [], 'no members to name, not an unreadable list');
    } finally { cleanup(root); }
  });

  await test('AC2 a MALFORMED skills list is still an error', () => {
    const root = mktemp();
    try {
      const dir = writeRecord(path.join(root, 'bmod-bad'),
        '[bmod]\ncode = "bad"\nversion = "1"\nskills = [oops]\n');
      assert.throws(() => modules.readModuleRecord(path.join(dir, 'bmod.toml')), /cannot read skills entry/,
        'absent and unreadable must not look alike: an unreadable list would install a module short of its members');
    } finally { cleanup(root); }
  });

  await test('AC2 a single-skill module installs its own folder as the skill', () => {
    const root = mktemp();
    try {
      buildBundle(root);
      const { modules: found } = modules.discoverModules(root);
      assert.deepStrictEqual(modules.skillsFor(found.get('founder')), ['bmad-founder-agent-advisor'],
        'the record folder IS the one skill');
      assert.deepStrictEqual(modules.skillsFor(found.get('method')),
        ['bmod-method', 'bmad-prd', 'bmad-spec'], 'the bmod- shape is unchanged');
    } finally { cleanup(root); }
  });

  // ---- AC3: both shapes discovered together, quietly ----

  await test('AC3 discovery finds both shapes and reports no problems', () => {
    const root = mktemp();
    try {
      buildBundle(root);
      const { modules: found, problems } = modules.discoverModules(root);
      assert.deepStrictEqual([...found.keys()].sort(), ['founder', 'method']);
      assert.deepStrictEqual(problems, [],
        'the skill manifest must be ignored silently, not pushed at readModuleRecord');
    } finally { cleanup(root); }
  });

  // ---- AC4: the menu comes from the bundle ----

  await test('AC4 the menu is exactly what discovery found, less the always-installed', () => {
    const found = new Map([
      ['core-tools', {}], ['method', {}], ['toolsmith', {}], ['founder', {}], ['ma-ops', {}],
    ]);
    const { choices } = wizard.moduleChoices({ modules: found });
    assert.deepStrictEqual(choices.sort(), ['founder', 'ma-ops', 'toolsmith'].sort(),
      'core-tools and method are always installed, so they are not offered');
  });

  await test('AC4 a module discovery did NOT find is not offered', () => {
    const { choices } = wizard.moduleChoices({ modules: new Map([['ma-ops', {}]]) });
    assert.ok(!choices.includes('founder'),
      'this is the whole defect: founder was offered while no record existed for it');
    assert.deepStrictEqual(choices, ['ma-ops']);
  });

  await test('AC4 a module nobody hardcoded anywhere is still offered', () => {
    const { choices } = wizard.moduleChoices({ modules: new Map([['brand-new-module', {}]]) });
    assert.deepStrictEqual(choices, ['brand-new-module'],
      'the next upstream module must appear without an ma-agents release');
  });

  // ---- AC5: labels decide nothing ----

  await test('AC5 an unlabelled module is offered under its bare code', () => {
    const { choices } = wizard.moduleChoices({ modules: new Map([['zzz-unknown', {}]]) });
    assert.deepStrictEqual(choices, ['zzz-unknown']);
    assert.deepStrictEqual(wizard.labelFor('zzz-unknown'), { title: 'zzz-unknown', description: '' },
      'no entry means a plain name, never a hidden module');
  });

  await test('AC5 a label for a code the bundle lacks adds nothing', () => {
    assert.ok(wizard.MODULE_LABELS.founder, 'founder is labelled');
    const { choices } = wizard.moduleChoices({ modules: new Map([['ma-ops', {}]]) });
    assert.deepStrictEqual(choices, ['ma-ops'],
      'the label table must not be able to put a module on the menu');
  });

  await test('AC5 every label names a real title and description', () => {
    const entries = Object.entries(wizard.MODULE_LABELS);
    assert.ok(entries.length >= 8, 'an empty table must not pass this case vacuously');
    for (const [code, l] of entries) {
      assert.ok(l.title && l.title.length, `${code} has a title`);
      assert.ok(l.description && l.description.length, `${code} has a description`);
    }
  });

  // The label table is only worth anything if it reaches the prompt. Without
  // this case, deleting the `labelFor` call in runWizard leaves every suite
  // green and every module shown by its bare code.
  await test('AC5 the title and description reach the prompt', async () => {
    const asked = [];
    await wizard.runWizard({
      modules: new Map([['core-tools', {}], ['method', {}], ['founder', {}], ['ma-ops', {}]]),
      preset: { scope: 'project', tools: ['claude-code'] },
      ask: async (q) => {
        asked.push(q);
        if (q.name === 'modules') return ['ma-ops'];
        return q.type === 'multiselect' ? [] : '';
      },
    });
    const q = asked.find((x) => x.name === 'modules');
    assert.ok(q, 'the modules question must actually be asked');
    const founder = q.choices.find((c) => c.value === 'founder');
    assert.strictEqual(founder.title, 'BMad Founder', 'the display name must reach the prompt');
    assert.match(founder.description, /venture advisory/, 'the description must reach the prompt');
    const ops = q.choices.find((c) => c.value === 'ma-ops');
    assert.strictEqual(ops.selected, true, 'a default is pre-ticked');
    assert.strictEqual(founder.selected, false, 'a non-default is not');
  });

  // AC4's headline, driven through runWizard rather than moduleChoices alone.
  // Every other case calls moduleChoices directly, so a runWizard that stopped
  // passing `modules` would not be caught by any of them.
  await test('AC4 runWizard asks for exactly the discovered modules', async () => {
    const asked = [];
    await wizard.runWizard({
      modules: new Map([['core-tools', {}], ['method', {}], ['toolsmith', {}], ['creative', {}]]),
      preset: { scope: 'project', tools: ['claude-code'] },
      ask: async (q) => { asked.push(q); return q.name === 'modules' ? ['toolsmith'] : []; },
    });
    const q = asked.find((x) => x.name === 'modules');
    assert.deepStrictEqual(q.choices.map((c) => c.value), ['toolsmith', 'creative'],
      'the menu must be the discovered set, less the always-installed');
  });

  await test('AC4 moduleChoices refuses to run without the discovered modules', () => {
    assert.throws(() => wizard.moduleChoices({}), /needs the discovered modules/,
      'an empty default would silently offer nothing');
    assert.throws(() => wizard.moduleChoices({ manifest: {} }), /needs the discovered modules/);
  });

  // ---- AC6: the offered set, and Loop's absence ----

  await test('AC6 the menu matches BMAD minus loop, in BMAD\u2019s order', () => {
    const found = new Map([
      'core-tools', 'method', 'toolsmith', 'tea', 'creative', 'founder',
      'ma-ops', 'ma-standards', 'ma-knowledge', 'ma-atlassian',
    ].map((c) => [c, {}]));
    const { choices } = wizard.moduleChoices({ modules: found });
    assert.deepStrictEqual(choices, [
      'toolsmith', 'tea', 'creative', 'founder',
      'ma-ops', 'ma-standards', 'ma-knowledge', 'ma-atlassian',
    ]);
  });

  await test('AC6 loop is not offered, because it is not bundled', () => {
    const found = new Map([['toolsmith', {}], ['ma-ops', {}]]);
    const { choices } = wizard.moduleChoices({ modules: found });
    assert.ok(!choices.includes('loop'),
      'bmad-loop is a separate upstream repository; if it ever enters the bundle that is a PO decision, not an accident');
    assert.ok(!Object.keys(wizard.MODULE_LABELS).includes('loop'));
  });

  await test('AC6 a missing conditional module is explained, not silently dropped', () => {
    const { choices, omitted } = wizard.moduleChoices({
      modules: new Map([['ma-ops', {}]]),
      manifest: { omitted: [{ name: 'cis', reason: 'bmadRef.cis is empty' }] },
    });
    assert.ok(!choices.includes('cis'));
    const cis = omitted.find((o) => o.code === 'cis');
    assert.ok(cis && /bmadRef.cis is empty/.test(cis.reason), 'the recorded reason is surfaced');
    assert.ok(omitted.find((o) => o.code === 'tea'), 'tea absent from the bundle is also explained');
  });

  await test('AC6 a conditional module that IS present is offered, not explained away', () => {
    const { choices, omitted } = wizard.moduleChoices({ modules: new Map([['tea', {}]]) });
    assert.ok(choices.includes('tea'));
    assert.ok(!omitted.some((o) => o.code === 'tea'));
  });

  // ---- a broken record must be loud, not quietly absent ----

  await test('a broken record is reported, not silently dropped from the menu', () => {
    const root = mktemp();
    try {
      const src = buildBundle(root);
      writeRecord(path.join(src, 'skills', 'ops', 'bmod-ma-ops'),
        '[bmod]\ncode = "ma-ops"\nversion = "1"\nskills = [oops]\n');
      const { modules: found, problems } = modules.discoverModules(root);
      assert.ok(!found.has('ma-ops'), 'an unreadable record yields no module');
      assert.strictEqual(problems.length, 1, 'and it MUST produce a problem to report');
      assert.match(problems[0], /cannot read skills entry/);
      // ma-ops is a DEFAULT module. If the caller discards `problems`, an
      // interactive install drops it from the menu, never pre-ticks it, and
      // reports success having installed less than it was asked for — while
      // `--yes` on the same bundle fails loudly. That divergence is the bug.
      assert.ok(answersMod.DEFAULT_MODULES.includes('ma-ops'),
        'this case is only interesting because ma-ops is a default');
    } finally { cleanup(root); }
  });

  await test('a conditional module that is broken is not called missing', () => {
    const { omitted } = wizard.moduleChoices({
      modules: new Map([['ma-ops', {}]]),
      moduleProblems: ['/b/skills/tea/bmod-tea/bmod.toml: cannot read skills entry "x"'],
    });
    const tea = omitted.find((o) => o.code === 'tea');
    assert.match(tea.reason, /could not be read/,
      'tea IS carried; saying it is not sends the user after the wrong problem');
    assert.ok(!/not carried by this bundle/.test(tea.reason));
  });

  // ---- the real bundle, not a fixture ----
  //
  // Every other case builds a synthetic tree. This one reads what we actually
  // ship, because the defect was precisely that our model of upstream's layout
  // and upstream's real layout had diverged, and no fixture could have caught
  // it. When Epic 41 re-pins to a newer BMAD, this is the case that fails.

  await test('the real bundle yields founder and creative, with no problems', function () {
    const bundleDir = path.join(__dirname, '..', 'bundle');
    if (!fs.existsSync(path.join(bundleDir, 'manifest.json'))) {
      console.log('    (skipped: no built bundle in this tree)');
      return;
    }
    const { modules: found, problems } = modules.discoverModules(bundleDir);
    assert.deepStrictEqual(problems, [], 'a shipped bundle must have no unreadable records');
    for (const code of ['founder', 'creative']) {
      assert.ok(found.has(code), `${code} must be discoverable in the bundle we ship`);
      assert.strictEqual(found.get(code).singleSkill, true,
        `${code} is a single-skill module upstream; if this fails, upstream changed shape`);
    }
    // and the two-level shape still works alongside it
    assert.ok(found.get('ma-ops').members.length > 1, 'ma-ops still lists its members');
    const { choices } = wizard.moduleChoices({ modules: found });
    for (const code of ['founder', 'creative']) {
      assert.ok(choices.includes(code), `${code} must be offered from the real bundle`);
    }
    assert.ok(!choices.includes('loop'), 'loop is not bundled, so it cannot be offered');
  });

  // ---- AC7: the PO's exact failure, driven end to end ----

  await test('AC7 selecting a single-skill module no longer kills the install', async () => {
    const root = mktemp();
    try {
      buildBundle(root);
      const { modules: found } = modules.discoverModules(root);
      // This is the line that threw: sequence.js resolves each answer against
      // the discovered map and throws `the bundle carries no module <code>`.
      const selected = [];
      for (const code of ['method', 'founder']) {
        const m = found.get(code);
        assert.ok(m, `the bundle carries no module ${code}; nothing was written`);
        selected.push(m);
      }
      assert.deepStrictEqual(selected.map((m) => m.code), ['method', 'founder']);
      assert.deepStrictEqual(
        selected.flatMap((m) => modules.skillsFor(m)),
        ['bmod-method', 'bmad-prd', 'bmad-spec', 'bmad-founder-agent-advisor']);
    } finally { cleanup(root); }
  });

  // The first version of this story offered a discovered module and then let
  // `validateAnswers` refuse it from a hardcoded KNOWN_MODULES — the `founder`
  // dead end moved one layer down, with a message claiming the bundle could
  // not install something it carries. The bundle has to be the authority.
  await test('AC4 a discovered module is never refused by the known-modules list', () => {
    const discovered = new Map([['core-tools', {}], ['method', {}], ['loop', {}]]);
    const { choices } = wizard.moduleChoices({ modules: discovered });
    assert.ok(choices.includes('loop'), 'precondition: the menu offers it');
    const answers = answersMod.normalizeAnswers({ modules: ['core-tools', 'method', 'loop'] });
    const problems = answersMod.validateAnswers(answers, { knownModules: discovered });
    assert.deepStrictEqual(problems, [],
      'what the wizard offers, validation must accept: anything else is the same dead end');
  });

  await test('AC4 a module the bundle does NOT carry is still refused, by name', () => {
    const discovered = new Map([['core-tools', {}], ['method', {}], ['ma-ops', {}]]);
    const answers = answersMod.normalizeAnswers({ modules: ['core-tools', 'method', 'banana'] });
    const problems = answersMod.validateAnswers(answers, { knownModules: discovered });
    assert.strictEqual(problems.length, 1);
    assert.match(problems[0], /banana is not a module this bundle carries/);
    assert.match(problems[0], /core-tools, ma-ops, method/, 'and it says what IS available');
  });

  await test('AC4 with no bundle in hand, the fallback list still catches a typo', () => {
    const answers = answersMod.normalizeAnswers({ modules: ['core-tools', 'method', 'banana'] });
    const problems = answersMod.validateAnswers(answers);
    assert.strictEqual(problems.length, 1, 'a caller with no bundle keeps the typo check');
    assert.match(problems[0], /banana is not a module/);
  });

  await test('AC7 --modules founder and --modules creative pass flag validation', () => {
    for (const code of ['founder', 'creative']) {
      const norm = answersMod.normalizeAnswers({ modules: [code] });
      assert.ok(norm.modules.includes(code), `${code} must survive normalizeAnswers`);
      const problems = answersMod.validateAnswers(norm);
      assert.deepStrictEqual(problems.filter((p) => p.includes(code)), [],
        `${code} must not be refused as an unknown module`);
    }
  });

  // ---- AC8: nothing above changed what --yes installs ----

  await test('AC8 the defaults are untouched', () => {
    assert.deepStrictEqual([...answersMod.DEFAULT_MODULES],
      ['core-tools', 'method', 'ma-ops', 'ma-standards']);
    for (const code of ['founder', 'creative']) {
      assert.ok(!answersMod.DEFAULT_MODULES.includes(code),
        `${code} is offered, never pre-ticked: --yes must gain nothing`);
    }
  });

  await test('AC8 the picker pre-ticks exactly the defaults', () => {
    const found = new Map(['core-tools', 'method', 'toolsmith', 'founder', 'ma-ops', 'ma-standards']
      .map((c) => [c, {}]));
    const { choices } = wizard.moduleChoices({ modules: found });
    const ticked = choices.filter((c) => answersMod.DEFAULT_MODULES.includes(c));
    assert.deepStrictEqual(ticked, ['ma-ops', 'ma-standards']);
  });

  console.log(`\n ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
})();
