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
  ALWAYS, SELECTABLE, CONDITIONAL, DEFAULT_MODULES, normalizeAnswers,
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
 * Which modules this bundle can offer.
 *
 * `tea` and `cis` are selectable only when the manifest lists them; when it
 * does not, the recorded OMISSION is printed rather than the module silently
 * vanishing from the list. A user who expected `tea` should learn why it is
 * not there, in the run where they would have chosen it.
 */
function moduleChoices({ manifest = null } = {}) {
  const listed = new Set((manifest && manifest.modules) || []);
  const omitted = [];
  const choices = [...SELECTABLE];
  for (const code of CONDITIONAL) {
    if (listed.has(code)) { choices.push(code); continue; }
    const why = ((manifest && manifest.omitted) || []).find((o) => o.name === code);
    omitted.push({ code, reason: why ? why.reason : 'not listed in bundle/manifest.json' });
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
  ask, preset = {}, manifest = null, modules = new Map(), agents = require('../agents'),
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
  const { choices, omitted } = moduleChoices({ manifest });
  for (const o of omitted) log(`${o.code} is not in this bundle: ${o.reason}`);
  const selected = preset.modules && preset.modules.length ? preset.modules : await ask({
    type: 'multiselect', name: 'modules', message: `Modules (${ALWAYS.join(' and ')} are always installed)`,
    choices: choices.map((c) => ({ title: c, value: c, selected: DEFAULT_MODULES.includes(c) })),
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
  const inject = preset.inject === false ? false : await ask({
    type: 'confirm', name: 'inject', message: 'Write the ma-agents block into this project\'s instruction files?',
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

module.exports = { toolChoices, moduleChoices, runWizard };
