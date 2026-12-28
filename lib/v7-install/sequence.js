'use strict';
/**
 * The install sequence itself (Story 39.2 AC1, AC3, AC9, AC10, AC11; FR298).
 *
 * The nine steps of the PRD's "Install sequence", in order, over the canonical
 * answer model. The sequence reads NOTHING but that object: it never asks a
 * question and never looks at a flag. That is the whole mechanism behind AC1 —
 * `wizard.js` and `flags.js` are two producers of one input, and there is only
 * one consumer.
 *
 * Idempotence (AC11) is a property of this module rather than of the steps
 * beneath it. `installRuntime` and `copySkillsCli` each remove and rewrite
 * their tree, which is right for a repair and wrong for a re-run, so this
 * module decides whether they run at all by comparing a FINGERPRINT of what
 * the install would produce against the one the previous install recorded.
 * The install record is then left untouched when nothing changed — including
 * its timestamp, which is the only field that could not be compared — so a
 * second install really does change no file rather than merely no content.
 *
 * The post-install check never changes the exit code (D5). An install that
 * succeeded and then exits non-zero on a diagnostic cannot be told apart from
 * one that failed.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { runUv, runUvQuery } = require('../runtime/uv');
const { verifyBundle } = require('../bundle-verify');
const { resolveScope } = require('./scope');
const {
  installRuntime, installerEnv, uvBinary, uvTomlText, ensureRuntimeExecutables,
} = require('./runtime');
const { findPython, readPythonSupport, pythonVersionList } = require('../bundle-runtime');
const { discoverModules, requiredGaps } = require('./modules');
const { copySkillsCli, addModules, binEntry } = require('./skills-cli');
const {
  skillsRoots, installedSkillsRoots, listInstalledSkills, rootsFromEntries,
  mergeRoots, headlessSetup, SetupFailed,
} = require('./setup-questions');
const { injectBlock } = require('./inject');
const {
  writeFactOverride, factOverridePath, findFactBlock,
  REFUSED_COLLISION, REFUSED_INVALID_TOML, WRITE_FAILED,
} = require('./managed-blocks-fact');
const { buildInstallRecord, writeInstallRecord, readInstallRecord, comparable } = require('./record');
const { validateAnswers } = require('./answers');
const { detectLegacy, makeBackup, stripLegacy, stripLegacyBlocks, RETIRED_3X } = require('./legacy-3x');

/** uv's platform names, as the bundle spells them. */
function hostPlatform(platform = process.platform, arch = process.arch) {
  if (platform === 'win32' && arch === 'x64') return 'win-x64';
  if (platform === 'linux' && arch === 'x64') return 'linux-x64';
  if (platform === 'darwin' && arch === 'arm64') return 'darwin-arm64';
  return `${platform}-${arch}`;
}

