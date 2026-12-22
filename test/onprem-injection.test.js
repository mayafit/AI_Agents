#!/usr/bin/env node
/**
 * Story 21.9 — End-to-end NFR44/NFR46 integration tests.
 *
 * Story 39.16 removed cases (d) and (e). Both tested `.roomodes`: the
 * slug-collision merge and NFR47's fileRegex matrix. `.roomodes` was stamped
 * by `roo-code` alone (its `extraInstructionTemplates`), and retiring the tool
 * retired the file with it, so there is no longer a writer for either case to
 * exercise. The NFR44/NFR46 cases that remain never needed roo-code: they are
 * about the instruction block, and `claude-code` carries that.
 *
 * AC coverage:
 *   (a)  NFR44  — standard profile: no /no_think, str_replace_editor, ~/.claude/ anywhere
 *   (b)  NFR44  — on-prem profile: the three literals ARE present in instruction files
 *   (c)  NFR46  — two consecutive on-prem installs → byte-identical marker-block content
 *   (f)  AC #6  — profile round-trip: standard → on-prem → standard CLAUDE.md identical
 *   (g)  persona — on-prem: bmm-pm critical_actions[0] contains /no_think (applyPersonaPhasePrefix)
 *   (h)  docs   — vllm deployment doc NOT stamped into target projects
 */
'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const os = require('os');

let passed = 0;
let failed = 0;
const errors = [];

async function test(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
    passed++;
  } catch (err) {
    console.error(`  \u2717 ${name}: ${err.stack || err.message}`);
    failed++;
    errors.push({ name, error: err.message });
  }
}

// ── Imports ──────────────────────────────────────────────────────────────────
const {
  _testUpdateAgentInstructions: updateAgentInstructions,
  composeInstructionBlock,
} = require('../lib/installer');
const { setProfile, getProfile } = require('../lib/profile');
const { applyPersonaPhasePrefix } = require('../lib/bmad');
const agents = require('../lib/agents');

// ── Helpers ───────────────────────────────────────────────────────────────────
function mktemp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ma-agents-21-9-'));
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
}

/** Extract the MA-AGENTS-START…MA-AGENTS-END block (inclusive) from text. */
function extractMarkerBlock(text) {
  const start = text.indexOf('<!-- MA-AGENTS-START -->');
  const end = text.indexOf('<!-- MA-AGENTS-END -->');
  if (start < 0 || end < 0) return null;
  return text.slice(start, end + '<!-- MA-AGENTS-END -->'.length);
}

/**
 * Run a minimal install: inject the claude-code instruction block.
 *
 * This used to also install `roo-code` for its `.roomodes` template. Story
 * 39.16 retired that tool, and it was the only declarer of the
 * `yaml-customModes` merger, so there is no `.roomodes` left to produce.
 * (`opencode` still declares `extraInstructionTemplates` for `AGENTS.md`
 * under the `markdown-markers` merger; that path is covered by
 * test/onprem-layer.test.js and test/instruction-block-git.test.js, and the
 * cases here only ever asserted `CLAUDE.md`.)
 * cwd is temporarily changed to projectRoot so relative-path resolution inside
 * installer helpers stays consistent with the real CLI invocation.
 */
async function runMinimalInstall(projectRoot, opts = {}) {
  const cwdOriginal = process.cwd();
  process.chdir(projectRoot);
  try {
    const claudeAgent = agents.getAgent('claude-code');
    if (claudeAgent) {
      await updateAgentInstructions(claudeAgent, projectRoot, opts);
    }
  } finally {
    process.chdir(cwdOriginal);
  }
}

// ── Test cases ────────────────────────────────────────────────────────────────

console.log('\n story 21.9 — end-to-end NFR44/NFR46/NFR47 integration tests\n');

