'use strict';
/**
 * Step 8: the `ma-agents` instruction block (Story 39.2 AC8, FR301).
 *
 * Three writers share these files — the installer, `ma-standards-apply` and
 * upstream `bmad-project-context` — and none may touch another's markers or the
 * user's prose. Story 36.5 built the splice that makes that true byte for byte;
 * this module is only the installer's half of the arrangement: WHICH files get
 * the block, WHAT it says, and when it is deliberately skipped.
 *
 * The import rule is the one that surprises people. A `CLAUDE.md` whose every
 * non-blank line is an `@<file>` import is a pointer, not a document: one of
 * those pointers loads `AGENTS.md`, which already carries the block, so writing
 * a second copy here would put the same instructions in front of the agent
 * twice and make the user's own deliberate indirection look broken. The skip is
 * REPORTED rather than silent, because a block that does not appear where
 * someone expected it is otherwise indistinguishable from a bug.
 */

const fs = require('fs');
const path = require('path');


const {
  MA_AGENTS_MARKERS, spliceFile, removeFile, findBlock, managedBody, MarkerBlockError,
} = require('../inject/marker-block');

/** Always written, created when absent — the file every tool can be pointed at. */
const PRIMARY = 'AGENTS.md';

/**
 * Written only when they already exist (or are named): creating them would
 * enable a tool the user never installed.
 *
 * `.roomodes` is absent on purpose. It is structural JSON, not prose with
 * markers, and the installer's block has no `customModes` form; Story 37.2
 * owns that file for `ma-standards`.
 */
const OPTIONAL = Object.freeze(['CLAUDE.md', '.clinerules', path.posix.join('.github', 'copilot-instructions.md')]);

/** `@<file>` on a line of its own — a CLAUDE.md import. */
const IMPORT_LINE = /^@[^\s@][^\s]*$/;

/**
 * The spellings of an import that loads `AGENTS.md` from the project root.
 *
 * Matched on the whole trimmed line, never as a substring: `@AGENTS.md.bak` and
 * a sentence mentioning `@AGENTS.md` are both NOT imports, and treating either
 * as one would silently stop writing the block into a file that needs it.
 */
const PRIMARY_IMPORTS = Object.freeze(['@AGENTS.md', '@./AGENTS.md']);

/**
 * True when every non-blank line of `text` is an `@<file>` import.
 *
 * An empty or whitespace-only file is NOT import-only: it points nowhere, so
 * nothing else carries the block for it and it is a normal target.
 */
function isImportOnly(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
  return lines.length > 0 && lines.every((l) => IMPORT_LINE.test(l));
}

/**
 * True when `text` has a line that is exactly an import of `AGENTS.md`.
 *
 * Story 39.7 AC5 (Story 36.5's mitigation (a)). Wider than `isImportOnly`:
 * a `CLAUDE.md` of prose PLUS `@AGENTS.md` already loads everything
 * `AGENTS.md` holds, so a second copy of the block here is the duplicate that
 * every observed adopt run proposed to remove. Writing it anyway is what makes
 * the loop a loop — the installer re-appends, the next adopt run deletes it
 * again, and the skill's own proposal says so out loud.
 */
function importsPrimary(text) {
  // CASE-INSENSITIVELY. On NTFS and APFS — the two platforms this installer
  // actually ships to — `@agents.md` loads `AGENTS.md` just as `@AGENTS.md`
  // does. Matching only the exact case would write a second copy of the block
  // into a `CLAUDE.md` that already imports the first, which is the duplicate
  // every observed adoption run proposed to delete.
  const wanted = PRIMARY_IMPORTS.map((p) => p.toLowerCase());
  return String(text).split(/\r?\n/).some((l) => wanted.includes(l.trim().toLowerCase()));
}

/**
 * The block body.
 *
 * It states the three things a coding tool needs and nothing else: who wrote
 * it, how to start (the `bmad` skill), and the uv configuration a skill
 * activation reads.
 *
 * `UV_PYTHON_INSTALL_DIR` was here until Story 39.11, because uv rejects it in
 * `uv.toml` and the block was the only place a tool could learn it. There is
 * now no managed interpreter directory to name: the bundle ships uv and the
 * wheels, and the Python is the machine's own, which `uv.toml`'s
 * `python-preference = "only-system"` selects.
 *
 * Story 39.19 adds a conditional tail: one remark per module installed without
 * a required answer (`unconfiguredLines`). It is the only part of the body that
 * depends on what the user typed, and with no gaps the body is byte-identical
 * to what it was before that story.
 *
 * Story 39.7 AC3 adds ONE line, and nothing else: the tool-managed notice,
 * first inside the markers, supplied by `managedBody` so both block owners
 * carry the same statement from the same place. AC8 fences the rest of the
 * text — Epic 26 owns what a block says, not this story.
 */