function readManifest(bundleDir) {
  const file = path.join(bundleDir, 'manifest.json');
  if (!fs.existsSync(file)) throw new Error(`no bundle manifest at ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * What this install would produce, as one digest.
 *
 * Covers everything a re-run could legitimately change: the bundle's contents
 * (through each item's recorded tree digest), the platform, the scope, the
 * selected modules at their versions, the tools and the additional sources.
 * It deliberately does NOT cover the config answers — those are applied by
 * `setup.py`, which is idempotent and decides for itself what is still
 * pending.
 */
function fingerprint({ manifest, platform, answers, paths, modules }) {
  const h = crypto.createHash('sha256');
  h.update('ma-agents v7 install fingerprint v1\n');
  // Deliberately NOT the install directory: it is a constant of the project,
  // so including it would add nothing to the comparison and would make two
  // otherwise identical installs incomparable — which is precisely what AC1's
  // parity test needs to compare.
  h.update(`${platform}\n${answers.scope}\n`);
  for (const item of [...(manifest.items || [])].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    h.update(`${item.name}:${item.treeSha256 || ''}\n`);
  }
  h.update(`bmadRef:${JSON.stringify(manifest.bmadRef || {})}\n`);
  for (const m of [...modules].sort((a, b) => (a.code < b.code ? -1 : 1))) {
    h.update(`module:${m.code}@${m.version}:${m.source}\n`);
  }
  for (const t of [...answers.tools].sort()) h.update(`tool:${t}\n`);
  for (const s of [...answers.sources].sort()) h.update(`source:${s}\n`);
  // Deliberately NOT `inject`: it changes no installed artefact, and putting
  // it here would make `--no-inject` re-copy a 240 MB runtime to stop writing
  // one block. A change to it is still seen, through the record comparison.
  return h.digest('hex');
}

/**
 * How a path is written INTO the instruction block.
 *
 * Project-relative when it is inside the project, which is what a coding tool
 * can act on and what survives the project being moved. A GLOBAL install puts
 * the runtime under the user's home, where a relative path would be a string
 * of `..` segments that is both unreadable and wrong the moment the project
 * moves — so that one stays absolute.
 */
/** True when ma-agents' bracketed region is in the override file right now. */
function factRegionPresent(file) {
  try {
    const found = findFactBlock(fs.readFileSync(file, 'utf8'));
    return found !== null && found.end !== null;
  } catch (_) {
    return false;
  }
}

function forTheBlock(projectRoot, target) {
  const rel = path.relative(projectRoot, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return target;
  return rel.split(path.sep).join('/');
}

/** Write only when the bytes would change, so a re-run does not touch the mtime. */
function writeIfChanged(file, text) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return 'unchanged';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return 'written';
}

/**
 * The post-install check (AC11).
 *
 * Asks the installed runtime for its Python version. Any problem is a WARNING:
 * the modules are installed and the project is usable, and a non-zero exit
 * here would be indistinguishable from an install that failed.
 */
/**
 * `readPythonSupport(dir).requirement`, or null when the runtime cannot say.
 *
 * For the DIAGNOSTIC paths only (Story 39.14). `readPythonSupport` throws, and
 * that is right where a wrong answer would install something broken — but
 * `postInstallCheck` and `v7 status` exist to report on a runtime that may be
 * damaged or left by an older release, and a schema-1 manifest from
 * `4.0.0-beta.4` is the common case. Throwing there turns the command a
 * customer runs to diagnose the problem into another crash.
 */
function tryPythonRequirement(runtimeDir) {
  try {
    return readPythonSupport(runtimeDir).requirement;
  } catch {
    return null;
  }
}

function postInstallCheck({ paths, platform, run = runUv, warn = () => {} }) {
  const uv = uvBinary(paths.runtimeDir, process.platform);
  if (!fs.existsSync(uv)) {
    warn(`the installed runtime has no uv at ${uv}; skill activations will not find an interpreter`);
    return { ok: false, reason: 'no uv' };
  }
  const pythonRequirement = tryPythonRequirement(paths.runtimeDir);
  if (!pythonRequirement) {
    warn(
      `the installed runtime at ${paths.runtimeDir} has no readable wheelhouse manifest, `
      + 'so the supported Python versions are unknown. Re-run `v7 install` to replace it.'
    );
    return { ok: false, reason: 'unreadable wheelhouse manifest' };
  }
  const r = run(['python', '-c', 'import sys; print(sys.version.split()[0])'], {
    uv, env: installerEnv({ runtimeDir: paths.runtimeDir, platform, pythonRequirement }), cwd: paths.projectRoot,
  });
  if (r.error || r.status !== 0) {
    warn(
      'the installed runtime did not report a Python version '
      + `(${r.error ? r.error.message : `exit ${r.status}`}). The install is complete; `
      + 'skill activations may fail until this is resolved.'
    );
    return { ok: false, reason: 'no interpreter', stderr: r.stderr };
  }
  return { ok: true, python: String(r.stdout).trim() };
}

/**
 * The `ma-atlassian` binding line of `status` (AC10).
 *
 * `ma-atlassian-bind` carries no script at `bmadRef.extensions` — it is an
 * instruction-only skill, as every Epic 40 skill will be — so there is nothing
 * for this process to spawn. `status` therefore prints the instruction to ask
 * the agent for it, exactly as FR294 has the installer print the migration
 * instruction rather than run a migration.
 */
function atlassianBindLine(record) {
  const installed = (record.modules || []).some((m) => m.code === 'ma-atlassian');
  if (!installed) return null;
  return 'ma-atlassian: ask `bmad` to run the `ma-atlassian-bind` skill for the binding status '
    + '(the skill carries no script; the installer cannot report it)';
}

/**
 * `setup.py --status` as something a person can read.
 *
 * Its report is one long line of JSON — a module's skill list alone runs to
 * forty names — and printing it verbatim buries the three facts `status` is
 * asked for: what is installed, what is out of date, what is wrong. The raw
 * text is still returned by `runStatus` for a caller that wants it.
 *
 * The `could-not-check` note is printed only when the report ACTUALLY contains
 * one. Printing it unconditionally made `status` claim to be offline while it
 * was reporting a module it had just checked online.
 */
function renderSetupStatus(stdout) {
  const text = String(stdout).trim();
  let data;
  try { data = JSON.parse(text); } catch { return text.split('\n'); }
  const lines = [];
  let couldNotCheck = 0;
  for (const m of data.modules || []) {
    // A report whose entries are not the shape we know means upstream changed
    // it. Printing `undefined undefined` would hide that behind something that
    // still looks like a status line, so the raw text goes out instead.
    if (!m || typeof m.module !== 'string') return text.split('\n');
    const u = m.update && typeof m.update === 'object' ? m.update : { state: m.update };
    const state = u.state || (u.source_version ? 'current' : 'unknown');
    if (state === 'could-not-check') couldNotCheck += 1;
    lines.push(`${m.module} ${m.version} — ${(m.skills || []).length} skills, scripts ${m.scripts}, update ${state}`);
  }
  for (const p of data.problems || []) lines.push(`problem: ${typeof p === 'string' ? p : JSON.stringify(p)}`);
  for (const d of data.duplicate_skills || []) lines.push(`duplicate skill: ${typeof d === 'string' ? d : JSON.stringify(d)}`);
  for (const r of data.unmet_requirements || []) lines.push(`unmet requirement: ${r.requires} (${r.state}) — ${r.install || ''}`);
  for (const r of data.unmet_recommendations || []) lines.push(`recommended, not installed: ${r.requires}`);
  if ((data.pending_questions || []).length) {
    lines.push(`${data.pending_questions.length} configuration question(s) still pending`);
  }
  if (couldNotCheck) {
    lines.push(`(${couldNotCheck} module(s) report could-not-check: that is what offline looks like, not an error)`);
  }
  return lines.length ? lines : ['(no modules reported)'];
}

/** `setup.py` inside the installed `bmad` skill, if it is there. */
function findSetupPy(roots) {
  for (const root of roots) {
    const candidate = path.join(root, 'bmad', 'scripts', 'setup.py');
    if (fs.existsSync(candidate)) return { setupPy: candidate, skillPath: path.join(root, 'bmad') };
  }
  return null;
}

/**
 * Steps 1-9.
 *
 * @returns {{record: object, changed: boolean, warnings: string[], ...}}
 */
function runInstall({
  answers, packageRoot, version, platform = hostPlatform(), now = new Date(),
  projectRoot = process.cwd(), yes = false, log = () => {}, warn = () => {},
  run = runUv, runQuery = runUvQuery, spawn = undefined, home = undefined, env = process.env, ops = [],
}) {
  const warnings = [];
  const note = (m) => { warnings.push(m); warn(m); };
  const bundleDir = answers.bundleDir || path.join(packageRoot, 'bundle');

  // ── 1. the manifest, before anything is written (AC3, FR299) ──────────────
  const manifest = readManifest(bundleDir);
  const verdict = verifyBundle(bundleDir, { manifest });
  if (!verdict.ok) {
    throw new Error(
      `the bundle at ${bundleDir} does not match its manifest; nothing was written.\n  `
      + verdict.problems.slice(0, 10).join('\n  ')
    );
  }
  log(`bundle verified: ${verdict.checked} files`);

  // Discovery runs BEFORE validation so the bundle, not a constant, decides
  // which modules exist (Story 39.18). Reading it costs ~50 ms and touches
  // only the tree just verified above.
  //
  // A record that cannot be read is reported here and NOT swallowed: a broken
  // record silently drops its module from the wizard's menu, and a default
  // module vanishing without a word would let an interactive install report
  // success having installed less than it was asked for.
  const { modules: discovered, problems: moduleProblems } = discoverModules(bundleDir);
  for (const p of moduleProblems) note(p);

  const problems = validateAnswers(answers, { yes, manifest, knownModules: discovered });
  if (problems.length) {
    throw new Error(`the install cannot proceed; nothing was written.\n  ${problems.join('\n  ')}`);
  }

  // ── 1a. a supported Python, before anything is written (39.11 AC3) ────────
  //
  // The bundle carries uv and the wheelhouse; the INTERPRETER is the
  // customer's. Checked here, at the same point as the manifest and the
  // answers, for the same reason: a machine without it cannot run a single
  // skill, and finding that out at the first activation - as a uv error about
  // an interpreter, hours after an install that reported success - is the
  // worst place to learn it.
  //
  // Asked of the BUNDLED uv, so the answer comes from the tool that will later
  // run the skills. A python3.11 on PATH that uv would not select is a worse
  // answer than none: it passes the check and fails at activation.
  //
  // Through runQuery, NOT run: `uv python find` is a query, and run prepends
  // `run --no-cache`, which would turn it into "execute an interpreter on a
  // script named find". That shipped briefly and CI caught it.
  // The supported set comes from the wheelhouse the bundle carries, never from
  // a constant here (Story 39.14 AC2): the wheels are what decide which
  // interpreters can actually run a skill.
  const bundleRuntimeDir = path.join(bundleDir, 'runtime', platform);
  const support = readPythonSupport(bundleRuntimeDir);
  const wanted = pythonVersionList(support.versions);
  const bundledUvPath = uvBinary(bundleRuntimeDir, platform === 'win-x64' ? 'win32' : 'linux');
  if (!fs.existsSync(bundledUvPath)) {
    note(`no bundled uv for ${platform}; the Python ${wanted} check was skipped`);
  } else {
    // Before asking uv anything (Story 39.20). This check runs the uv that is
    // still INSIDE the bundle — step 2's copy, and the chmod that goes with
    // it, has not happened yet — so a tarball built on Windows, where the
    // executable bit cannot survive, fails here with EACCES and reports it as
    // the customer having no Python.
    ensureRuntimeExecutables(bundleRuntimeDir);
    const py = findPython({
      run: runQuery,
      uv: bundledUvPath,
      // A specifier, not a single version. `uv python find 3.11` refuses a
      // machine whose only interpreter is 3.12 — which is exactly what
      // `4.0.0-beta.4` did — while `uv python find '>=3.11,<3.14'` selects it.
      required: support.requirement,
      env: installerEnv({
        runtimeDir: bundleRuntimeDir, platform, pythonRequirement: support.requirement,
      }),
    });
    if (!py.found) {
      // TELL THE TWO FAILURES APART (Story 39.20). "uv could not run" is a
      // defect in what we shipped; "uv ran and found no interpreter" is a
      // fact about the machine. Reporting the first as the second sends the
      // user to install a Python they already have — which is exactly what
      // happened: a Linux user with 3.12.3 on PATH was told to install 3.11,
      // 3.12 or 3.13.
      if (/could not run/.test(py.reason)) {
        throw new Error(
          `the bundled uv could not be run; nothing was written.\n`
          + `  ${py.reason}\n`
          + `  This is a fault in the ma-agents package, not in your machine, and it is\n`
          + `  not about Python: the installer never got far enough to look for one.\n`
          + `  EACCES here means the binary lost its executable bit, which happens to a\n`
          + `  release packed on Windows. Report the version, or work around it with\n`
          + `  \`chmod +x ${bundledUvPath}\`.`
        );
      }
      throw new Error(
        `Python ${wanted} is required and was not found; nothing was written.\n`
        + `  ma-agents 4.x does not ship an interpreter: an npm package cannot carry the\n`
        + `  symbolic links a CPython installation contains. It ships uv and the wheels.\n`
        + `  uv said: ${py.reason}\n`
        + `  Install any one of Python ${wanted} (a minor version from that set - the\n`
        + `  bundled wheels are compiled, and this bundle carries a set per minor), then\n`
        + `  run this again.`
      );
    }
    log(`python ${wanted}: uv selected ${py.selected}`);
  }

  // `validateAnswers` above already refused anything the bundle does not
  // carry, so this is a backstop rather than the gate it used to be. It stays
  // because it is the last point before writing and costs nothing.
  const selected = [];
  for (const code of answers.modules) {
    const m = discovered.get(code);
    if (!m) throw new Error(`the bundle carries no module ${code}; nothing was written`);
    selected.push(m);
  }

  const paths = resolveScope({ scope: answers.scope, projectRoot, home, platform: process.platform, env });
  const print = fingerprint({ manifest, platform, answers, paths, modules: selected });
  const previous = readInstallRecord(paths);
  const unchanged = Boolean(previous)
    && previous.fingerprint === print
    && fs.existsSync(paths.runtimeDir)
    && fs.existsSync(paths.skillsCliDir);

  // ── 1b. the 3.x upgrade, before anything is written (Story 39.3) ─────────
  //
  // Placed here deliberately: after the bundle and the answers have been
  // validated — so a project is never backed up and stripped for an install
  // that was going to fail anyway — and before the first byte of 4.x is
  // written. Every step after the backup is irreversible, which is why the
  // backup goes first and is VERIFIED before the strip begins.
  //
  // `unchanged` guards it so AC9's resumability is free: an already-upgraded
  // project has a 4.x record and a matching fingerprint, detects no 3.x
  // install, and takes no second backup.
  let upgrade = null;
  if (!unchanged) {
    const found = detectLegacy(projectRoot);
    if (found.is3x) {
      log(`a 3.x install is present${found.installerVersions.length ? ` (${found.installerVersions.join(', ')})` : ''}; upgrading`);
      const backup = makeBackup(projectRoot, found, { now, log: (m) => log(`  ${m}`) });
      log(`backup verified: ${backup.files.length} files in ${backup.name}/`);
      const strip = stripLegacy(projectRoot, found, { log: (m) => log(`  ${m}`), ops });
      // Story 41.4. Runs AFTER the backup and BEFORE the 4.x block is
      // injected, so a file holding nothing but the 3.x block is emptied and
      // then recreated with the new block rather than left as a stray.
      // Without this the upgrade left the 3.x block in place and appended the
      // 4.x one underneath, and the project carried two ma-agents blocks that
      // disagreed, the older one frozen for ever.
      const blocks = stripLegacyBlocks(projectRoot);
      for (const b of blocks) {
        if (b.action === 'skipped') note(`${b.file}: the 3.x instruction block was not removed — ${b.reason}`);
        else log(`  ${b.file}: 3.x instruction block removed`);
      }
      // 3.x also wrote a header line ABOVE its markers — "Generated by
      // ma-agents. Edit outside the MA-AGENTS-START/END markers…" — and that
      // line sits outside the block. It is left in place on purpose: the
      // promise is that nothing outside the markers is touched, and honouring
      // it only when convenient is how user content gets eaten. It is now a
      // reference to markers that are gone, so the user is told it is theirs
      // to delete rather than left to wonder.
      if (blocks.some((b) => b.action === 'removed' || b.action === 'deleted')) {
        note(
          'the 3.x "Generated by ma-agents… edit outside the MA-AGENTS-START/END markers" header line was '
          + 'left where it is: it sits outside the block, and nothing outside a block is ever touched. '
          + 'It now refers to markers that are gone — delete it yourself if you want it gone.'
        );
      }
      upgrade = {
        from: found.installerVersions,
        backup: backup.name,
        backedUp: backup.files.length,
        removed: strip.removed,
        kept: strip.kept,
        v7Kept: strip.v7Kept,
        legacyBlocks: blocks,
      };
      // Only the UNKNOWN-provenance folders are reported here. A v7 skill
      // left in place belongs to the install now running, and inviting the
      // user to delete it "if it is stale" would have them dismantle what
      // they just installed.
      if (strip.kept.length) {
        note(
          `${strip.kept.length} skill folder(s) were left in place: no 3.x record claims them, so their `
          + `provenance is unknown — ${strip.kept.slice(0, 8).join(', ')}`
          + `${strip.kept.length > 8 ? ', …' : ''}. Nothing was done to them; remove them yourself if they are stale.`
        );
      }
    }
  }

  // ── 2. the runtime and the uv configuration (AC3, FR282) ─────────────────
  let runtime;
  if (unchanged) {
    log('runtime: already installed and unchanged; left alone');
    runtime = installRuntime({ bundleDir, platform, paths, write: false });
    // The configuration is still reconciled, because it is cheap, it is the
    // one file another tool may have edited, and writing it only when the
    // bytes differ keeps the re-run a no-op.
    // `runtime.pythonVersions` comes from the dry run just above, so the
    // reconciled bytes are the ones installRuntime would have written. Passing
    // nothing here put the string "undefined" in the file and broke AC11's
    // no-op (Story 39.14): the first run wrote the real list and this one
    // overwrote it, so a second install changed a file.
    writeIfChanged(paths.uvConfig, uvTomlText({
      runtimeDir: paths.runtimeDir, platform,
      pythonVersions: pythonVersionList(runtime.pythonVersions),
    }));
  } else {
    runtime = installRuntime({ bundleDir, platform, paths });
    log(`runtime: ${platform} -> ${paths.runtimeDir}`);
    if (runtime.symlinksMaterialised) {
      note(
        `${runtime.symlinksMaterialised} of ${runtime.symlinks} symbolic links could not be created `
        + 'and were copied as files (Windows without Developer Mode). The runtime works; it is larger.'
      );
    }
  }
  const uvEnv = installerEnv({ runtimeDir: paths.runtimeDir, platform, pythonRequirement: readPythonSupport(paths.runtimeDir).requirement });
  const uv = uvBinary(paths.runtimeDir, process.platform);

  // ── 3-4. the Skills CLI and the adds (AC5, FR283) ────────────────────────
  const { usable, skippedTools } = resolveTools(answers.tools);
  for (const s of skippedTools) note(`${s.tool}: ${s.reason}; skipped`);
  let runs = previous && unchanged ? reuseRuns(previous) : null;
  if (!runs) {
    const cli = copySkillsCli({ bundleDir, dest: paths.skillsCliDir });
    runs = [];
    for (const tool of usable) {
      // Logged into the SAME operation list the 3.x strip wrote to, so Story
      // 39.3 AC4 can assert "every removal precedes the first add" by reading
      // the order rather than inferring it from the end state — which cannot
      // distinguish "strip then add" from "add then strip".
      ops.push({ op: 'add', tool: tool.target });
      runs.push(...addModules({
        bin: cli.bin, modules: selected, tool: tool.target, cwd: paths.projectRoot,
        env: uvEnv, spawn, log,
      }));
    }
  } else {
    log('skills: already installed and unchanged; left alone');
  }

  // ── 5-6. headless setup (AC6, FR284) ─────────────────────────────────────
  // The roots come from the Skills CLI first and the registry table second
  // (Story 39.21). The table disagrees with v7 for most tools, and when it is
  // wrong the whole of BMAD setup is skipped in silence — see the note on
  // installedSkillsRoots.
  const declaredRoots = skillsRoots({ projectRoot: paths.projectRoot, tools: answers.tools });
  // `binEntry` throws when the CLI directory is not there. Discovery is an
  // improvement on the registry, never a new way for the install to die:
  // fall back to the declared roots and let `findSetupPy` have the last word.
  let cliBin = null;
  try { cliBin = binEntry(paths.skillsCliDir); } catch { cliBin = null; }
  const installedSkills = listInstalledSkills({
    bin: cliBin, projectRoot: paths.projectRoot,
    scope: answers.scope, env: uvEnv, spawn,
  });
  const roots = mergeRoots(rootsFromEntries(installedSkills), declaredRoots);
  const found = findSetupPy(roots);
  let setup = { ran: false, reason: 'setup.py not found under any active skills folder' };
  // Fatal only when the `bmad` skill IS installed and we still cannot find
  // its setup.py — that combination is our bug. A module selection that
  // never brings `bmad` in has nothing to configure, and a CLI that cannot
  // be listed leaves us no better informed than before this story; both keep
  // the old note.
  if (!found && installedSkills.some((s) => s.name === 'bmad')) {
    // A FAILURE, NOT A NOTE (Story 39.21). Skills are on disk by now, so
    // "setup did not run" means the project has no `_bmad/config.toml` and
    // every answer just collected has gone nowhere. The old `!` line scrolled
    // past three screens of upgrade output, the run printed `Installed.` and
    // exited 0, and the first symptom was a skill failing on missing config
    // much later. If the `bmad` skill is not where the CLI says it put it,
    // that is our bug and the install has not succeeded.
    throw new Error(
      `BMAD setup could not run: no bmad/scripts/setup.py under any skills folder.\n`
      + `  Looked in: ${roots.join(', ') || '(no skills folders found)'}\n`
      + `  The skills are installed but the project has NO _bmad/config.toml, so the\n`
      + `  answers collected in this run have not been applied. This is a fault in\n`
      + `  ma-agents, not in your project — please report it with the list above.`
    );
  } else if (!found) {
    note(`BMAD setup was not run: ${setup.reason}`);
  } else {
    try {
      setup = headlessSetup({
        ...found, projectRoot: paths.projectRoot, roots,
        modules: answers.modules, moduleAnswers: answers.moduleAnswers,
        uv, env: uvEnv, run, log,
      });
      for (const u of setup.unused || []) {
        note(`${u.module}.${u.key} is not a pending question; the answer was not sent`);
      }
    } catch (err) {
      if (err instanceof SetupFailed) {
        for (const line of err.instructions) log(line);
      }
      throw err;
    }
  }

  // ── 6c. what went in unconfigured (Story 39.19) ──────────────────────────
  //
  // Derived AFTER the install and from the same two things the install used —
  // the selected modules and the answers held for them — so it cannot drift
  // from what was actually written. Not a failure and not a prompt: the PO's
  // decision was to keep the blank answer and tell the agent instead, so this
  // is carried into the block, the record and the closing report, and changes
  // no exit code.
  const unconfigured = requiredGaps(answers.modules, discovered, answers.moduleAnswers);

  // ── 7. install.json (AC7, FR298) ─────────────────────────────────────────
  const record = buildInstallRecord({
    version, bmadRef: manifest.bmadRef, scope: answers.scope, paths, platform,
    modules: selected, runs, skipped: skippedTools, sources: answers.sources,
    answeredModules: answers.moduleAnswers, now,
    injected: null, unconfigured,
  });
  record.fingerprint = print;

  // ── 8. the ma-agents block (AC8, FR301) ──────────────────────────────────
  const injected = injectBlock({
    projectRoot: paths.projectRoot, version, modules: answers.modules,
    uvConfig: forTheBlock(paths.projectRoot, paths.uvConfig),
    // The same specifier the activations actually get, from the same place
    // (Story 39.14): the block tells a coding tool what UV_PYTHON is set to,
    // so it must not be computed independently of installerEnv.
    requiredPython: runtime.pythonRequirement,
    unconfigured,
    noInject: !answers.inject,
  });
  for (const s of injected.skipped) note(`${s.file}: ${s.reason}`);
  // AC6/AC7: said once per module in the run's own output, whether or not the
  // block was written. `--no-inject` suppresses the remark, not the finding —
  // the person who turned the block off is precisely the one who will not read
  // it in a file.
  for (const u of unconfigured) {
    note(
      `${u.module} is installed but has no answer for ${u.keys.join(', ')}; `
      + `its skills will not work until you ask \`bmad\` to run \`bmad setup ${u.module}\``
    );
  }
  record.injected = {
    disabled: injected.disabled,
    written: injected.written.map((w) => w.file).sort(),
    skipped: injected.skipped.map((s) => s.file).sort(),
  };

  // ── 8b. the tool-managed fact for the adoption flow (Story 39.7 AC2) ─────
  //
  // Tied to `--inject`: the fact describes the blocks this installer writes,
  // and a project that asked for no blocks has nothing for it to describe.
  // Never fatal — a collision means a user already owns that key, and taking
  // an install down over a customization file would be the wrong trade. The
  // repair path (AC4) does not depend on this file existing.
  const fact = answers.inject
    ? writeFactOverride({ projectRoot: paths.projectRoot })
    : { outcome: 'skipped', file: null, collisions: [], error: null };
  if (fact.outcome === REFUSED_COLLISION || fact.outcome === REFUSED_INVALID_TOML) {
    note(`${fact.file}: left unchanged; the tool-managed fact was not written`);
    for (const c of fact.collisions) note(`  ${c.kind}${c.line ? ` (line ${c.line})` : ''}: ${c.detail}`);
  } else if (fact.outcome === WRITE_FAILED) {
    note(`${fact.file}: could not be written (${fact.error}); the tool-managed fact was not written`);
  }
  // RECORDED AS A STATE, NOT AS AN ACTION. `wrote` on the first run and
  // `unchanged` on the second are the same state of the project, and putting
  // the action here would make `comparable()` see a difference on every second
  // run — the record would be rewritten, its timestamp would move, and AC11's
  // "a re-install changes no file" would be false because of a field that only
  // describes the previous run.
  //
  // `present` is read FROM THE FILE, not from this run's outcome. A run that
  // refused over a collision leaves a region an EARLIER run wrote, and deriving
  // `present` from the outcome would flip it to false — after which `uninstall`
  // skips the file and ma-agents' region stays in the user's customization file
  // for good. What matters to `uninstall` is whether the region is there now.
  const factFile = fact.file || factOverridePath(paths.projectRoot);
  record.managedBlocksFact = {
    file: path.relative(paths.projectRoot, factFile).split(path.sep).join('/'),
    present: factRegionPresent(factFile),
  };

  // The record is written LAST and only when something differs, so a re-run
  // that changed nothing leaves even the timestamp as it was (AC11).
  const same = previous && JSON.stringify(comparable(previous)) === JSON.stringify(comparable(record));
  if (same) {
    log('install record: unchanged; left alone');
  } else {
    writeInstallRecord(paths, record);
  }

  // ── 9. the post-install check — warns, never fails (AC11, D5) ────────────
  const check = postInstallCheck({ paths, platform, run, warn: note });

  // ── 10. the upgrade's closing instruction (Story 39.3 AC6, FR294) ────────
  if (upgrade) {
    for (const line of migrationInstruction(upgrade, answers.modules)) log(line);
  }

  return {
    record: same ? previous : record,
    paths, changed: !same, warnings, setup, injected, check, manifest, upgrade, ops,
  };
}

