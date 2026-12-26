'use strict';
/**
 * The install answers (Story 39.2 AC1 and AC2, FR298).
 *
 * FR298 requires that an interactive install and a `--yes` install with equal
 * answers produce the same result. The way to make that true by construction,
 * rather than by testing two code paths and hoping, is to give the install
 * sequence exactly ONE input type: this module defines it, the wizard and the
 * flags are two producers of it, and no install step reads a flag or asks a
 * question of its own. The forbidden shape is the common one — a wizard that
 * assembles state while the headless path re-derives it separately — because
 * the two then drift one question at a time.
 *
 * The `--answers` file is parsed STRICTLY: one table per module code, flat
 * `key = "value"` pairs. Anything else is refused by name rather than guessed
 * at. An installer that half-understands its own input format writes a project
 * the user did not ask for, and this one runs where there is no network to
 * repair it from.
 */

const fs = require('fs');

// `modules.js` reads records and nothing here; no cycle.
const { requiredGaps } = require('./modules');

/** Modules every install takes; not selectable, not refusable. */
const ALWAYS = Object.freeze(['core-tools', 'method']);

/**
 * Module codes `--modules` recognises.
 *
 * NOT the wizard's menu, and NOT a promise that the bundle carries them. The
 * menu is built from what `discoverModules` actually finds (Story 39.18); this
 * list only catches a typo at flag-parse time, before any bundle is read. The
 * authority on what can be installed is the bundle, and a code that gets past
 * here but is not in it still fails by name in `runInstall`.
 *
 * It said "always present in the bundle" until 2026-12-26, and the wizard
 * offered it verbatim. `founder` was on it, no record was ever found for it,
 * and picking it ended the install with `the bundle carries no module
 * founder`. Keep this list permissive; never let it decide what is offered.
 */
const SELECTABLE = Object.freeze([
  'toolsmith', 'creative', 'founder', 'ma-ops', 'ma-standards', 'ma-knowledge', 'ma-atlassian',
]);

/** Carried only by some bundles; when absent the recorded omission is printed. */
const CONDITIONAL = Object.freeze(['tea', 'cis']);

/**
 * The default selection: what `--yes` installs, and what the wizard offers
 * pre-ticked.
 *
 * `ma-knowledge` was removed on 2026-12-19 (Story 39.17, PO decision). It is
 * still `SELECTABLE`; it is no longer taken by a user who did not ask for it.
 * The two changes had to land together: until Story 39.17 the wizard could not
 * reach its modules question at all, so dropping the module from this list on
 * its own would have left it neither default nor offerable — uninstallable
 * interactively. This list is only a sensible default BECAUSE the question
 * that overrides it now actually gets asked.
 *
 * NOTE for `--yes`: a headless install no longer writes a Knowledge Atlas.
 * Anything that relied on it must pass `--modules ma-knowledge` explicitly.
 */
const DEFAULT_MODULES = Object.freeze(['core-tools', 'method', 'ma-ops', 'ma-standards']);

/**
 * `ma-atlassian` answers that have no sensible default.
 *
 * An empty one produces a module bound to nothing, so `--yes` stops rather than
 * defaulting — a refusal is recoverable, a module that silently binds to
 * nothing is discovered weeks later.
 *
 * NO LONGER THE GUARD'S ONLY SOURCE (Story 39.19). The records extend it,
 * through `questionRequired`; this stays as the floor beneath them, because a
 * record thin enough to declare no questions must not be able to switch the
 * guard off. It agrees with what the bundle declares today, and a test fails
 * if that stops being true.
 */
const MA_ATLASSIAN_REQUIRED = Object.freeze(['jira_project_key', 'planning_space']);

