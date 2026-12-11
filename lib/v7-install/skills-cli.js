'use strict';
/**
 * Steps 3 and 4 of the install sequence: the bundled Skills CLI (Story 39.2
 * AC5, FR283).
 *
 * The CLI is COPIED into the install scope and run from there with `node`,
 * never fetched and never run through `npx`: the whole point of the bundle is
 * that an install needs no network, and `npx` would reach for one.
 *
 * Three details are load-bearing and each has a specific failure behind it:
 *
 *   - **Every skill gets its own `--skill`.** A record alone installs no
 *     member, and an `add` with no `--skill` installs every skill of the
 *     source. Both mistakes are quiet: the install succeeds and the project is
 *     wrong in opposite directions.
 *   - **stdin is closed** (D4). `-y` covers the prompts the CLI knows to skip;
 *     a CLI that can still read stdin eventually blocks CI instead of failing.
 *   - **`DISABLE_TELEMETRY` and `DO_NOT_TRACK`.** On an air-gapped machine a
 *     telemetry call is a stall, and on any machine it is a network attempt
 *     this install promised not to make.
 *
 * `addArgv` is pure and exported so the argv can be asserted exactly, rather
 * than inferred from whatever the install happened to produce.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { copyTreePreservingLinks } = require('./runtime');

/** The environment every Skills CLI run gets. */
const CLI_ENV = Object.freeze({ DISABLE_TELEMETRY: '1', DO_NOT_TRACK: '1' });