/**
 * What the upgrade prints when it is done (AC6, FR294).
 *
 * The installer runs NO migration. It is the user's data, the migration
 * reports are the user's to read, and an installer that silently rewrites
 * tracking data is one nobody can audit. So this is an instruction, and a
 * static test (AC5/AC6) fails the build if any migration script is ever
 * spawned from installer code.
 *
 * The retired skills are named here rather than in a release note because the
 * person who will look for `bmad-sprint-planning` is the person running this
 * command, and this is the last moment they are looking at its output.
 */
function migrationInstruction(upgrade, modules = []) {
  const out = [
    '',
    `The 3.x install was backed up to ${upgrade.backup}/ (${upgrade.backedUp} files) and removed.`,
    '',
    'Your tracking data has NOT been migrated — that is deliberate, and it is your call.',
    `Ask \`bmad\` to run \`bmad migrate\` to carry it over${modules.length ? ` for: ${modules.join(', ')}` : ''}.`,
  ];
  const removed = new Set(upgrade.removed.map((r) => r.split('/').pop()));
  const retired = RETIRED_3X.filter(([name]) => removed.has(name));
  if (retired.length) {
    out.push('', 'These 3.x skills have no 4.x counterpart and are gone:');
    for (const [name, replacement] of retired) out.push(`  ${name} — ${replacement}`);
  }
  return out;
}

