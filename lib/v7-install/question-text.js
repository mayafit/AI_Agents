'use strict';
/**
 * How a declared config question is PRESENTED at a terminal (Story 39.15).
 *
 * The questions themselves are not ours. Each one is a `[[bmod.config_questions]]`
 * entry in a module's `bmod.toml`, read by `modules.js`, and the long ones come
 * from the pinned bmad-method. Upstream writes them for `bmad setup`, which is
 * CONVERSATIONAL: an agent reads the prompt, inspects the project and proposes
 * an answer. `repo_topology` ends "Inspect first for clues... and propose what
 * you find for the user to confirm" — an instruction addressed to that agent.
 * Piping it into a one-line text field puts 375 characters of someone else's
 * briefing in front of a person who cannot act on it.
 *
 * So this module changes the PRESENTATION and never the declaration. We pin
 * bmad-method; we do not patch its text. Nothing is dropped either: the part
 * that stops being the question is still printed, dimmed, alongside it —
 * immediately above, because the prompt owns the last line of the screen
 * until it is answered.
 *
 * The thresholds below are set from the bundle's own data, not from taste.
 * The eight prompts the installer can actually ask — `discoverModules` reads
 * `bmod-*` records only — by length:
 *
 *   35  ma-atlassian.jira_project_key      75  ma-atlassian.tickets_space
 *   59  ma-atlassian.planning_space        81  ma-knowledge.atlas_output
 *   74  ma-atlassian.tickets_root_page    225  core-tools.design_system
 *   75  ma-atlassian.planning_root_page   375  method.repo_topology
 *
 * The split falls along authorship: everything written for a CLI is 35-81,
 * everything written for an agent is 225-375, and HEAD_MAX sits in that gap.
 * Three further declarations in the bundle are NOT in `bmod-*` folders, so
 * nothing asks them today — `creative.record_folder` (101),
 * `creative.voice_guide` (112) and `founder.record_folder` (167). They are
 * worth reading as the shape of what a re-pin could bring, and they are the
 * reason HEAD_MAX is 120 rather than anywhere in the wide 81-225 gap: at 120
 * the two short ones would still be shown whole, `voice_guide` keeping the
 * "Leave empty to use…" sentence a lower threshold would hide.
 *
 * The three long prompts' first sentences measure 102, 134 and 172
 * characters — all of them the actual question, none of them a fragment.
 */

/**
 * At or under this, the prompt IS the question and is shown whole.
 * Above it, we look for a sentence boundary to cut at.
 */
const HEAD_MAX = 120;

/**
 * A first sentence longer than this is not an improvement worth the risk of
 * hiding text, so the full prompt is shown instead. Nothing in the bundle
 * reaches it today (the longest head is 172); it exists so a future re-pin
 * that writes one enormous sentence degrades to "show it all" rather than to
 * "show 400 characters and hide another 400".
 */
const HEAD_CEILING = 200;

/**
 * A first sentence shorter than this is assumed not to be the question.
 *
 * It catches the case AC2 names — a declaration opening "Leave empty for
 * none." would otherwise be displayed as exactly that, which is not a
 * shortening but a different question. It is a floor and nothing cleverer:
 * a prompt that opens with a LONG preamble and asks its question second
 * would still lead with the preamble. Nothing in the bundle does, and the
 * alternative (guessing which sentence is the question) is the kind of rule
 * that is wrong in silence.
 */
const MIN_HEAD = 40;

/**
 * A candidate sentence boundary: terminal punctuation, whitespace, then
 * something that could start a sentence.
 *
 * CANDIDATE, not verdict. The lookahead alone is not enough — `e.g. ABC` and
 * `etc. A folder` both match it, and cutting there produces a question
 * ending in "e.g." Each candidate is therefore checked by `usableHead()`
 * before it is used, and the search moves on to the next one if it fails.
 * Over-matching is the dangerous failure here, because it cuts a question in
 * half, so every doubt resolves to showing the whole prompt.
 */