/** The CLI's own bin entry, read from its package.json rather than assumed. */
function binEntry(cliDir) {
  const pkgPath = path.join(cliDir, 'package.json');
  if (!fs.existsSync(pkgPath)) throw new Error(`no Skills CLI at ${cliDir} (missing package.json)`);
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin && pkg.bin[pkg.name];
  if (!bin) throw new Error(`${pkgPath}: no bin entry named ${pkg.name}`);
  return path.join(cliDir, ...bin.replace(/^\.\//, '').split('/'));
}

/**
 * Copy `bundle/skills-cli/` into the scope.
 *
 * Its `node_modules` travels with it: the tree in the bundle is the one
 * `npm install --omit=dev` produced, and resolving dependencies at install
 * time is exactly the network call this avoids.
 */
function copySkillsCli({ bundleDir, dest }) {
  const source = path.join(bundleDir, 'skills-cli');
  if (!fs.existsSync(path.join(source, 'package.json'))) {
    throw new Error(`the bundle carries no Skills CLI at ${source}`);
  }
  fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
  copyTreePreservingLinks(source, dest);
  if (!fs.existsSync(path.join(dest, 'node_modules'))) {
    throw new Error(`${dest} has no node_modules: the bundled Skills CLI is incomplete and would resolve dependencies online`);
  }
  return { dest, bin: binEntry(dest) };
}

/**
 * The exact argv for one `add`.
 *
 * Pure: the tests assert this rather than a recording of what ran, so a change
 * to the call shape is visible in the diff of the assertion.
 */
function addArgv({ bin, source, skills, tool, node = process.execPath }) {
  if (!Array.isArray(skills) || skills.length === 0) {
    throw new Error(`refusing to run \`add ${source}\` with no --skill: that installs EVERY skill of the source`);
  }
  if (!tool) throw new Error(`refusing to run \`add ${source}\` with no --agent`);
  const argv = [node, bin, 'add', source];
  for (const s of skills) argv.push('--skill', s);
  argv.push('-y', '--agent', tool);
  return argv;
}

/**
 * Run one `add`.
 *
 * `spawn` is injected so the sequence can be tested without a Skills CLI; the
 * default closes stdin and merges the telemetry-off environment.
 */
function runAdd({ bin, source, skills, tool, cwd, env = {}, spawn = spawnSync, node = process.execPath }) {
  const argv = addArgv({ bin, source, skills, tool, node });
  const r = spawn(argv[0], argv.slice(1), {
    cwd,
    env: { ...process.env, ...CLI_ENV, ...env },
    // 'ignore' on stdin is the closed stdin of D4: the CLI cannot block on a
    // prompt because there is nothing for it to read.
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (r.error) throw new Error(`skills add ${source} could not start: ${r.error.message}`);
  if (r.status !== 0) {
    const tail = `${r.stdout || ''}\n${r.stderr || ''}`.trim().split('\n').slice(-6).join('\n  ');
    throw new Error(`skills add ${source} exited ${r.status}:\n  ${tail}`);
  }
  // `skills` travels back with the run because `install.json` records what was
  // ACTUALLY added and 39.3's uninstall removes exactly that. Returning only
  // the argv left `buildInstallRecord` to read a field that was never set, so
  // `installedSkills` came out empty and an uninstall would have removed
  // nothing — found by the AC1 parity test, which asserts the record's skill
  // set rather than constructing one.
  return { argv, skills: [...skills], stdout: r.stdout || '' };
}

/**
 * Steps 3 and 4 for one tool: every selected module, from its own source.
 *
 * Modules that share a source are added together, because one `add` per source
 * is what the CLI is built for and because fewer invocations mean fewer places
 * for the `--skill` list to go wrong. The order is stable so two installs with
 * the same answers also add in the same order.
 */
function addModules({ bin, modules, tool, cwd, env = {}, spawn = spawnSync, node = process.execPath, log = () => {} }) {
  const bySource = new Map();
  for (const m of modules) {
    if (!bySource.has(m.source)) bySource.set(m.source, []);
    bySource.get(m.source).push(m);
  }
  const runs = [];
  for (const source of [...bySource.keys()].sort()) {
    const group = bySource.get(source).sort((a, b) => (a.code < b.code ? -1 : 1));
    const skills = [];
    for (const m of group) for (const s of require('./modules').skillsFor(m)) if (!skills.includes(s)) skills.push(s);
    log(`add ${path.basename(source)} -> ${tool}: ${group.map((m) => m.code).join(', ')} (${skills.length} skills)`);
    runs.push({ source, tool, codes: group.map((m) => m.code), ...runAdd({ bin, source, skills, tool, cwd, env, spawn, node }) });
  }
  return runs;
}

/**
 * The exact argv for one `remove` (Story 39.3 AC1, AC3).
 *
 * The contract was read from the pinned `skills@1.7.6` package's
 * `docs/commands.md`, not assumed: `-s, --skill`, `-a, --agent`, `-y, --yes`,
 * `-g, --global`, and an `--all` shorthand for `--skill '*' --agent '*' -y`.
 * Re-read at `skills@1.10.1` (Story 36.7): the same flags. Its docs now say
 * `--all` and `--skill '*'` remove only lock-recorded skills; that narrows
 * them but does not make them ours, since the lock also records skills other
 * tools added, so the rule below is unchanged.
 *
 * `--all` is the reason this is a builder rather than a string template. It
 * removes every skill the CLI can see — including ones ma-agents never
 * installed — which is the exact opposite of "never removes a file it did not
 * install". Nothing here can produce it, and a static test (AC3) fails the
 * build if the flag appears anywhere in the installer's JavaScript. The same
 * guard refuses an empty `--skill` list, because `remove` with no skill
 * selector is the interactive picker, and with stdin closed that is either a
 * hang or a removal nobody chose.
 */
function removeArgv({ bin, skills, tool, global: isGlobal = false, node = process.execPath }) {
  if (!Array.isArray(skills) || skills.length === 0) {
    throw new Error('refusing to run `remove` with no --skill: that is the interactive picker, not a scoped removal');
  }
  if (skills.includes('*')) {
    throw new Error("refusing to run `remove` with --skill '*': uninstall removes exactly the install record, never everything present");
  }
  if (!tool) throw new Error('refusing to run `remove` with no --agent');
  if (tool === '*') {
    throw new Error("refusing to run `remove` with --agent '*': the agent targets come from the install record");
  }
  const argv = [node, bin, 'remove'];
  for (const s of skills) argv.push('--skill', s);
  argv.push('-y', '--agent', tool);
  if (isGlobal) argv.push('--global');
  return argv;
}

/**
 * Run one `remove`.
 *
 * Unlike `add`, a non-zero exit is NOT fatal here: AC2 requires that an entry
 * naming a skill which is already gone be reported and skipped rather than
 * ending the uninstall. The caller decides what a failure means, so this
 * returns the outcome instead of throwing on a status.
 */
function runRemove({ bin, skills, tool, cwd, global: isGlobal = false, env = {}, spawn = spawnSync, node = process.execPath }) {
  const argv = removeArgv({ bin, skills, tool, global: isGlobal, node });
  const r = spawn(argv[0], argv.slice(1), {
    cwd,
    env: { ...process.env, ...CLI_ENV, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (r.error) throw new Error(`skills remove could not start: ${r.error.message}`);
  const stdout = r.stdout || '';
  const stderr = r.stderr || '';
  return {
    argv,
    tool,
    skills: [...skills],
    ok: r.status === 0,
    status: r.status,
    stdout,
    tail: `${stdout}\n${stderr}`.trim().split('\n').slice(-6).join('\n  '),
  };
}

module.exports = {
  CLI_ENV, binEntry, copySkillsCli, addArgv, runAdd, addModules, removeArgv, runRemove,
};