/** Tools, split into those the Skills CLI can target and those it cannot. */
function resolveTools(tools, agents = require('../agents')) {
  const usable = [];
  const skippedTools = [];
  for (const id of tools) {
    const agent = agents.getAgent ? agents.getAgent(id) : null;
    const target = agent && agents.getSkillsCliAgent ? agents.getSkillsCliAgent(id) : null;
    if (agent && target && agent.skillsDir) usable.push({ id, target });
    else skippedTools.push({ tool: id, reason: 'no Skills CLI --agent target' });
  }
  return { usable, skippedTools };
}

/**
 * Drop tools the record names and this ma-agents no longer supports.
 *
 * Story 39.16 AC9. `update` replays the recorded answers, and the record is
 * older than the registry: a project installed before 4.0.0 can name
 * `roo-code` or `kilocode`. Validation now refuses those ids (AC2), so
 * replaying the record verbatim would mean a user whose `update` is refused
 * for a tool they cannot remove from the record by hand, locking them out of
 * updating everything else. Dropping is the only behaviour that leaves them
 * better off, and it is said out loud rather than done quietly — `install.json`
 * keeps the tool until this run rewrites it, so a silent drop would look like
 * the tool is still wired up.
 *
 * Only ids we can name as retired. An id the registry simply does not know is
 * left alone and reaches `resolveTools`, which records it under
 * `skippedTools` and warns — Story 39.2's contract, unchanged here. Dropping
 * it instead would erase the one trace of it in the record.
 */
