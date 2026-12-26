'use strict';
/**
 * Steps 5 and 6: headless BMAD setup (Story 39.2 AC6, FR284).
 *
 * `setup.py` is upstream's; this module drives it without a person at the
 * keyboard. The shape of the exchange is fixed by `setup.py` itself at
 * `bmadRef.core`, and two of its rules decide this design:
 *
 *   - `validate_module_answers` REFUSES an answers file that contains a key
 *     which is not a pending question. So the answers file is built from the
 *     listing and nothing else; a `--answers` entry for an already-answered
 *     question is dropped here rather than sent and rejected.
 *   - It equally refuses a pending question with NO answer. So every pending
 *     question must resolve, which is why a question's declared `default` is
 *     the last resort rather than an optional nicety — without it the install
 *     would stop on a question nobody was asked.
 *
 * Both rules are upstream's, not ours, and both are the reason this is a
 * listing-driven step rather than "write out the answers we happen to hold".
 *
 * The temporary file is deleted in a `finally`: it carries the user's answers,
 * which for `ma-atlassian` name their Jira and Confluence sites, and a failed
 * setup is exactly when a leftover file is least likely to be noticed.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const { runUv } = require('../runtime/uv');

/**
 * The `--root` list: one per active skills folder, deduplicated.
 *
 * Tools can share a folder, and `setup.py` documents `--root` as "the first
 * holding a skill wins", so a repeated root is at best noise and at worst a
 * second opinion about which copy of a skill is authoritative.
 *
 * Since Story 39.16 retired `kilocode` and `roo-code`, `copilot` is the only
 * SUPPORTED tool pointing at `.agents/skills`, so today no two selected tools
 * collide. The deduplication stays: `.agents/skills` is a shared tree by
 * upstream's design (bmad-method 6.5.0 moved several platforms into it), the
 * registry can add a tool to it at any time, and a `--root` list is cheap to
 * keep correct and expensive to debug once it is wrong.
 */
function skillsRoots({ projectRoot, tools = [], agents = require('../agents') }) {
  const out = [];
  const seen = new Set();
  for (const id of tools) {
    const agent = agents.getAgent ? agents.getAgent(id) : null;
    const dir = agent && agent.skillsDir;
    if (!dir) continue;
    const abs = path.resolve(projectRoot, dir);
    const key = process.platform === 'win32' ? abs.toLowerCase() : abs;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(abs);
  }
  return out;
}

/**
 * Where the Skills CLI ACTUALLY put the skills (Story 39.21).
 *
 * THE REGISTRY TABLE IS NOT THE AUTHORITY ON THIS, AND IN v7 IT IS WRONG.
 * `lib/agents.js` carries a `skillsDir` per tool, chosen from bmad-method
 * 6.x's `platform-codes.yaml`. The v7 Skills CLI keeps its own table and does
 * not consult ours, and the two disagree for most tools:
 *
 *     tool          registry says       v7 writes
 *     antigravity   .agent/skills       .agents/skills
 *     opencode      .opencode/skills    .agents/skills
 *     cline         .cline/skills       .agents/skills
 *     cursor        .cursor/skills      .agents/skills
 *     claude-code   .claude/skills      .claude/skills      (agrees)
 *     copilot       .agents/skills      .agents/skills      (agrees)
 *
 * v7 collapsed most tools onto one shared `.agents/skills` tree; the per-tool
 * table is the wrong model for it. The cost was not theoretical: `findSetupPy`
 * looked under the registry's path, missed `bmad/scripts/setup.py`, and the
 * install skipped BMAD setup entirely — so a project installed for
 * antigravity or opencode got its skills and NO `_bmad/config.toml`, while
 * every answer the user had just typed was recorded in `install.json` and
 * never applied. It reported success. CI never saw it because the install
 * smoke runs claude-code, one of the two tools whose entry happens to agree.
 *
 * So ask the tool that did the work. `skills list --json` reports an absolute
 * `path` per installed skill; their parents are the roots, by observation
 * rather than by table.
 *
 * Returns [] on any failure — a missing CLI, a non-zero exit, unparseable
 * output. The caller unions this with `skillsRoots`, so the registry remains
 * the fallback and this can only add.
 */