/**
 * The behavioural rules every install writes (Story 41.3).
 *
 * RESTORED, NOT NEW. 3.x wrote these from
 * `lib/templates/instruction-block-universal.template.md` (text-vs-files and
 * phase discipline, applied regardless of profile, FR174) and
 * `instruction-block-onprem.template.md` (the prohibitions, when
 * `profile: on-prem`, FR177). The move to v7 dropped both templates: the
 * modules were carved from the 3.x SKILL set and this is installer behaviour,
 * so it fell outside the carve and outside every Phase 5 gate. A PO reading an
 * installed `AGENTS.md` found it after 4.0.0 shipped.
 *
 * BOTH TEMPLATE FILES STILL SHIP, and that is not an oversight left standing
 * (41.3 AC7). `lib/installer.js` and its tests still read them; that installer
 * is unreachable from the CLI but deliberately retained and unit-testable,
 * like every other 3.x handler. Deleting the templates would break it. The
 * text below is NOT generated from them - it is a deliberate re-cut, shorter
 * and with the tool rule rephrased - so the two will drift, and the 3.x copies
 * are history rather than a source of truth.
 *
 * WHY HERE AND NOT IN A DOCUMENT. This block is the only text an agent reads
 * on EVERY run - `AGENTS.md` always, plus `CLAUDE.md`, `.clinerules` and
 * `.github/copilot-instructions.md` when present. A rule an agent must follow
 * unprompted cannot live in `docs/`, which only a human opens. The material
 * that genuinely IS operator configuration - vLLM flags, quantization,
 * sampling - is documentation and already lives in
 * `docs/deployment/vllm-nemotron.md` (FR179). It is not repeated here.
 *
 * NO PROFILE. 3.x gated the prohibitions behind `profile: on-prem`. They are
 * unconditional now, because none of them is actually model-specific once the
 * tool rule is phrased correctly, and a rule that only reaches projects which
 * remembered to pick a profile protects almost nobody. The one genuinely
 * model-dependent directive, `/no_think`, is deliberately NOT here: the PO
 * reports the on-prem models in use no longer need it (FR177's `/no_think`
 * clause and FR178 are withdrawn in the PRD with that reason). It is also the
 * only rule whose absence is merely cosmetic - a longer reasoning trace, where
 * the rules below prevent wrong writes and fabricated tool calls.
 *
 * THE TOOL RULE IS REPHRASED, AND THAT IS THE POINT. 3.x said "do NOT emit
 * tool calls named `str_replace_editor`". That is WRONG for Claude Code, where
 * those tool families are real, and it cannot be fixed by writing a different
 * text to `CLAUDE.md`, because `AGENTS.md` is read by Claude Code too (see
 * PRIMARY_IMPORTS). Phrased as "only what your host exposes" it is true for
 * every agent and every model, and needs no branch.
 *
 * KEEP IT SHORT. Every line here is paid for on every turn of every agent in
 * the project, alongside upstream's block and `ma-standards`'. Anything that
 * can be a reference rather than a standing instruction belongs in `docs/`.
 */