function dropRetiredTools(tools, { log = () => {}, agents = require('../agents') } = {}) {
  const kept = [];
  const dropped = [];
  for (const id of tools) {
    const retired = agents.getRetiredAgent ? agents.getRetiredAgent(id) : null;
    if (retired) dropped.push({ id, ...retired });
    else kept.push(id);
  }
  for (const d of dropped) {
    log(`${d.id} (${d.name}) is no longer supported — ma-agents ${d.retiredIn} removed it. `
      + 'It is dropped from this update; its skills are left on disk, and `uninstall` '
      + 'still removes them.');
  }
  if (dropped.length && !kept.length) {
    throw new Error(
      'every tool this install recorded has been retired: '
      + `${dropped.map((d) => d.id).join(', ')}. There is nothing left to update for. `
      + 'Run `install` again and choose a supported tool.'
    );
  }
  return kept;
}

/** The retirement record for a tool id OR a bmad platform code, or null. */
function retiredAgent(tool, agents = require('../agents')) {
  return (agents.getRetiredAgent && agents.getRetiredAgent(tool)) || null;
}

/**
 * Carry a retired tool's `add` entries into the record this update just wrote.
 *
 * Without this, `update` is the command that makes a retired tool's skills
 * permanently unremovable. `uninstall` builds its removal plan from
 * `record.adds` alone (lib/v7-install/uninstall.js) — that is deliberate, so
 * it never asks the Skills CLI to remove a skill from a tool it was not added
 * to. `runInstall` rebuilds `adds` from the tools it actually installed for,
 * and the retired one is not among them, so the entry that names
 * `--agent roo` and its skills would be dropped from the record by the one
 * command the user ran to keep their install current. The files would stay on
 * disk with nothing left that knows they are ours.
 *
 * So the entry is carried forward verbatim. It is not a claim that the tool is
 * installed or supported; it is the receipt for a removal we still owe. The
 * record is rewritten only when there is something to carry, so an install
 * with no retired tool is untouched and AC11's "a re-run changes no file"
 * still holds for it.
 */
