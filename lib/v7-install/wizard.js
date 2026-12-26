'use strict';
/**
 * The interactive producer of the answer model (Story 39.2 AC1, FR298).
 *
 * The sibling of `flags.js`, and the whole of the difference between an
 * interactive install and a `--yes` one. Both end at the same
 * `normalizeAnswers()` object and the install sequence cannot tell which
 * produced it — that is what makes AC1's tree comparison a real test rather
 * than a comparison of two code paths that happen to agree today.
 *
 * `ask` is injected. The parity test drives the wizard with scripted answers
 * and compares the resulting project tree against a `--yes` run, which is only
 * possible if the prompting is a seam rather than a direct `prompts()` call.
 *
 * The six questions are the PRD's, in its order. Where a question has a flag,
 * a value already supplied is offered as the default rather than asked again
 * from scratch: `install --scope global` followed by the wizard must not
 * quietly ask for the scope a second time and get a different answer.
 */

const { SCOPES } = require('./scope');
const {
  ALWAYS, CONDITIONAL, DEFAULT_MODULES, normalizeAnswers,
} = require('./answers');
const { shortenPrompt, choicesFor } = require('./question-text');

/**
 * Tools the Skills CLI can target, with the ones it cannot reported.
 *
 * A tool with no `--agent` value is NOT an error (AC1): it is listed as
 * skipped and the install carries on. Refusing the whole install because one
 * of six editors is unsupported would be the wrong trade for a user who asked
 * for the other five.
 */
function toolChoices({ agents = require('../agents') } = {}) {
  const all = agents.getAllAgents().filter((a) => a.category === 'ide');
  const usable = [];
  const skipped = [];
  for (const a of all) {
    const target = agents.getBmadPlatformCode ? agents.getBmadPlatformCode(a.id) : a.id;
    if (target && a.skillsDir) usable.push({ id: a.id, title: a.name, target });
    else skipped.push({ tool: a.id, reason: 'no Skills CLI --agent target' });
  }
  return { usable, skipped };
}

/**
 * How each module is shown: a display name and one line of what it does.
 *
 * DECORATION ONLY. No module record carries a name or a description —
 * upstream's installer holds that text itself and it is in nothing we bundle —
 * so it has to be authored here. That makes this a second list beside the
 * bundle, which is precisely what broke `founder` (Story 39.18): a hardcoded
 * menu drifted from what could actually be installed.
 *
 * So this table cannot decide ANYTHING. The offered set comes from discovery;
 * a module with no entry here is still offered, under its bare code. An entry
 * for a code the bundle does not carry adds nothing. The worst a stale table
 * can do is show a plain name.
 */
const MODULE_LABELS = Object.freeze({
  'core-tools': { title: 'BMad Core Tools', description: 'The shared foundation every module builds on' },
  method: { title: 'BMad Method', description: 'Facilitated AI SDLC — discovery, specs, UX, architecture & build' },
  toolsmith: { title: 'BMad Toolsmith', description: 'Forge custom skills, expert personas & org BMODs — with evals' },
  tea: { title: 'BMad Test Architect', description: 'Enterprise test strategy, automation, traceability & release gates' },
  creative: { title: 'BMad Creative', description: 'Creative direction for talks, stories, decks, voice & hard problems' },
  founder: { title: 'BMad Founder', description: 'Founder & venture advisory — validation, models, pricing & decks' },
  'ma-ops': { title: 'MA Ops', description: 'Epic and sprint orchestration — dev-epic runner, sprint status' },
  'ma-standards': { title: 'MA Standards', description: 'MIL-498 documents, SQA audits and requirement-quality review' },
  'ma-knowledge': { title: 'MA Knowledge', description: 'Knowledge Atlas — a browsable site built from your planning artifacts' },
  'ma-atlassian': { title: 'MA Atlassian', description: 'Jira and Confluence over MCP, with an offline BMAD fallback' },
});

/** Upstream's modules first, then ours; anything unrecognised after, by code. */
const DISPLAY_ORDER = Object.freeze([
  'toolsmith', 'tea', 'creative', 'founder',
  'ma-ops', 'ma-standards', 'ma-knowledge', 'ma-atlassian',
]);

/** The display name and description for one code, falling back to the code. */
function labelFor(code) {
  return MODULE_LABELS[code] || { title: code, description: '' };
}

