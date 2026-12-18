'use strict';
/**
 * Story 39.12 — a 4.x package installs 4.x.
 *
 * A PO ran `npx ma-agents@4.0.0-beta.3`, got the 3.x repo-layout wizard, and
 * was asked which backend holds his requirements store and whether he wanted
 * Confluence. None of that belongs to the 4.x line. With no subcommand the CLI
 * fell through to `interactiveMode()`, the 3.x menu.
 *
 * These checks are deliberately split:
 *
 *   - STATIC, over the dispatch source, because that is where the defect was:
 *     one `default:` arm pointing at the wrong function. A behavioural test
 *     alone cannot tell "the 3.x menu is unreachable" from "the 3.x menu
 *     happened not to print on this input".
 *   - BEHAVIOURAL, spawning the real CLI, because a dispatch that reads right
 *     and routes wrong is exactly the failure a source check cannot see.
 *
 * Each static check carries a mutant. An assertion about an ABSENCE - no 3.x
 * question is reachable - passes just as happily when it has stopped looking,
 * and that failure has now cost this project seven times.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const CLI = path.join(repoRoot, 'bin', 'cli.js');
const source = fs.readFileSync(CLI, 'utf8');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.log(`  ✗ ${name}: ${err.message}`); failed++; }
}

console.log('\nStory 39.12: the bare commands are the 4.x commands');

/** The dispatch block: the `switch (command)` that routes top-level argv. */
function dispatchBlock(text = source) {
  const start = text.indexOf('switch (command) {');
  assert.ok(start > 0, 'could not find the top-level dispatch');
  // Walk braces so a nested switch cannot truncate the block.
  let depth = 0;
  for (let i = text.indexOf('{', start); i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  throw new Error('unbalanced braces in the dispatch');
}

/** The body of one `case` arm, up to its `break`. */
function armOf(block, label) {
  const m = new RegExp(`case '${label}':([\\s\\S]*?)break;`).exec(block);
  return m ? m[1] : null;
}

// ─── AC1 / AC2: the bare commands route to 4.x ───────────────────────────────

test('AC1 no subcommand runs the 4.x install, not the 3.x menu', () => {
  const block = dispatchBlock();
  const dflt = /default:([\s\S]*?)break;/.exec(block);
  assert.ok(dflt, 'the dispatch has no default arm');
  assert.match(dflt[1], /handleV7\(/, `the default arm does not call handleV7:\n${dflt[1]}`);
  assert.ok(!/interactiveMode\s*\(/.test(dflt[1]),
    'the default arm still calls interactiveMode() - this is the exact defect Story 39.12 fixes');
});

test('AC2 install, update, status and uninstall route to the 4.x handlers', () => {
  const block = dispatchBlock();
  for (const cmd of ['install', 'update', 'status', 'uninstall']) {
    const arm = armOf(block, cmd);
    assert.ok(arm !== null, `no dispatch arm for '${cmd}'`);
    assert.match(arm, /handleV7\(/, `'${cmd}' does not route to the 4.x handler:\n${arm}`);
  }
});

test('AC2 the 3.x handlers are unreachable from the dispatch', () => {
  const block = dispatchBlock();
  for (const fn of ['handleInstall', 'showStatus', 'handleUninstall', 'interactiveMode']) {
    assert.ok(!new RegExp(`${fn}\\s*\\(`).test(block),
      `${fn}() is still reachable from the dispatch; a 4.x package must not run the 3.x installer`);
  }
});

test('MUTANT a default arm that calls interactiveMode is caught', () => {
  // Mutate the DISPATCH BLOCK, not the file: `default:` appears in other
  // switches, so a file-wide replace silently mutates the wrong one and the
  // mutant passes while proving nothing. (It did, on the first run.)
  const block = dispatchBlock();
  const mutated = block.replace(
    /default:[\s\S]*?break;/,
    'default:\n      await interactiveMode();\n      break;'
  );
  assert.notStrictEqual(mutated, block, 'the mutation did not apply to the dispatch block');

  // The AC1 assertion, run against the mutant, must now fail.
  const dflt = /default:([\s\S]*?)break;/.exec(mutated);
  assert.ok(dflt, 'the mutated block has no default arm');
  assert.ok(/interactiveMode\s*\(/.test(dflt[1]),
    'the mutant was not detectable - the AC1 assertion would not catch a regression');

  // And the AC2 reachability assertion must catch it too.
  assert.ok(/interactiveMode\s*\(/.test(mutated),
    'the unreachability check would not notice interactiveMode returning to the dispatch');
});

// ─── AC3: `v7 <cmd>` is an alias, not a copy ─────────────────────────────────

test('AC3 `v7` dispatches through the same handler as the bare commands', () => {
  const block = dispatchBlock();
  const v7 = armOf(block, 'v7');
  assert.ok(v7 !== null, "no dispatch arm for 'v7'");
  assert.match(v7, /handleV7\(/, 'the v7 arm must call the same handler the bare commands do');
  // One definition of the flow. Two would drift.
  assert.strictEqual((source.match(/async function handleV7\b/g) || []).length, 1,
    'handleV7 is defined more than once; `v7 install` and `install` would be able to diverge');
});

// ─── AC4: no 3.x repo-layout question is reachable ───────────────────────────

/** The questions the PO was asked, and must never be asked by a 4.x entry point. */
const THREE_X_QUESTIONS = Object.freeze([
  'Which backend holds your',
  'Where is your',
  'Bind this project now',
]);

test('AC4 no 4.x entry point can reach a 3.x repo-layout question', () => {
  const block = dispatchBlock();
  for (const q of THREE_X_QUESTIONS) {
    assert.ok(!block.includes(q), `the dispatch itself asks "${q}"`);
  }
  // The questions still EXIST (they are 3.x's, not deleted) - they are simply
  // not reachable from the dispatch. Asserting they exist keeps this test
  // honest: if someone deletes them, this check would start passing for the
  // wrong reason and would no longer be testing reachability at all.
  assert.ok(source.includes('Which backend holds your'),
    'the 3.x questions are gone from the source; this test is no longer checking reachability (see Story 39.5 - deletion is its job, and this file must be revisited then)');
});

// ─── AC6: the guarantee the retired 3.x cases used to hold ──────────────────

test('AC6 the 4.x upgrade preserves a 3.x project\'s layout files', () => {
  // `project-layout-two-store-round-trip`'s four B-1 cases proved that running
  // `install` did not clobber a committed binding. On main `install` is now
  // the 4.x install, so those cases were retired - and the guarantee has to
  // land somewhere, or Story 39.12 quietly removed it.
  //
  // The 4.x equivalent: the upgrade's strip set must not contain the layout
  // files. Checked against the real exported constants, not a copy.
  const legacy = require('../lib/v7-install/legacy-3x');
  const stripped = [...legacy.LEGACY_BOOKKEEPING, ...legacy.LEGACY_INSTRUCTION_FILES]
    .map((f) => String(f).replace(/\\/g, '/').split('/').pop());

  for (const keep of ['config.yaml', 'config.toml', 'project-layout.yaml']) {
    assert.ok(!stripped.includes(keep),
      `the 4.x upgrade strips ${keep}; a 3.x project's committed binding would be destroyed`);
  }
  // The set is non-empty and does strip what it should, so the check above is
  // not passing because the list is empty.
  assert.ok(stripped.includes('AGENTS.md'),
    'the strip set no longer contains AGENTS.md; this assertion is no longer testing anything');
});

// ─── behavioural: spawn the real CLI ─────────────────────────────────────────

function runCli(argv) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-12-'));
  try {
    const r = spawnSync(process.execPath, [CLI, ...argv], {
      cwd: dir, encoding: 'utf8', timeout: 60000, shell: false, windowsHide: true,
      input: '', env: { ...process.env, CI: '1' },
    });
    return `${r.stdout || ''}\n${r.stderr || ''}`;
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
  }
}

for (const argv of [[], ['install'], ['status']]) {
  const label = argv.length ? `\`${argv.join(' ')}\`` : 'no subcommand';
  test(`AC4 ${label} never prints a 3.x repo-layout question`, () => {
    const out = runCli(argv);
    for (const q of THREE_X_QUESTIONS) {
      assert.ok(!out.includes(q),
        `${label} asked a 3.x question ("${q}"):\n${out.slice(0, 600)}`);
    }
    assert.ok(!/Select BMAD Method Agents|Install all available skills/.test(out),
      `${label} reached the 3.x interactive menu:\n${out.slice(0, 600)}`);
  });
}

test('AC1 a mistyped command is refused, not folded into an install', () => {
  // The first cut of the default arm sliced the unknown token off and
  // installed anyway, so `ma-agents frobnicate` silently started an install
  // the user never asked for. On a machine with a bundle that writes files.
  // Same class as accepting a 3.x `--agent` and ignoring it: never act on a
  // command you did not understand.
  const out = runCli(['frobnicate']);
  assert.match(out, /Unknown command: frobnicate/,
    `a mistyped command was not refused by name:\n${out.slice(0, 400)}`);
  // Match on what the INSTALLER prints, not on the word "bundle" - the
  // refusal lists `bundle` as a command, so the first version of this check
  // matched its own output and failed a correct refusal.
  assert.ok(!/cannot read the bundle|bundle verified|Installed\.|python 3\.11:/.test(out),
    `a mistyped command still reached the installer:\n${out.slice(0, 400)}`);
});

test('AC1 the refusal lists the real commands, and they all dispatch', () => {
  const out = runCli(['frobnicate']);
  const listed = (/Commands: ([^\n]+)/.exec(out) || [, ''])[1]
    .split(',').map((c) => c.trim()).filter(Boolean);
  assert.ok(listed.length >= 6, `the refusal lists no usable command set:\n${out}`);
  // A list that names a command the dispatch does not handle would send the
  // user straight back to this same error.
  const block = dispatchBlock();
  for (const c of listed) {
    assert.ok(new RegExp(`case '${c}':`).test(block),
      `the refusal offers '${c}', but the dispatch has no arm for it`);
  }
});

console.log(`\nStory 39.12 bare commands: ${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