function carryRetiredAdds(previous, result, {
  where, log = () => {}, agents = require('../agents'), write = writeInstallRecord,
} = {}) {
  const isRetired = (tool) => Boolean(agents.getRetiredAgent && agents.getRetiredAgent(tool));
  const carried = (previous.adds || []).filter((a) => a.tool && isRetired(a.tool));
  if (!carried.length) return result;

  const record = result.record;
  const have = new Set((record.adds || []).map((a) => `${a.source}\u0000${a.tool}`));
  const merged = [...(record.adds || [])];
  for (const a of carried) {
    if (have.has(`${a.source}\u0000${a.tool}`)) continue;
    merged.push({ source: a.source, tool: a.tool, codes: [...(a.codes || [])], skills: [...(a.skills || [])] });
  }
  if (merged.length === (record.adds || []).length) return result;

  record.adds = merged.sort((a, b) => (a.source === b.source
    ? (a.tool < b.tool ? -1 : 1)
    : (a.source < b.source ? -1 : 1)));
  record.tools = [...new Set([...(record.tools || []), ...carried.map((a) => a.tool)])].sort();
  record.installedSkills = [...new Set([
    ...(record.installedSkills || []),
    ...carried.flatMap((a) => a.skills || []),
  ])].sort();

  write(resolveScope({ scope: record.scope, ...where }), record);
  log(`${carried.map((a) => a.tool).join(', ')}: the record keeps what was added for it, `
    + 'so `uninstall` can still remove those skills.');
  return result;
}