const SENTENCE_END = /([.?!])\s+(?=[A-Z("`])/g;

/** Abbreviations that end in a period and are not ends of sentences. */
const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|cf|approx|incl|no|fig|al|ref)\.$/i;

/**
 * Is this candidate head a question a person can read on its own?
 *
 * Unbalanced brackets or an odd number of backticks mean the cut landed
 * inside a parenthetical, which reads as a typo and leaves an orphan `)`
 * opening the detail line.
 */
function usableHead(head) {
  if (head.length < MIN_HEAD || head.length > HEAD_CEILING) return false;
  if (ABBREVIATION.test(head)) return false;
  let depth = 0;
  for (const ch of head) {
    if (ch === '(') depth += 1;
    else if (ch === ')') { depth -= 1; if (depth < 0) return false; }
  }
  if (depth !== 0) return false;
  return (head.split('`').length - 1) % 2 === 0;
}

/**
 * Split a declared prompt into the question and the rest.
 *
 * @param {string} prompt the declaration, verbatim
 * @returns {{message: string, detail: string}} `detail` is '' when the whole
 *   prompt is the question. Every word of the declaration is in one part or
 *   the other — `message` and `detail` differ from it only in the whitespace
 *   at the seam — so nothing is lost.
 */
function shortenPrompt(prompt) {
  const text = String(prompt == null ? '' : prompt).trim();
  if (text.length <= HEAD_MAX) return { message: text, detail: '' };
  SENTENCE_END.lastIndex = 0;
  let m;
  while ((m = SENTENCE_END.exec(text)) !== null) {
    const head = text.slice(0, m.index + 1).trim();
    const rest = text.slice(m.index + m[0].length).trim();
    if (rest && usableHead(head)) return { message: head, detail: rest };
    if (head.length > HEAD_CEILING) break; // every later cut is longer still
  }
  return { message: text, detail: '' };
}

/**
 * Upstream questions whose answers are an enumeration — AC4's option (a).
 *
 * `repo_topology` has exactly two valid answers and upstream's schema has no
 * `choices` key to say so. A free-text field accepts `mono`, `Monorepo` or a
 * typo, `setup.py` stores whatever it is given, and the method then misreads
 * it for the rest of the sprint. The fix is a select.
 *
 * Why a named table rather than deriving the choices from the prompt's
 * backtick literals: derivation reads whatever the sentence happens to quote.
 * The day upstream writes a third topology into the prose, or quotes a file
 * name, the derived list is silently wrong in a way nobody can see — and a
 * select is worse than a text field when its list is incomplete, because the
 * right answer becomes untypable. An explicit table is wrong only in ways a
 * reader can check.
 *
 * Why it does not rot (AC4): the table is a CLAIM about a declaration, and
 * `choicesFor` verifies the claim against the live declaration before using
 * it. The declared default must be one of the choices, and the choices must
 * be EXACTLY the bare-word literals the prompt quotes in backticks. Equality,
 * not "each one appears somewhere": a prompt that gains a third topology, or
 * renames `monorepo` to `monorepos`, fails the check. That is the dangerous
 * direction — an incomplete select makes the right answer untypable — and a
 * substring test would have waved both through. A failed check falls back to
 * free text with a note in the log rather than offering answers upstream no
 * longer accepts.
 * `test/install-question-presentation.test.js` asserts the same claim against
 * the built bundle, so the re-pin is caught at test time too.
 */
const ENUMERATED = new Map([
  ['method.repo_topology', ['monorepo', 'polyrepo']],
]);

/**
 * The choices for a declared question, or null if it is free text.
 *
 * @param {object} question a `modules.js` question: {module, key, prompt, default}
 * @returns {{choices: string[], initial: number}|null}
 */
function choicesFor(question, { log = () => {} } = {}) {
  if (!question || !question.key) return null;
  const id = `${question.module}.${question.key}`;
  const choices = ENUMERATED.get(id);
  if (!choices) return null;

  const prompt = String(question.prompt || '');
  const fallback = (why) => {
    log(`${id}: asking as free text — ${why}. `
      + 'The declaration has changed since this table was written '
      + '(lib/v7-install/question-text.js).');
    return null;
  };

  // The values a prompt quotes in backticks, excluding the ones that are
  // plainly not answers: `.git`, `_bmad-output` and the like are file names,
  // and no enumerated answer in this schema looks like one.
  const quoted = [...new Set(
    [...prompt.matchAll(/`([a-z][a-z0-9-]*)`/g)].map((m) => m[1]),
  )].sort();
  const expected = [...choices].sort();
  if (quoted.join('|') !== expected.join('|')) {
    return fallback(`its prompt quotes ${quoted.length ? quoted.join(', ') : 'no bare values'} `
      + `and the table says ${expected.join(', ')}`);
  }

  const declared = String(question.default == null ? '' : question.default);
  if (declared && !choices.includes(declared)) {
    return fallback(`its declared default is ${JSON.stringify(declared)}, which is not one of them`);
  }
  // With no declared default the first choice is preselected, because a
  // select has to start somewhere. That is a weaker promise than AC5's
  // "the default is one keystroke away" and the caller cannot tell the two
  // apart — but no enumerated question in the table declares no default,
  // and if one ever does, it belongs in the declaration, not here.
  const initial = declared ? choices.indexOf(declared) : 0;
  return { choices, initial };
}

module.exports = {
  shortenPrompt, choicesFor, ENUMERATED, HEAD_MAX, HEAD_CEILING, MIN_HEAD,
};