async function runAll() {
  // ── (a) Standard profile: no on-prem strings ─────────────────────────────

  await test('standard profile: generated files contain no /no_think, str_replace_editor, or ~/.claude/', async () => {
    const dir = mktemp();
    try {
      // Standard is the default — no setProfile call needed (--yes resolves to standard)
      setProfile(dir, 'standard');
      await runMinimalInstall(dir, { yesMode: true });

      const claudeMd = path.join(dir, '.claude', 'CLAUDE.md');
      assert.ok(fs.existsSync(claudeMd), 'CLAUDE.md must be created by standard install');
      const content = fs.readFileSync(claudeMd, 'utf-8');

      assert.ok(!content.includes('/no_think'), 'CLAUDE.md must not contain /no_think in standard profile (NFR44)');
      assert.ok(!content.includes('str_replace_editor'), 'CLAUDE.md must not contain str_replace_editor in standard profile (NFR44)');
      assert.ok(!content.includes('~/.claude/'), 'CLAUDE.md must not contain ~/.claude/ in standard profile (NFR44)');
    } finally { cleanup(dir); }
  });

  // ── (b) On-prem profile: expected on-prem strings present ─────────────────

  await test('on-prem profile: instruction files contain on-prem guardrail strings', async () => {
    const dir = mktemp();
    try {
      setProfile(dir, 'on-prem');
      await runMinimalInstall(dir, { yesMode: true });

      const claudeMd = path.join(dir, '.claude', 'CLAUDE.md');
      assert.ok(fs.existsSync(claudeMd), 'CLAUDE.md must be created by on-prem install');
      const content = fs.readFileSync(claudeMd, 'utf-8');

      assert.ok(content.includes('/no_think'), 'CLAUDE.md must contain /no_think in on-prem profile');
      assert.ok(content.includes('str_replace_editor'), 'CLAUDE.md must contain str_replace_editor in on-prem profile');
      assert.ok(content.includes('~/.claude/'), 'CLAUDE.md must contain ~/.claude/ prohibition in on-prem profile');
    } finally { cleanup(dir); }
  });

  // ── (c) NFR46: Idempotency — two consecutive installs produce byte-identical marker blocks ──

  await test('NFR46: two consecutive installs with same profile produce byte-identical marker-block content', async () => {
    const dir = mktemp();
    try {
      setProfile(dir, 'on-prem');
      await runMinimalInstall(dir, { yesMode: true });

      const claudeMd = path.join(dir, '.claude', 'CLAUDE.md');
      assert.ok(fs.existsSync(claudeMd), 'CLAUDE.md created on first install');
      const content1 = fs.readFileSync(claudeMd, 'utf-8');
      const block1 = extractMarkerBlock(content1);
      assert.ok(block1 !== null, 'marker block must be present after first install');

      // Second install
      await runMinimalInstall(dir, { yesMode: true });
      const content2 = fs.readFileSync(claudeMd, 'utf-8');
      const block2 = extractMarkerBlock(content2);
      assert.ok(block2 !== null, 'marker block must be present after second install');

      assert.strictEqual(block2, block1, 'marker-block content must be byte-identical across two consecutive installs (NFR46)');

    } finally { cleanup(dir); }
  });

  // ── (f) AC #6: Profile switch round-trip ─────────────────────────────────

  await test('AC #6 profile round-trip: standard → on-prem → standard produces byte-identical first and last CLAUDE.md', async () => {
    const dir = mktemp();
    try {
      // Install 1: standard profile
      setProfile(dir, 'standard');
      await runMinimalInstall(dir, { yesMode: true });
      const claudeMd = path.join(dir, '.claude', 'CLAUDE.md');
      assert.ok(fs.existsSync(claudeMd), 'CLAUDE.md must exist after first install');
      const content1 = fs.readFileSync(claudeMd, 'utf-8');

      // Install 2: switch to on-prem
      setProfile(dir, 'on-prem');
      assert.strictEqual(getProfile(dir), 'on-prem', 'profile must be persisted as on-prem');
      await runMinimalInstall(dir, { yesMode: true });
      const content2 = fs.readFileSync(claudeMd, 'utf-8');
      assert.ok(content2.includes('/no_think'), 'on-prem install must stamp /no_think into CLAUDE.md');

      // Install 3: switch back to standard
      setProfile(dir, 'standard');
      assert.strictEqual(getProfile(dir), 'standard', 'profile must be restored to standard');
      await runMinimalInstall(dir, { yesMode: true });
      const content3 = fs.readFileSync(claudeMd, 'utf-8');

      // Install 1 and Install 3 must be byte-identical
      assert.strictEqual(
        content3,
        content1,
        'standard reinstall after on-prem must produce byte-identical CLAUDE.md to original standard install'
      );

      // Install 2 must have contained on-prem content
      assert.ok(!content3.includes('/no_think'), 'final standard install must not contain /no_think');
    } finally { cleanup(dir); }
  });

  // ── (g) On-prem persona: planning persona has /no_think prefix in critical_actions ──

  await test('on-prem install: planning persona has /no_think prefix in critical_actions[0]', async () => {
    const dir = mktemp();
    try {
      const CUSTOMIZE_SOURCE = path.join(__dirname, '..', 'lib', 'bmad-customize');
      const jsYaml = require('js-yaml');

      // Copy all customize yaml files into a temp "deployed" dir, simulating post-BMAD deploy
      const deployedDir = path.join(dir, '_config');
      fs.mkdirSync(deployedDir, { recursive: true });
      const files = fs.readdirSync(CUSTOMIZE_SOURCE).filter(f => f.endsWith('.customize.yaml'));
      assert.ok(files.length > 0, 'bmad-customize directory must contain at least one .customize.yaml file');
      for (const file of files) {
        fs.copyFileSync(path.join(CUSTOMIZE_SOURCE, file), path.join(deployedDir, file));
      }

      // Apply the on-prem phase prefix
      await applyPersonaPhasePrefix(CUSTOMIZE_SOURCE, deployedDir, 'on-prem');

      // Verify bmm-pm: planning persona — critical_actions[0] must contain /no_think
      const pmPath = path.join(deployedDir, 'bmm-pm.customize.yaml');
      assert.ok(fs.existsSync(pmPath), 'bmm-pm.customize.yaml must exist in deployed dir');
      const pmDoc = jsYaml.load(fs.readFileSync(pmPath, 'utf-8'));
      assert.ok(Array.isArray(pmDoc.critical_actions) && pmDoc.critical_actions.length > 0,
        'bmm-pm critical_actions must be non-empty after on-prem deploy');
      assert.ok(
        pmDoc.critical_actions[0].includes('/no_think'),
        `bmm-pm critical_actions[0] must contain /no_think in on-prem profile; got: ${pmDoc.critical_actions[0]}`
      );

      // On-prem deployment must strip the phase: and on_prem_phase_prefix: keys
      assert.ok(!Object.prototype.hasOwnProperty.call(pmDoc, 'phase'),
        'deployed bmm-pm must not contain phase: key (AC #8 Story 21.7)');
      assert.ok(!Object.prototype.hasOwnProperty.call(pmDoc, 'on_prem_phase_prefix'),
        'deployed bmm-pm must not contain on_prem_phase_prefix: key (AC #8 Story 21.7)');
    } finally { cleanup(dir); }
  });

  // ── (h) Installer non-regression: vllm deployment doc not stamped ─────────

  await test('vllm deployment doc is not stamped into target projects', async () => {
    const dir = mktemp();
    try {
      setProfile(dir, 'standard');
      await runMinimalInstall(dir, { yesMode: true });

      // Walk the entire temp dir and look for vllm artefacts
      function walkDir(dirPath) {
        const entries = [];
        const items = fs.readdirSync(dirPath);
        for (const item of items) {
          const full = path.join(dirPath, item);
          const stat = fs.statSync(full);
          if (stat.isDirectory()) {
            entries.push(...walkDir(full));
          } else {
            entries.push(full);
          }
        }
        return entries;
      }

      const allFiles = walkDir(dir);

      // No file matching *vllm-nemotron* should exist anywhere in the project
      const vllmFiles = allFiles.filter(f => path.basename(f).includes('vllm-nemotron'));
      assert.strictEqual(vllmFiles.length, 0,
        `vllm-nemotron docs must not be stamped into target projects; found: ${vllmFiles.join(', ')}`);

      // No file should contain 'vllm serve' content
      for (const filePath of allFiles) {
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          assert.ok(
            !content.includes('vllm serve'),
            `File ${path.relative(dir, filePath)} must not contain "vllm serve" command`
          );
        } catch {
          // binary files — skip
        }
      }
    } finally { cleanup(dir); }
  });

  // ── Summary ───────────────────────────────────────────────────────────────

  console.log(`\n  ${passed} passed, ${failed} failed\n`);
  if (failed > 0) {
    errors.forEach(e => console.error(`  \u2717 ${e.name}: ${e.error}`));
    process.exit(1);
  }
}

runAll().catch(err => {
  console.error('Unhandled error in test harness:', err);
  process.exit(1);
});
