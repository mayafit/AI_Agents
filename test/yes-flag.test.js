#!/usr/bin/env node
/**
 * Tests for --yes flag and --agent flag implementation
 * Story 1.1: Add --yes Flag for Non-Interactive Skill Installation
 *
 * Task 6.1: Unit test parseFlags() with --yes variants
 * Task 6.2: Verify installWizard() never calls prompts when yesFlag=true
 * Task 6.3: Verify installSkill() skips prompts and defaults to 'update'
 * Task 6.4: Integration test --yes with piped stdin
 * Task 6.5: Integration test --yes --agent invalid-agent-name
 */
'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const CLI_PATH = path.join(__dirname, '..', 'bin', 'cli.js');

let passed = 0;
let failed = 0;
const errors = [];

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}: ${err.message}`);
    failed++;
    errors.push({ name, error: err.message });
  }
}

// ─── Require cli.js module (must not auto-run main()) ─────────────────────────
let parseFlags;
try {
  ({ parseFlags } = require('../bin/cli.js'));
  if (typeof parseFlags !== 'function') {
    throw new Error('parseFlags is not exported from cli.js');
  }
} catch (e) {
  console.error('\n  FATAL: Cannot load parseFlags from cli.js');
  console.error(' ', e.message);
  console.error('  Make sure cli.js exports { parseFlags } and has require.main guard\n');
  process.exit(1);
}

// ─── Task 6.1: Unit tests — parseFlags() ──────────────────────────────────────
console.log('\nTask 6.1 — Unit tests: parseFlags()');

test('--yes sets yesFlag=true, filtered from positional', () => {
  const result = parseFlags(['--yes']);
  assert.strictEqual(result.yesFlag, true, 'yesFlag should be true');
  assert.strictEqual(result.forceFlag, false, 'forceFlag should be false');
  assert.deepStrictEqual(result.positional, [], 'positional should be empty');
});

test('--yes --force sets both yesFlag and forceFlag', () => {
  const result = parseFlags(['--yes', '--force']);
  assert.strictEqual(result.yesFlag, true, 'yesFlag should be true');
  assert.strictEqual(result.forceFlag, true, 'forceFlag should be true');
  assert.deepStrictEqual(result.positional, [], 'positional should be empty');
});

test('--yes --agent claude-code sets agentFlag, filtered from positional', () => {
  const result = parseFlags(['--yes', '--agent', 'claude-code']);
  assert.strictEqual(result.yesFlag, true, 'yesFlag should be true');
  assert.strictEqual(result.agentFlag, 'claude-code', 'agentFlag should be claude-code');
  assert.deepStrictEqual(result.positional, [], 'positional should not contain --agent args');
});

test('--yes with extra positional args — only --yes is filtered', () => {
  const result = parseFlags(['skill-id', '--yes', 'claude-code']);
  assert.strictEqual(result.yesFlag, true, 'yesFlag should be true');
  assert.deepStrictEqual(result.positional, ['skill-id', 'claude-code']);
});

test('--global and --yes both set, scope=global', () => {
  const result = parseFlags(['--global', '--yes']);
  assert.strictEqual(result.globalFlag, true, 'globalFlag should be true');
  assert.strictEqual(result.yesFlag, true, 'yesFlag should be true');
  assert.strictEqual(result.scope, 'global', 'scope should be global');
});

// ─── Task 6.1 — integration: --agent with missing name exits 1 ────────────────
console.log('\nTask 6.1 — Integration: --agent with missing name');

test('--agent (missing name) exits 1 with error message', () => {
  const result = spawnSync(process.execPath, [CLI_PATH, 'install', '--agent'], {
    timeout: 5000,
    encoding: 'utf-8',
    input: '',
    stdio: ['pipe', 'pipe', 'pipe']
  });
  assert.strictEqual(result.status, 1, `Expected exit code 1, got ${result.status}`);
  const output = (result.stderr || '') + (result.stdout || '');
  // Story 39.12: `install` is the 4.x command now, and 4.x has no `--agent`
  // (it takes `--tools`). The property worth keeping is the one this test was
  // always about: a bad flag fails loudly instead of being ignored. For a user
  // with 3.x muscle memory that means `--agent` must be REJECTED BY NAME and
  // the valid flags listed - silently ignoring it would start an install they
  // did not ask for.
  assert.ok(
    output.includes('--agent'),
    `the error does not name the rejected flag, so a 3.x habit fails silently:\n${output}`
  );
  assert.ok(
    /--tools/.test(output),
    `the error does not point at --tools, the 4.x replacement:\n${output}`
  );
});

// ─── Task 6.5 — integration: --yes --agent invalid-agent-name exits 1 ─────────
console.log('\nTask 6.5 — Integration: --yes --agent invalid-agent-name');

test('--yes --agent invalid-agent-name exits 1 with error', () => {
  const result = spawnSync(process.execPath, [CLI_PATH, 'install', '--yes', '--agent', 'invalid-agent-xyz'], {
    timeout: 5000,
    encoding: 'utf-8',
    input: '',
    stdio: ['pipe', 'pipe', 'pipe']
  });
  assert.strictEqual(result.status, 1, `Expected exit code 1, got ${result.status}. stdout: ${result.stdout}`);
  const output = (result.stderr || '') + (result.stdout || '');
  // Story 39.12: same reasoning. 4.x rejects the FLAG before it ever looks at
  // the value, so the agent name no longer appears - what must appear is the
  // flag and the replacement.
  assert.ok(
    output.includes('--agent'),
    `the error does not name the rejected flag:\n${output}`
  );
  assert.ok(
    /--tools/.test(output),
    `the error does not point at --tools, the 4.x replacement:\n${output}`
  );
});

// ─── Task 6.3 — installSkill batchState pre-set with yes=true ─────────────────
console.log('\nTask 6.3 — Unit test: installSkill batchState pre-set with yes=true');

async function testInstallSkillBatchState() {
  const { installSkill } = require('../lib/installer');
  assert.ok(typeof installSkill === 'function', 'installSkill must be exported');

  const batchState = {};
  const opts = { yes: true, batchState };
  // Call with empty agentIds to short-circuit quickly (no pathGroups to iterate)
  // installSkill will throw because skill not found, but batchState.globalAction is
  // set synchronously at the top before any await.
  await installSkill('nonexistent-skill-xxx', [], '', 'project', opts).catch(() => {});
  assert.strictEqual(
    batchState.globalAction,
    'update',
    'batchState.globalAction should be pre-set to "update" when yes=true'
  );
}

testInstallSkillBatchState()
  .then(() => {
    console.log('  ✓ installSkill pre-sets batchState.globalAction="update" when yes=true');
    passed++;
  })
  .catch(err => {
    console.error(`  ✗ installSkill pre-sets batchState.globalAction="update" when yes=true: ${err.message}`);
    failed++;
    errors.push({ name: 'installSkill batchState pre-set', error: err.message });
  })
  .finally(() => {
    // Print summary only after all async tests complete
    console.log(`\n${passed} passed, ${failed} failed`);
    if (errors.length > 0) {
      console.log('\nFailed tests:');
      errors.forEach(e => console.log(`  - ${e.name}: ${e.error}`));
    }
    if (failed > 0) process.exit(1);
  });

// ─── Task 6.4 — Integration: --yes with piped stdin (no interactive reads) ────
console.log('\nTask 6.4 — Integration: --yes with piped stdin');

test('--yes never waits for a prompt on piped stdin', () => {
  // Story 39.12. Two things changed here, both deliberate.
  //
  // 1. cwd is a TEMP DIRECTORY, not the repository. This test used to run a
  //    real install into the project root - "performs actual skill
  //    installation in the current project directory" - which left the working
  //    tree dirty and made later tests depend on the leftovers. A test should
  //    not mutate the repo it is testing.
  //
  // 2. The assertion is no longer `exit 0`. `install` is the 4.x command now,
  //    and without a bundle present it exits non-zero BY DESIGN. Exit 0 was
  //    never the property this test existed for - the comment said so: it
  //    "verifies that the process exits without hanging on interactive
  //    prompts". That property is asserted directly below, and it is the one
  //    that would actually break CI if it regressed, because a prompt on
  //    piped stdin hangs the runner until the timeout.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-yes-flag-'));
  let result;
  try {
    result = spawnSync(process.execPath, [CLI_PATH, 'install', '--yes'], {
      timeout: 600000, // 10 min — a real install copies hundreds of files; CI can be slow
      encoding: 'utf-8',
      input: '',
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: tmp
    });
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
  }

  // A timeout is THE failure this test exists to catch, so it is a failure -
  // not a skip. The old code skipped on `status === null`, which is exactly
  // the signal that `--yes` sat waiting for input: it would have reported
  // success on the one run where the behaviour had actually broken.
  assert.notStrictEqual(
    result.status,
    null,
    `\`install --yes\` did not exit (signal ${result.signal}); on piped stdin that means it waited for a prompt.\n` +
    `stdout: ${result.stdout}\nstderr: ${result.stderr}`
  );
  // Verify no interactive prompt was triggered (would hang otherwise)
  assert.ok(result.stdout !== null, 'Should have stdout output');
});

// ─── Summary (printed after async tests complete, see .finally() above) ──────