const BEHAVIOUR_RULES = Object.freeze([
  '### Respond in TEXT vs. create FILES',
  '',
  'Answer in text unless a file is what was asked for. Defaulting to a file'
  + ' when the user asked a question is a common failure.',
  '',
  '- Write or change FILES for `create`, `write`, `generate`, `build`,'
  + ' `implement`, `add`, `refactor`, `fix`, `update <file>`.',
  '- Answer in TEXT for `what do you think`, `how should we`, `discuss`,'
  + ' `explain`, `why`, `should I`, `compare`, `recommend`.',
  '- If unsure, answer in TEXT. A text answer can become a file on request; an'
  + ' unwanted file cannot be cleanly undone.',
  '- Never write `response.md`, `output.md` or any similar scratch file as a'
  + ' reply. A reply belongs in the conversation.',
  '- Before writing to a path the user has not named, say the path and wait,'
  + ' unless the task makes it unambiguous.',
  '',
  '### Stay inside the project',
  '',
  '- Never create or modify files under `~/.claude/`, `~/.cache/`,'
  + ' `~/Library/`, `~/AppData/`, `%APPDATA%`, or any path outside the project'
  + ' root. Those writes leak between projects.',
  '- Write outside the project root only when the user gives the absolute path'
  + ' in the request.',
  '',
  '### Use only the tools your host exposes',
  '',
  '- Call only tools this host actually offers. Do not invent editor or'
  + ' computer tools remembered from elsewhere; a fabricated call is a'
  + ' tool-not-found error at best and a silent no-op at worst.',
  '',
  '### BMAD phase discipline',
  '',
  '- Respect the declared phase, set by the active skill, the story status or'
  + ' the user. When none of those says, ask before assuming.',
  '- In a planning phase produce planning artefacts, not code.',
  '- Never back-date planning documents for code that already exists. Say the'
  + ' gap is there instead.',
]);

function blockBody({ version, modules = [], uvConfig, requiredPython, unconfigured = [] }) {
  if (!version) throw new Error('blockBody needs the installer version');
  if (!uvConfig) throw new Error('blockBody needs uvConfig');
  // Not defaulted (Story 39.14): the block states the exact `UV_PYTHON` an
  // activation uses, so a stale default here would print a value the install
  // does not set, in the one file a coding tool reads on every run.
  if (!requiredPython) throw new Error('blockBody needs requiredPython, from readPythonSupport');
  return managedBody('ma-agents', [
    '## ma-agents',
    '',
    `Installed by ma-agents ${version}. Modules: ${modules.join(', ')}.`,
    '- Entry point: invoke the `bmad` skill for every BMAD workflow.',
    // One line, two variables, as before Story 39.11 - which swapped
    // UV_PYTHON_INSTALL_DIR for UV_PYTHON. uv.toml can carry neither. The
    // reasoning lives in docs/on-prem-runtime.md, not in every project's
    // instruction file: this text is read by a coding tool on every run.
    // QUOTED, and that is not cosmetic (Story 39.14). The value is now a
    // specifier containing `>` and `<`, and a coding tool that pastes
    // `UV_PYTHON=>=3.11,<3.14` into a shell gets two redirections, a stray
    // file named `=3.11,` and an EMPTY UV_PYTHON - which silently disables
    // the very guard this line exists to state.
    `- Skill activations read \`UV_CONFIG_FILE=${uvConfig}\` and \`UV_PYTHON='${requiredPython}'\`.`,
    ...unconfiguredLines(unconfigured),
    '',
    ...BEHAVIOUR_RULES,
  ].join('\n'));
}

/**
 * The unconfigured-module remarks (Story 39.19 AC3, AC4).
 *
 * WRITTEN AS AN INSTRUCTION TO CHECK, NEVER AS A CLAIM ABOUT STATE. That is
 * the whole design of this line and it is not a style choice. The block is
 * rewritten by an install and by nothing else, while the fix it recommends —
 * `bmad setup <module>` — fills the answers in without touching `AGENTS.md`.
 * So the moment the user does what the line asks, a line phrased
 * "`planning_space` is unset" becomes false, and stays false in front of every
 * agent that reads the file until the next install. Phrased as "check, then
 * ask if still unset", a stale line costs one `resolve_config.py` read and
 * removes itself from the agent's concern.
 *
 * One line per module, not per key: the fix is per module, and a project that
 * skipped five answers should not get five lines.
 */
function unconfiguredLines(unconfigured) {
  const out = [];
  for (const u of unconfigured || []) {
    if (!u || !u.module || !u.keys || !u.keys.length) continue;
    const keys = u.keys.map((k) => `\`${k}\``).join(', ');
    out.push(
      `- \`${u.module}\` was installed without ${u.keys.length > 1 ? 'answers' : 'an answer'} `
      // "any skill of X" rather than a `X-*` glob: the glob is right for our
      // own modules and wrong for every upstream one, where the skills are not
      // named after the module (`method` ships `bmad-facilitate`).
      + `for ${keys}. Before running any skill of \`${u.module}\`, check whether `
      + `${u.keys.length > 1 ? 'they are' : 'it is'} set; if not, ask the user for `
      + `${u.keys.length > 1 ? 'them' : 'it'} and run \`bmad setup ${u.module}\`.`
    );
  }
  return out;
}