/**
 * `ma-atlassian` answers the module no longer has (FR300, Decision P5-12.6;
 * Story 40.4).
 *
 * The module asked nine config questions and asks five. Four went: an Atlassian
 * MCP server holds the site, its own identity and its credentials, so none of
 * them is anything the installer can usefully ask. An `--answers` file written
 * for the old shape must be REFUSED rather than quietly ignored — an ignored
 * key looks exactly like an accepted one at the terminal, and the user finds
 * out weeks later that the value they supplied went nowhere.
 *
 * This is the only place in `lib/` that names them; `test/atlassian-removed-answers.test.js`
 * fences the rest of `lib/`, `bin/` and `test/` and exempts this declaration by
 * path, with the module-side fence in `ma-bmad-extensions`.
 */
const MA_ATLASSIAN_REMOVED = Object.freeze({
  jira_site: 'the Atlassian MCP server holds the Jira site',
  jira_mcp_server: 'the agent uses the Atlassian MCP tools it has; there is nothing to name',
  confluence_site: 'the Atlassian MCP server holds the Confluence site',
  confluence_mcp_server: 'the agent uses the Atlassian MCP tools it has; there is nothing to name',
});

const KNOWN_MODULES = Object.freeze([...ALWAYS, ...SELECTABLE, ...CONDITIONAL]);

// ─── the --answers file ──────────────────────────────────────────────────────