/** The previous run's `add` invocations, in the record's shape. */
function reuseRuns(previous) {
  return (previous.adds || []).map((a) => ({ source: a.source, tool: a.tool, codes: a.codes, skills: a.skills, argv: null }));
}

/**
 * `update` (AC9, FR298).
 *
 * Re-runs the sequence for the modules `install.json` records, from the
 * package's own bundle. It never calls `npx skills update` or the Skills CLI's
 * `update`: both need the network, and this command exists for machines that
 * have none. `test/install-update-offline.test.js` fails on any occurrence of
 * either string in the installer.
 */
function runUpdate({
  packageRoot, version, bundleDir = null, projectRoot = process.cwd(),
  home = undefined, env = process.env, log = () => {}, warn = () => {}, ...rest
}) {
  const where = { projectRoot, home, platform: process.platform, env };
  const previous = readInstallRecord(resolveScope({ scope: 'project', ...where }))
    || readInstallRecord(resolveScope({ scope: 'global', ...where }));
  if (!previous) {
    throw new Error('no .ma-agents/install.json here or at the user level: nothing to update. Run `install` first.');
  }
  const before = new Map((previous.modules || []).map((m) => [m.code, m.version]));

  const answers = {
    scope: previous.scope,
    tools: dropRetiredTools([...(previous.tools || [])], { log }),
    modules: (previous.modules || []).map((m) => m.code),
    moduleAnswers: Object.fromEntries((previous.modules || []).map((m) => [m.code, { ...(m.answers || {}) }])),
    sources: [...(previous.additionalSources || [])],
    inject: !(previous.injected && previous.injected.disabled),
    bundleDir: bundleDir || path.join(packageRoot, 'bundle'),
  };

  const result = runInstall({ answers, packageRoot, version, projectRoot, home, env, log, warn, yes: true, ...rest });
  carryRetiredAdds(previous, result, { where, log });

  const moved = (result.record.modules || [])
    .filter((m) => before.get(m.code) !== m.version)
    .map((m) => `${m.code} ${before.get(m.code) || '(new)'} -> ${m.version}`);
  if (moved.length) {
    log('');
    log('These modules changed version:');
    for (const m of moved) log(`  ${m}`);
    log('Ask `bmad` to run `bmad migrate`.');
  } else {
    log('No module changed version; no migration to run.');
  }
  return { ...result, moved };
}