/**
 * The files this install would write, each with why.
 *
 * Returned rather than acted on so the wizard can show the list, and so the
 * decision is testable without a project tree.
 */
function targets({ projectRoot, extra = [], fsImpl = fs }) {
  const out = [{ file: PRIMARY, abs: path.join(projectRoot, PRIMARY), reason: 'always written' }];
  const named = new Set(extra);
  const seen = new Set([PRIMARY]);
  for (const rel of [...OPTIONAL, ...extra]) {
    if (seen.has(rel)) continue;
    seen.add(rel);
    const abs = path.join(projectRoot, rel);
    if (named.has(rel)) out.push({ file: rel, abs, reason: 'named' });
    else if (fsImpl.existsSync(abs)) out.push({ file: rel, abs, reason: 'present' });
  }
  return out;
}

/**
 * Write the block into every target that should have it.
 *
 * @returns {{written: {file,action}[], skipped: {file,reason}[], disabled: boolean}}
 */
/**
 * True when `abs` is a regular file. A target that exists as a directory is
 * not writable by `spliceFile`, and asking `readFileSync` to find out costs an
 * EISDIR that aborts the run (see the call site).
 *
 * Defensive about `fsImpl`: callers inject fakes, and an older fake may not
 * implement `statSync`. With no way to tell, assume a file and let the
 * existing path run, which is the behaviour every caller had before.
 */
function isRegularFile(abs, fsImpl) {
  if (typeof fsImpl.statSync !== 'function') return true;
  try {
    return fsImpl.statSync(abs).isFile();
  } catch {
    return true;
  }
}

function injectBlock({
  projectRoot, version, modules, uvConfig, requiredPython, unconfigured = [],
  extra = [], noInject = false, fsImpl = fs, splice = spliceFile, remove = removeFile,
}) {
  if (noInject) return { written: [], skipped: [], disabled: true };
  const body = blockBody({ version, modules, uvConfig, requiredPython, unconfigured });
  const written = [];
  const skipped = [];
  // `targets` puts PRIMARY first, so by the time CLAUDE.md is considered the
  // AGENTS.md write of THIS run has already happened. The AC5 rule asks whether
  // AGENTS.md holds the block, and that is the state it must be asked about —
  // not the state before the run, which would skip CLAUDE.md on a first install
  // and leave the block in neither file.
  const primaryAbs = path.join(projectRoot, PRIMARY);
  for (const t of targets({ projectRoot, extra, fsImpl })) {
    if (fsImpl.existsSync(t.abs)) {
      // `existsSync` is true for a DIRECTORY too, and one of these targets is
      // routinely a directory in a real project: `.clinerules` is Cline's
      // rules-FOLDER convention, and ma-agents 3.18.1 itself creates
      // `.clinerules/workflows/`. `readFileSync` on it threw EISDIR and took
      // the whole install down with exit 1 — after the skills had already been
      // written, so the project was left half-upgraded. Story 39.5 AC5 hit
      // this on the first real 3.18.1 project it upgraded.
      //
      // Skip and report, which is what this loop already does with every other
      // target it cannot use. Writing into the directory instead would be a
      // behaviour change (and risks a second copy of the block), so it is not
      // done here.
      if (!isRegularFile(t.abs, fsImpl)) {
        skipped.push({
          file: t.file,
          reason: 'exists as a directory, not a file, so there is nothing to splice; left untouched',
        });
        continue;
      }
      const text = fsImpl.readFileSync(t.abs, 'utf8');
      if (isImportOnly(text)) {
        skipped.push({
          file: t.file,
          reason: `every line is an \`@<file>\` import, so it is left as a pointer; the block is in ${PRIMARY}`,
        });
        continue;
      }
      // Story 39.7 AC5. Only CLAUDE.md: `@<file>` imports are a Claude Code
      // feature, and `.clinerules` or copilot-instructions.md holding that line
      // does not load AGENTS.md.
      if (t.file === 'CLAUDE.md'
        && importsPrimary(text)
        && primaryHoldsBlock(primaryAbs, fsImpl)) {
        // AND TAKE OUR OLD ONE OUT. A project installed before this rule
        // existed has BOTH the import and our block in `CLAUDE.md`; skipping
        // alone would leave that copy behind for good — stale, naming an old
        // version, read beside the live one in `AGENTS.md`, and never removed
        // by `uninstall`, which only visits files the record says were
        // WRITTEN. The skip is "one copy, in AGENTS.md", so the second copy
        // goes rather than being left where the rule can no longer reach it.
        let removed = null;
        try {
          if (findBlock(text, MA_AGENTS_MARKERS)) removed = remove(t.abs, MA_AGENTS_MARKERS);
        } catch (err) {
          if (!(err instanceof MarkerBlockError)) throw err;
          removed = `left alone: ${err.message}`;
        }
        skipped.push({
          file: t.file,
          reason: `it imports \`${PRIMARY}\`, which already holds the block, so a second copy `
            + 'here would load the same instructions twice; the import is left as it is'
            + (removed ? `, and the copy already here was ${removed}` : ''),
        });
        continue;
      }
    }
    // A HALF-MANGLED MARKER PAIR MUST NOT TAKE THE INSTALL DOWN.
    //
    // `spliceFile` refuses a file whose markers are duplicated, unbalanced or
    // out of order, and it is right to: it cannot tell which region is ours and
    // writing would destroy whatever lies between the wrong pair. But the whole
    // premise of Story 39.7 is that an adoption run MUTATES these files, and a
    // model that deletes one line of a pair instead of both produces exactly
    // that state. Letting the error escape aborts `install` at step 8 — after
    // the skills are on disk and before `install.json` is written, which leaves
    // a project `uninstall` then treats as "nothing installed".
    //
    // So it is reported per file and the rest of the run continues. Nothing is
    // written to that file, which is the same guarantee as before.
    try {
      written.push({ file: t.file, action: splice(t.abs, MA_AGENTS_MARKERS, body) });
    } catch (err) {
      if (!(err instanceof MarkerBlockError)) throw err;
      skipped.push({
        file: t.file,
        reason: `left untouched: ${err.message}. Something has edited the \`ma-agents\` markers `
          + 'in this file by hand or through an adoption run. Delete the leftover marker line, or '
          + 'the whole region, and re-run — the block is rewritten from scratch.',
      });
    }
  }
  return { written, skipped, disabled: false };
}

