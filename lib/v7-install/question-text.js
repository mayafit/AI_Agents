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
 * that stops being the question is still printed, dimmed, beneath it.
 *
 * The thresholds below are set from the bundle's own data, not from taste.
 * Every declared prompt in the v7.2.0 bundle, by length:
 *
 *   35  ma-atlassian.jira_project_key      101  creative.record_folder
 *   59  ma-atlassian.planning_space        112  creative.voice_guide
 *   74  ma-atlassian.tickets_root_page     167  founder.record_folder
 *   75  ma-atlassian.planning_root_page    225  core-tools.design_system
 *   75  ma-atlassian.tickets_space         375  method.repo_topology
 *   81  ma-knowledge.atlas_output
 *
 * The split falls along authorship: everything written for a CLI is 35-112,
 * everything written for an agent is 167-375. HEAD_MAX sits in that gap, so
 * the seven short prompts are shown exactly as declared and only the three
 * agent-directed ones are shortened. Their first sentences measure 102, 134
 * and 172 characters — all of them the actual question, none of them a
 * fragment.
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
 * Some prompts open with a throwaway clause — a declaration reading
 * "Leave empty for none. <the actual question>" would otherwise be displayed
 * as "Leave empty for none", which is not a shortening but a different
 * question. Below the floor we show the full prompt.
 */
const MIN_HEAD = 40;

/**
 * A sentence boundary: terminal punctuation, whitespace, then something that
 * starts a sentence.
 *
 * The lookahead is what keeps `DESIGN.md,` and `e.g. foo` from counting: a
 * period inside a word is not followed by whitespace, and a lower-case word
 * after one does not open a sentence. Over-matching here is the dangerous
 * failure — it would cut a question in half — so the pattern errs toward
 * finding no boundary, in which case the full prompt is shown.
 */
const SENTENCE_END = /([.?!])\s+(?=[A-Z("`])/;

/**
 * Split a declared prompt into the question and the rest.
 *
 * @param {string} prompt the declaration, verbatim
 * @returns {{message: string, detail: string}} `detail` is '' when the whole
 *   prompt is the question. `message + ' ' + detail` always reconstructs the
 *   declaration, so nothing is lost.
 */
function shortenPrompt(prompt) {
  const text = String(prompt == null ? '' : prompt).trim();
  if (text.length <= HEAD_MAX) return { message: text, detail: '' };
  const m = SENTENCE_END.exec(text);
  if (!m) return { message: text, detail: '' };
  const head = text.slice(0, m.index + 1).trim();
  const rest = text.slice(m.index + m[0].length).trim();
  if (head.length < MIN_HEAD || head.length > HEAD_CEILING || !rest) {
    return { message: text, detail: '' };
  }
  return { message: head, detail: rest };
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
 * it. The declared default must be one of the choices and every choice must
 * appear in the declared prompt. A re-pin that rewrites the question fails
 * both, and the question falls back to free text with a note in the log
 * rather than offering answers upstream no longer accepts.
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
  const missing = choices.filter((c) => !prompt.includes(c));
  const fallback = (why) => {
    log(`${id}: asking as free text — ${why}. `
      + 'The declaration has changed since this table was written '
      + '(lib/v7-install/question-text.js).');
    return null;
  };
  if (missing.length) return fallback(`its prompt no longer mentions ${missing.join(', ')}`);
  const declared = String(question.default == null ? '' : question.default);
  if (declared && !choices.includes(declared)) {
    return fallback(`its declared default is ${JSON.stringify(declared)}, which is not one of them`);
  }
  const initial = declared ? choices.indexOf(declared) : 0;
  return { choices, initial };
}

module.exports = {
  shortenPrompt, choicesFor, ENUMERATED, HEAD_MAX, HEAD_CEILING, MIN_HEAD,
};