/**
 * Which modules this bundle can offer — read from the bundle, not from a list.
 *
 * Everything discovery found is offered, less the two that are always
 * installed. An offered module is therefore installable by construction: it
 * is on the menu BECAUSE it was found on disk. Before Story 39.18 the menu was
 * a hardcoded array, `founder` was on it, no record was ever found for it, and
 * choosing it ended the run with `the bundle carries no module founder`.
 *
 * `tea` and `cis` are the ones a bundle may genuinely lack, so when one is
 * missing the recorded OMISSION is printed rather than the module silently
 * vanishing. A user who expected `tea` should learn why it is not there, in
 * the run where they would have chosen it.
 */
function moduleChoices({ modules, manifest = null, moduleProblems = [] } = {}) {
  // No default. An empty Map would mean "offer nothing", and a caller that
  // forgot the argument would silently get an empty menu — the failure this
  // story exists to make impossible, inverted.
  if (!(modules instanceof Map)) {
    throw new Error('moduleChoices needs the discovered modules; the menu is built from the bundle');
  }
  const found = new Set(modules.keys());
  const choices = [...found]
    .filter((c) => !ALWAYS.includes(c))
    .sort((a, b) => {
      const ia = DISPLAY_ORDER.indexOf(a);
      const ib = DISPLAY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a < b ? -1 : 1;
    });

  const omitted = [];
  for (const code of CONDITIONAL) {
    if (found.has(code)) continue;
    // A record that IS present but unreadable must not be reported as absent:
    // "not carried by this bundle" would send the user looking for a packaging
    // problem that is really a broken record. The discovery problem is the
    // accurate reason, so it wins over the manifest's.
    const broken = moduleProblems.find((p) => new RegExp(`(^|[^a-z0-9-])${code}([^a-z0-9-]|$)`).test(p));
    if (broken) { omitted.push({ code, reason: `its record could not be read — ${broken}` }); continue; }
    const why = ((manifest && manifest.omitted) || []).find((o) => o.name === code);
    omitted.push({ code, reason: why ? why.reason : 'not carried by this bundle' });
  }
  return { choices, omitted };
}

/**
 * Run the six questions.
 *
 * @param {object} opts
 * @param {Function} opts.ask  async ({type, name, message, choices, initial}) => value
 * @param {object} [opts.preset]  answers already given by flags
 * @param {Map} [opts.modules]  discovered modules, for question 4's declarations
 * @returns {{answers: object, skippedTools: object[], omittedModules: object[]}}
 */