/**
 * The `ma-agents` block currently in a file, or null.
 *
 * THROWS on a file whose markers are unbalanced, duplicated or out of order:
 * "which region is ours" has no answer there, and a caller that needs to know
 * must not be handed a quiet `null` that reads as "there is none". Callers
 * that can meet a mangled file decide for themselves what to do about it —
 * see `primaryHoldsBlock`.
 */
function currentBlock(file, fsImpl = fs) {
  if (!fsImpl.existsSync(file)) return null;
  return findBlock(fsImpl.readFileSync(file, 'latin1'), MA_AGENTS_MARKERS);
}

/**
 * Does AGENTS.md hold a block the `CLAUDE.md` import can actually resolve to?
 *
 * A MANGLED AGENTS.md ANSWERS NO, AND CLAUDE.md GETS THE BLOCK. This is a
 * decision, not a swallowed error, and it runs in the one direction that is
 * safe:
 *
 * The AC5 skip rests on a promise — "the block is in AGENTS.md, so a second
 * copy here would be redundant". When AGENTS.md has an unpaired or duplicated
 * marker pair, that promise is false twice over. `spliceFile` refuses such a
 * file, so this run wrote NOTHING there (and the targets are walked in order,
 * so AGENTS.md has already been attempted and reported by the time this is
 * asked); and whatever text is stranded between the broken markers is not a
 * block any reader can identify as ours. Skipping would leave the project with
 * the installer's instructions in NEITHER file — the state FR301 exists to
 * prevent — and the user would see no block, no error about CLAUDE.md, and a
 * run that reported success.
 *
 * Writing instead costs a duplicate in the one case where the stranded text
 * happens to be a readable copy. A duplicate is visible, is what the next
 * clean run de-duplicates once the markers are repaired, and is the failure
 * the user can see and act on. Absent instructions are not.
 */
function primaryHoldsBlock(file, fsImpl = fs) {
  try {
    return currentBlock(file, fsImpl) !== null;
  } catch (err) {
    if (!(err instanceof MarkerBlockError)) throw err;
    return false;
  }
}

module.exports = {
  PRIMARY, OPTIONAL, MA_AGENTS_MARKERS, PRIMARY_IMPORTS, BEHAVIOUR_RULES,
  isImportOnly, importsPrimary, blockBody, targets, injectBlock, currentBlock, primaryHoldsBlock,
};