/**
 * `status` (AC10, FR302).
 *
 * Offline, `setup.py --status` reports every module `could-not-check`. That is
 * the EXPECTED answer on an air-gapped machine, so it is printed as a fact and
 * the command still exits 0; treating it as an error would make `status`
 * useless exactly where this product is meant to run.
 */
function runStatus({
  version, bmadRef = null, projectRoot = process.cwd(), home = undefined,
  env = process.env, print = console.log, run = runUv,
}) {
  const where = { projectRoot, home, platform: process.platform, env };
  const paths = resolveScope({ scope: 'project', ...where });
  const globalPaths = resolveScope({ scope: 'global', ...where });
  const record = readInstallRecord(paths) || readInstallRecord(globalPaths);

  print(`ma-agents ${version}`);
  const ref = (record && record.bmadRef) || bmadRef || {};
  print(`  bmadRef.extensions  ${ref.extensions || '(unknown)'}`);
  print(`  bmadRef.core        ${ref.core || '(unknown)'}`);
  print(`  bmadRef.skillsCli   ${ref.skillsCli || '(unknown)'}`);

  if (!record) {
    print('  no .ma-agents/install.json here or at the user level: nothing installed by this installer.');
    return { installed: false };
  }

  print(`  scope               ${record.scope}`);
  print(`  installed           ${record.installer.installedAt}`);
  print('  modules');
  for (const m of record.modules || []) print(`    ${m.code} ${m.version}`);
  // Story 39.16 AC9 — `tools` was in the record and never printed, so the one
  // command whose job is to say what is installed said nothing about a tool
  // this ma-agents no longer supports. A retired one is marked rather than
  // hidden: the skills are still on disk, `uninstall` still removes them, and
  // the user should not have to read install.json to find that out. (These
  // are bmad platform codes, as the record stores them.)
  if ((record.tools || []).length) {
    print('  tools');
    for (const t of record.tools) {
      const retired = retiredAgent(t);
      print(retired
        ? `    ${t} — ${retired.name}, no longer supported (removed in ma-agents ${retired.retiredIn}); `
          + 'its skills are still installed and `uninstall` still removes them'
        : `    ${t}`);
    }
  }
  if ((record.skippedTools || []).length) {
    print('  skipped tools');
    for (const s of record.skippedTools) print(`    ${s.tool}: ${s.reason}`);
  }

  const activePaths = record.scope === 'global' ? globalPaths : paths;
  // Discovered first, exactly as the install does (Story 39.21). `status` is
  // the command someone runs when a skill complains about its configuration,
  // so it must look where the skills actually are — not where the registry
  // table guesses they might be.
  let statusCliBin = null;
  try { statusCliBin = binEntry(activePaths.skillsCliDir); } catch { statusCliBin = null; }
  const roots = mergeRoots(
    installedSkillsRoots({
      bin: statusCliBin, projectRoot: paths.projectRoot, scope: record.scope || 'project',
    }),
    skillsRoots({ projectRoot: paths.projectRoot, tools: record.tools || [] }),
  );
  const found = findSetupPy(roots);
  let setupStatus = null;
  if (!found) {
    print('  setup.py --status   not available (setup.py not found under any active skills folder)');
  } else {
    const uv = uvBinary(activePaths.runtimeDir, process.platform);
    const pythonRequirement = tryPythonRequirement(activePaths.runtimeDir);
    if (!pythonRequirement) {
      // A `4.0.0-beta.4` install has a schema-1 manifest here. `status` is the
      // command someone runs to find that out, so it says so and the rest of
      // the status output still prints, rather than throwing half way through.
      print('  setup.py --status   not available (the installed runtime predates the '
        + 'multi-version wheelhouse; re-run `v7 install` to replace it)');
    } else {
      const r = run(
        [found.setupPy, '--project-root', paths.projectRoot, '--skill', found.skillPath,
          ...roots.flatMap((x) => ['--root', x]), '--status'],
        { uv, env: installerEnv({ runtimeDir: activePaths.runtimeDir, platform: record.platform, pythonRequirement }), cwd: paths.projectRoot }
      );
      setupStatus = { status: r.status, stdout: r.stdout, stderr: r.stderr };
      if (r.error || r.status !== 0) {
        print(`  setup.py --status   could not run (${r.error ? r.error.message : `exit ${r.status}`})`);
      } else {
        print('  setup.py --status');
        for (const line of renderSetupStatus(r.stdout)) print(`    ${line}`);
      }
    }
  }

  const bind = atlassianBindLine(record);
  if (bind) print(`  ${bind}`);
  return { installed: true, record, setupStatus };
}

module.exports = {
  hostPlatform, readManifest, fingerprint, writeIfChanged, postInstallCheck, forTheBlock, renderSetupStatus,
  atlassianBindLine, findSetupPy, resolveTools, dropRetiredTools, carryRetiredAdds,
  migrationInstruction,
  runInstall, runUpdate, runStatus,
};