function listInstalledSkills({
  bin, projectRoot, scope = 'project', env = {}, spawn = require('child_process').spawnSync,
  node = process.execPath,
}) {
  if (!bin) return [];
  let r;
  try {
    r = spawn(node, [bin, 'list', '--json'], {
      cwd: projectRoot, env: { ...process.env, ...env }, encoding: 'utf8',
    });
  } catch { return []; }
  if (!r || r.error || r.status !== 0 || !r.stdout) return [];
  let entries;
  try { entries = JSON.parse(r.stdout); } catch { return []; }
  if (!Array.isArray(entries)) return [];
  return entries.filter((e) => e && typeof e.path === 'string'
    // A global install must not pull a project root in, or `setup.py` would
    // be handed a `--root` outside the scope being installed.
    && (!e.scope || e.scope === scope));
}

/** The directories those skills live in, deduplicated. */
function rootsFromEntries(entries = []) {
  const out = [];
  const seen = new Set();
  for (const e of entries) {
    const dir = path.dirname(path.resolve(e.path));
    const key = process.platform === 'win32' ? dir.toLowerCase() : dir;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(dir);
  }
  return out;
}

/** `listInstalledSkills` composed with `rootsFromEntries`. */
function installedSkillsRoots(opts) {
  return rootsFromEntries(listInstalledSkills(opts));
}