async function runWizard({
  ask, preset = {}, manifest = null, modules = new Map(), moduleProblems = [],
  agents = require('../agents'),
  log = () => {},
} = {}) {
  if (typeof ask !== 'function') throw new Error('runWizard needs an `ask` function');

  // 1 — scope
  //
  // `project` and `global` say nothing on their own, and the choice decides
  // which tree the modules land in. The description is part of the question
  // (Story 39.17 AC8), not decoration. Either way the `ma-agents` block is
  // injected into the project the command was run in — see `resolveScope`'s
  // note (D3) — which is the part users get wrong when guessing.
  const SCOPE_HELP = {
    project: 'this project only — modules under ./.ma-agents',
    global: 'this user, every project — modules under ~/.ma-agents',
  };
  const scope = preset.scope || await ask({
    type: 'select', name: 'scope', message: 'Install scope',
    choices: SCOPES.map((s) => ({ title: s, value: s, description: SCOPE_HELP[s] })), initial: 0,
  });

  // 2 — coding tools
  const { usable, skipped } = toolChoices({ agents });
  for (const s of skipped) log(`skipping ${s.tool}: ${s.reason}`);
  const tools = preset.tools && preset.tools.length ? preset.tools : await ask({
    type: 'multiselect', name: 'tools', message: 'Coding tools',
    choices: usable.map((t) => ({ title: t.title, value: t.id, selected: t.id === 'claude-code' })),
  });

  // 3 — modules
  const { choices, omitted } = moduleChoices({ modules, manifest, moduleProblems });
  for (const o of omitted) log(`${o.code} is not in this bundle: ${o.reason}`);
  const selected = preset.modules && preset.modules.length ? preset.modules : await ask({
    type: 'multiselect', name: 'modules', message: `Modules (${ALWAYS.join(' and ')} are always installed)`,
    choices: choices.map((c) => {
      const { title, description } = labelFor(c);
      return { title, description, value: c, selected: DEFAULT_MODULES.includes(c) };
    }),
  });
  const chosen = [...new Set([...ALWAYS, ...selected])];

  // 4 — per-module config answers, from each selected record's declarations
  //
  // The declarations are upstream's and are asked verbatim; only their
  // PRESENTATION is ours (Story 39.15). `shortenPrompt` keeps the question on
  // one line and prints the rest dimmed beneath, and `choicesFor` turns a
  // question with enumerable answers into a select. Both are in
  // `question-text.js` with the reasoning and the thresholds.
  const moduleAnswers = {};
  for (const [code, values] of Object.entries(preset.moduleAnswers || {})) {
    moduleAnswers[code] = { ...values };
  }
  for (const code of chosen) {
    const record = modules.get(code);
    for (const q of (record && record.questions) || []) {
      const held = moduleAnswers[code] && moduleAnswers[code][q.key];
      if (held !== undefined && String(held).trim() !== '') continue;
      const { message, detail } = shortenPrompt(q.prompt);
      // Printed dimmed immediately ABOVE the question, not below it: the
      // prompt owns the last line of the screen until it is answered, so
      // there is no "below" to write to. The blank line separates it from
      // the previous answer, so it reads as part of the question it belongs
      // to rather than as a trailing remark about the one before.
      if (detail) { log(''); log(detail); }
      const enumerated = choicesFor(q, { log });
      // The default is the preselected choice, or the prefilled text: either
      // way accepting it is one keystroke, so it is not restated in the
      // message (AC5). A hand-written `[default]` suffix used to do that job
      // and showed the default twice in the text case.
      const value = enumerated
        ? await ask({
          type: 'select', name: `${code}.${q.key}`, message,
          choices: enumerated.choices.map((c) => ({ title: c, value: c })),
          initial: enumerated.initial,
        })
        : await ask({
          type: 'text', name: `${code}.${q.key}`, message, initial: q.default,
        });
      const answer = value === undefined || value === null ? '' : String(value);
      if (answer.trim() === '') continue; // leave it to the declared default at setup time
      moduleAnswers[code] = { ...(moduleAnswers[code] || {}), [q.key]: answer };
    }
  }

  // 5 — an additional module source
  //
  // Asked ONCE, with "none" as the default (Story 39.15 AC6). It used to loop
  // until a blank line, which asks a first-time installer to prove a negative
  // and answers "no" for almost everyone. More than one source is still
  // reachable, by repeating `--source`, which is the scripted case this was
  // really for; a preset from that flag skips the question altogether.
  const sources = [...(preset.sources || [])];
  if (!sources.length) {
    const more = await ask({
      type: 'text', name: 'source',
      message: 'Additional module source (optional — a local folder or a Git URL; Enter for none)',
      initial: '',
    });
    const value = more === undefined || more === null ? '' : String(more).trim();
    if (value !== '') sources.push(value);
  }

  // 6 — IDE instruction injection
  //
  // The detail line is the Story 39.15 device (`wizard.js` question 4 prints
  // the same way), applied to the one question the wizard authors itself and
  // so the one question that never got it (Story 39.19 AC8).
  //
  // Three facts, in the order a person needs them: which files, what the block
  // is for, and what answering `n` costs. The last is the one that cannot be
  // guessed — the install still succeeds, so "no" looks free, and the symptom
  // is a coding tool that never learns the skills are there.
  //
  // What is deliberately NOT said: that the block is marker-fenced and leaves
  // the user's own prose alone. It reassures the person already worried about
  // a tool writing to their CLAUDE.md, and plants the worry in everyone else.
  if (preset.inject !== false) {
    log('');
    log('AGENTS.md gets a short ma-agents block (and CLAUDE.md or .clinerules where they');
    log('already exist). It tells your coding tool to start every BMAD workflow with the');
    log('`bmad` skill, and which Python the skills run on. Without it the skills are');
    log('installed but your agent will not know to use them.');
  }
  const inject = preset.inject === false ? false : await ask({
    type: 'confirm', name: 'inject', message: 'Add the ma-agents block to this project\'s instruction files?',
    initial: true,
  });

  return {
    answers: normalizeAnswers({
      scope, tools, modules: chosen, moduleAnswers, sources,
      inject: inject !== false, bundleDir: preset.bundleDir || null,
    }),
    skippedTools: skipped,
    omittedModules: omitted,
  };
}

module.exports = { toolChoices, moduleChoices, labelFor, MODULE_LABELS, runWizard };