const TABLE_RE = /^\[\s*("?)([A-Za-z0-9_-]+)\1\s*\]$/;
/**
 * A key may be dotted: `setup.py` reports pending question keys as dotted paths
 * (`tickets.site`), and an `--answers` file that could not name one would leave
 * that question unanswerable headlessly. Each part is checked separately, so
 * `a..b` and a leading or trailing dot are still refused.
 */
const PAIR_RE = /^([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\s*=\s*(.+)$/;

/** A TOML basic string, a bare boolean or a bare integer. Nothing else. */
function parseScalar(raw, where, line) {
  const v = raw.trim();
  if (/^"([^"\\]|\\.)*"$/.test(v)) {
    return v.slice(1, -1).replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\' }[c] ?? c));
  }
  if (/^'[^']*'$/.test(v)) return v.slice(1, -1);
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+$/.test(v)) return Number(v);
  throw new Error(
    `${where}:${line}: ${JSON.stringify(v)} is not a value this file may contain. `
    + 'Use a quoted string, true, false, or an integer.'
  );
}

/**
 * Parse an `--answers` file into `{ <module code>: { key: value } }`.
 *
 * Strict on purpose: an unknown module code, a key outside a table, an array,
 * an inline table or a multi-line string is an error naming the line.
 */
function parseAnswersToml(text, where = '--answers') {
  const out = {};
  let table = null;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const n = i + 1;
    const trimmed = line.replace(/\s+#.*$/, '').trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const t = TABLE_RE.exec(trimmed);
    if (t) {
      table = t[2];
      if (!KNOWN_MODULES.includes(table)) {
        throw new Error(`${where}:${n}: [${table}] is not a module code; expected one of ${KNOWN_MODULES.join(', ')}`);
      }
      out[table] ||= {};
      continue;
    }
    if (trimmed.startsWith('[')) {
      throw new Error(`${where}:${n}: ${JSON.stringify(trimmed)} is not a plain [module-code] table header`);
    }
    const p = PAIR_RE.exec(trimmed);
    if (!p) throw new Error(`${where}:${n}: ${JSON.stringify(trimmed)} is not a key = value pair`);
    if (!table) throw new Error(`${where}:${n}: ${p[1]} is outside any [module-code] table`);
    if (Object.prototype.hasOwnProperty.call(out[table], p[1])) {
      throw new Error(`${where}:${n}: ${table}.${p[1]} is set twice`);
    }
    if (table === 'ma-atlassian' && Object.prototype.hasOwnProperty.call(MA_ATLASSIAN_REMOVED, p[1])) {
      throw new Error(
        `${where}:${n}: ma-atlassian.${p[1]} no longer exists: the module does not ask for it `
        + `(${MA_ATLASSIAN_REMOVED[p[1]]}). Remove the line; ma-atlassian asks only for `
        + 'jira_project_key, planning_space, planning_root_page, tickets_space and tickets_root_page.'
      );
    }
    out[table][p[1]] = parseScalar(p[2], where, n);
  }
  return out;
}

function readAnswersFile(file) {
  if (!fs.existsSync(file)) throw new Error(`--answers file not found: ${file}`);
  return parseAnswersToml(fs.readFileSync(file, 'utf8'), file);
}

// ─── the answer model ────────────────────────────────────────────────────────

/**
 * The canonical answers. Both producers return exactly this, and the install
 * sequence reads nothing else.
 */
function normalizeAnswers({
  scope = 'project', tools = [], modules = DEFAULT_MODULES,
  moduleAnswers = {}, sources = [], inject = true, bundleDir = null,
} = {}) {
  const selected = [...new Set([...ALWAYS, ...modules])];
  // One stable order, so two runs with the same answers also ADD in the same
  // order — part of what makes AC1's tree comparison meaningful.
  selected.sort((a, b) => KNOWN_MODULES.indexOf(a) - KNOWN_MODULES.indexOf(b));
  return {
    scope,
    tools: [...new Set(tools)].sort(),
    modules: selected,
    moduleAnswers: Object.fromEntries(
      Object.entries(moduleAnswers).map(([k, v]) => [k, { ...v }]).sort(([a], [b]) => (a < b ? -1 : 1))
    ),
    sources: [...sources],
    inject: Boolean(inject),
    bundleDir,
  };
}

/**
 * Problems that must stop the install BEFORE anything is written.
 *
 * `yes` matters for exactly one rule: interactively the wizard can still ask
 * for a missing `ma-atlassian` answer, so it is not yet an error; with `--yes`
 * there is nobody to ask and defaulting would be wrong, so it is.
 */
function validateAnswers(answers, {
  yes = false, manifest = null, knownModules = null, agents = require('../agents'),
} = {}) {
  const problems = [];
  if (!['project', 'global'].includes(answers.scope)) {
    problems.push(`--scope ${JSON.stringify(answers.scope)} is not project or global`);
  }

  // The BUNDLE decides which modules exist, whenever the caller has read it.
  //
  // `KNOWN_MODULES` is only the fallback for a caller with no bundle in hand,
  // where it catches a typo. Letting it decide when the bundle IS available
  // rebuilds the Story 39.18 defect one layer down: the wizard would offer a
  // discovered module and this would then refuse it, which is the same dead
  // end as `founder`, moved from `runInstall` to here — and the message would
  // be false, because the bundle can install it and only this list cannot.
  const known = knownModules
    ? (knownModules instanceof Map ? [...knownModules.keys()] : [...knownModules])
    : null;
  for (const m of answers.modules) {
    if (known) {
      if (!known.includes(m)) {
        problems.push(`${m} is not a module this bundle carries; it has ${known.slice().sort().join(', ')}`);
      }
    } else if (!KNOWN_MODULES.includes(m)) {
      problems.push(`${m} is not a module this bundle can install`);
    }
  }
  if (manifest) {
    const listed = new Set(manifest.modules || []);
    for (const m of answers.modules) {
      if (!CONDITIONAL.includes(m)) continue;
      if (listed.has(m)) continue;
      const omission = (manifest.omitted || []).find((o) => o.name === m);
      problems.push(omission
        ? `${m} is not in this bundle: ${omission.reason}`
        : `${m} is not in this bundle (not listed in manifest.json)`);
    }
  }
  // Story 39.16 AC2 — a RETIRED tool id stops the install here, before
  // anything is written, naming the tool and the release that dropped it.
  //
  // Only a retired id. An id the registry simply does not know stays on
  // Story 39.2's path: `resolveTools` files it under "no Skills CLI --agent
  // target", records it in `skippedTools`, warns, and installs for the tools
  // that do work. That was a deliberate decision — a typo in one of five
  // `--tools` entries should not throw the other four away — and this story
  // is not the place to overturn it.
  //
  // The two cases differ in what we KNOW. A retired id is one we recognise:
  // we can say what happened, when, and what to use instead, and a user who
  // types it is not making a typo but running a command that worked last
  // month. Reporting that as "no Skills CLI --agent target" halfway through
  // an install, and then printing `Installed.`, is how `--tools roo-code`
  // produced an empty project for the whole of 4.0.0-beta.4.
  //
  // (That `--tools banana` still exits 0 having installed nothing for banana
  // is a real weakness of the 39.2 contract, and it is not this story's.)
  const retiredGiven = answers.tools
    .map((t) => ({ id: t, rec: agents.getRetiredAgent ? agents.getRetiredAgent(t) : null }))
    .filter((x) => x.rec);
  if (retiredGiven.length) {
    const supported = agents.getAllAgents()
      .filter((a) => a.category === 'ide')
      .map((a) => a.id)
      .sort();
    for (const { id, rec } of retiredGiven) {
      problems.push(
        `${id} (${rec.name}) is no longer supported: ma-agents ${rec.retiredIn} removed it. `
        + `The supported tools are ${supported.join(', ')}.`
      );
    }
  }
  // The headless required-answer guard (Story 39.19 AC11).
  //
  // It used to be `MA_ATLASSIAN_REQUIRED`: two keys of one module, hardcoded
  // here. That is the same shape of fault Story 39.18 fixed in the menu — a
  // list in the installer beside a list in the bundle, with nothing forcing
  // them to agree — and it fails the same way. A re-pin that marks a third
  // question required, or any other module that marks one, would be guarded
  // by nothing and nobody would learn of it until a module bound to nothing.
  //
  // So the records now decide, through the same `required` rule the block
  // uses — and the constant stays as a FLOOR rather than a fallback. That is
  // deliberate and it is the second lesson of 39.18: a rule derived from data
  // is only as good as the data. A record that is thin, truncated or
  // unreadable yields no required questions and would silently take the guard
  // with it, turning a refusal into a module bound to nothing. The floor
  // cannot do that. The records can only ADD to it.
  //
  // The two can therefore drift only in one direction — the constant demanding
  // something the bundle no longer marks required — and the bundle-backed
  // tripwire in `install-required-config.test.js` fails when they do.
  if (yes) {
    const records = knownModules instanceof Map ? knownModules : null;
    const gaps = records ? requiredGaps(answers.modules, records, answers.moduleAnswers) : [];
    if (answers.modules.includes('ma-atlassian')) {
      const given = answers.moduleAnswers['ma-atlassian'] || {};
      const floor = MA_ATLASSIAN_REQUIRED.filter((k) => !String(given[k] ?? '').trim());
      const found = gaps.find((g) => g.module === 'ma-atlassian');
      if (found) found.keys = [...new Set([...found.keys, ...floor])].sort();
      else if (floor.length) gaps.push({ module: 'ma-atlassian', keys: [...floor] });
    }
    for (const { module: code, keys } of gaps.sort((a, b) => (a.module < b.module ? -1 : 1))) {
      problems.push(
        `--yes cannot install ${code}: ${keys.join(', ')} ${keys.length === 1 ? 'has' : 'have'} no value. `
        + 'These have no sensible default; an empty one binds the module to nothing. '
        + `Give them in --answers under [${code}], or install without --yes and answer the questions.`
      );
    }
  }
  return problems;
}

module.exports = {
  ALWAYS, SELECTABLE, CONDITIONAL, DEFAULT_MODULES, KNOWN_MODULES,
  MA_ATLASSIAN_REQUIRED, MA_ATLASSIAN_REMOVED,
  parseAnswersToml, readAnswersFile, normalizeAnswers, validateAnswers,
};