/** `installedSkillsRoots` first, then the registry's guesses, deduplicated. */
function mergeRoots(discovered = [], declared = []) {
  const out = [];
  const seen = new Set();
  for (const r of [...discovered, ...declared]) {
    const key = process.platform === 'win32' ? r.toLowerCase() : r;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/** The argv the runner appends to `uv` `run --no-cache` to list pending questions. */
function listQuestionsArgv({ setupPy, projectRoot, skillPath, roots = [] }) {
  if (!setupPy || !projectRoot || !skillPath) {
    throw new Error('listQuestionsArgv needs setupPy, projectRoot and skillPath');
  }
  const argv = [setupPy, '--project-root', projectRoot, '--skill', skillPath];
  for (const r of roots) argv.push('--root', r);
  argv.push('--list-config-questions');
  return argv;
}

/**
 * Setup with no mode flag: the run that builds `_bmad/`.
 *
 * `setup.py` refuses this form while any question is still pending, which is
 * why it is used only when the listing came back empty.
 */
function setupArgv({ setupPy, projectRoot, skillPath, roots = [] }) {
  const argv = [setupPy, '--project-root', projectRoot, '--skill', skillPath];
  for (const r of roots) argv.push('--root', r);
  return argv;
}

/** The argv the runner appends to `uv` `run --no-cache` to apply an answers file. */
function answersArgv({ setupPy, projectRoot, skillPath, roots = [], file }) {
  if (!file) throw new Error('answersArgv needs the answers file');
  const argv = setupArgv({ setupPy, projectRoot, skillPath, roots });
  argv.push('--module-answers', file);
  return argv;
}

/**
 * Parse `--list-config-questions` output.
 *
 * A listing we half-understand is worse than none: a dropped question becomes a
 * missing answer, and `setup.py` then fails with a message about OUR file. So
 * anything that is not a list of `{module, key, prompt, default, scope}` is an
 * error naming what came back.
 */
function parseQuestionListing(stdout) {
  // uv can put a line of its own in front of the script's output ("Installed 2
  // packages in …ms"). Which stream that lands on is uv's business and has
  // changed between versions, so the JSON is located rather than assumed to
  // start at byte 0 — offline, a parse error here would be the least
  // informative possible failure.
  const text = String(stdout);
  const at = text.search(/^[[{]/m);
  let data;
  try {
    data = JSON.parse(at === -1 ? text : text.slice(at));
  } catch (err) {
    throw new Error(`setup.py --list-config-questions did not print JSON: ${err.message}`);
  }
  if (!Array.isArray(data)) {
    // `list_config_questions` returns an object for an unknown `--module`; we
    // never pass one, so an object here means something else changed upstream.
    throw new Error(
      `setup.py --list-config-questions returned ${JSON.stringify(data)}, not a list of questions`
    );
  }
  return data.map((q, i) => {
    for (const f of ['module', 'key', 'prompt', 'default']) {
      if (typeof q?.[f] !== 'string') {
        throw new Error(`setup.py --list-config-questions entry ${i} has no string ${f}`);
      }
    }
    return {
      module: q.module, key: q.key, prompt: q.prompt,
      default: q.default, scope: typeof q.scope === 'string' ? q.scope : 'team',
    };
  });
}

/**
 * One answer per pending question, from the install answers or the default.
 *
 * `moduleAnswers` is the canonical answer model's `{ <code>: { key: value } }`.
 * A key it holds for a question that is NOT pending is simply not used: the
 * question is already answered in the project's config, and sending it again
 * is the one thing `setup.py` refuses outright.
 */
function resolveAnswers(pending, moduleAnswers = {}) {
  return pending.map((q) => {
    const supplied = moduleAnswers[q.module];
    const value = supplied && Object.prototype.hasOwnProperty.call(supplied, q.key)
      ? supplied[q.key] : undefined;
    const given = value !== undefined && String(value).trim() !== '';
    return { ...q, value: given ? String(value) : q.default, from: given ? 'answers' : 'default' };
  });
}

/** Answers held for questions that are not pending — reported, never sent. */
function unusedAnswers(pending, moduleAnswers = {}) {
  const want = new Set(pending.map((q) => `${q.module}\u0000${q.key}`));
  const out = [];
  for (const [code, values] of Object.entries(moduleAnswers)) {
    for (const key of Object.keys(values || {})) {
      if (!want.has(`${code}\u0000${key}`)) out.push({ module: code, key });
    }
  }
  return out.sort((a, b) => (a.module === b.module ? (a.key < b.key ? -1 : 1) : a.module < b.module ? -1 : 1));
}

function tomlBasicString(s) {
  return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`;
}

/**
 * A question key may be dotted (`tickets.site`), and `setup.py` re-joins the
 * TOML path with dots. Quoting every part keeps that round trip exact and
 * keeps a key with a hyphen or a dot in a part from silently re-nesting.
 */
function tomlKeyPath(key) {
  return key.split('.').map(tomlBasicString).join('.');
}

/** The `--module-answers` file: `[modules."<code>"]` tables, pending keys only. */
function renderAnswersToml(resolved) {
  const byModule = new Map();
  for (const a of resolved) {
    if (!byModule.has(a.module)) byModule.set(a.module, []);
    byModule.get(a.module).push(a);
  }
  const lines = [
    '# Written by ma-agents install for `setup.py --module-answers`, and deleted',
    '# as soon as that call returns. Pending questions only.',
  ];
  for (const code of [...byModule.keys()].sort()) {
    lines.push('', `[modules.${tomlBasicString(code)}]`);
    const entries = byModule.get(code).slice().sort((a, b) => (a.key < b.key ? -1 : 1));
    for (const a of entries) lines.push(`${tomlKeyPath(a.key)} = ${tomlBasicString(a.value)}`);
  }
  return `${lines.join('\n')}\n`;
}

/**
 * What to print when setup fails, per selected module.
 *
 * The install has already written the skills at this point, so the recovery is
 * to finish setup rather than to start over — the conversational form first,
 * because `bmad` is the entry point the injected block names, and the scripted
 * form after it for a CI log where there is no agent to ask.
 */
function setupInstructions(modules, { setupPy, projectRoot, skillPath, roots = [] }) {
  const lines = [
    'BMAD setup did not complete. The modules are installed; their configuration is not.',
    'Finish it per module, either by asking `bmad`:',
  ];
  for (const code of modules) lines.push(`  ask \`bmad\` to run \`bmad setup ${code}\``);
  lines.push('or by running it directly:');
  for (const code of modules) {
    const argv = ['uv', 'run', '--no-cache', setupPy, '--project-root', projectRoot, '--skill', skillPath];
    for (const r of roots) argv.push('--root', r);
    argv.push('--module', code);
    // Plain double quotes, NOT JSON.stringify: a Windows path is the common
    // case here and `"C:\\p"` is not the command the user needs to run.
    lines.push(`  ${argv.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`);
  }
  return lines;
}

class SetupFailed extends Error {
  constructor(message, { instructions = [], stdout = '', stderr = '', status = null } = {}) {
    super(message);
    this.name = 'SetupFailed';
    this.instructions = instructions;
    this.stdout = stdout;
    this.stderr = stderr;
    this.status = status;
  }
}

/**
 * Steps 5 and 6 end to end.
 *
 * @returns {{ pending: object[], answered: object[], unused: object[], ran: boolean }}
 * @throws {SetupFailed} carrying the per-module instructions to print
 */
function headlessSetup({
  setupPy, projectRoot, skillPath, roots = [], modules = [], moduleAnswers = {},
  uv, env = {}, run = runUv, tmpDir = os.tmpdir(), fsImpl = fs, log = () => {},
}) {
  const common = { setupPy, projectRoot, skillPath, roots };
  const listing = run(listQuestionsArgv(common), { uv, env, cwd: projectRoot });
  if (listing.error || listing.status !== 0) {
    throw new SetupFailed(
      `setup.py --list-config-questions failed (${listing.error ? listing.error.message : `exit ${listing.status}`})`,
      { instructions: setupInstructions(modules, common), stdout: listing.stdout, stderr: listing.stderr, status: listing.status }
    );
  }
  const pending = parseQuestionListing(listing.stdout);
  const unused = unusedAnswers(pending, moduleAnswers);
  const answered = pending.length ? resolveAnswers(pending, moduleAnswers) : [];

  // Setup RUNS EITHER WAY. `setup.py` with no mode flag is the run that builds
  // `_bmad/`; `--module-answers` only supplies the answers it needs along the
  // way. Returning early when nothing was pending skipped setup altogether, so
  // the skills installed and the project was never set up — found by the first
  // real install, which produced 72 skills and no `_bmad/`. No fixture could
  // have caught it: it takes a `setup.py` that actually builds something.
  let dir = null;
  let file = null;
  try {
    if (pending.length) {
      dir = fsImpl.mkdtempSync(path.join(tmpDir, 'ma-agents-answers-'));
      file = path.join(dir, 'module-answers.toml');
      fsImpl.writeFileSync(file, renderAnswersToml(answered), { encoding: 'utf8', mode: 0o600 });
    } else {
      log('BMAD setup: no pending configuration questions.');
    }
    const r = run(file ? answersArgv({ ...common, file }) : setupArgv(common), { uv, env, cwd: projectRoot });
    if (r.error || r.status !== 0) {
      throw new SetupFailed(
        `setup.py${file ? ' --module-answers' : ''} failed (${r.error ? r.error.message : `exit ${r.status}`})`,
        { instructions: setupInstructions(modules, common), stdout: r.stdout, stderr: r.stderr, status: r.status }
      );
    }
    return { pending, answered, unused, ran: true, stdout: r.stdout };
  } finally {
    // Both paths, always: the file holds the answers, including site names.
    if (dir) { try { fsImpl.rmSync(dir, { recursive: true, force: true }); } catch { /* nothing left to do */ } }
  }
}

module.exports = {
  skillsRoots, installedSkillsRoots, listInstalledSkills, rootsFromEntries, mergeRoots,
  listQuestionsArgv, setupArgv, answersArgv, parseQuestionListing,
  resolveAnswers, unusedAnswers, renderAnswersToml, setupInstructions,
  headlessSetup, SetupFailed,
};
