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

const { MA_AGENTS_MARKERS, spliceFile, findBlock } = require('../inject/marker-block');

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
 * The block body.
 *
 * It states the three things a coding tool needs and nothing else: who wrote
 * it, how to start (the `bmad` skill), and the two uv settings a skill
 * activation needs. `UV_PYTHON_INSTALL_DIR` is here because uv rejects it in
 * `uv.toml` — it can only travel in the environment, so the block is the only
 * place a tool can learn it.
 */
function blockBody({ version, modules = [], uvConfig, pythonInstallDir }) {
  if (!version) throw new Error('blockBody needs the installer version');
  if (!uvConfig || !pythonInstallDir) throw new Error('blockBody needs uvConfig and pythonInstallDir');
  return [
    '## ma-agents',
    '',
    `Installed by ma-agents ${version}. Modules: ${modules.join(', ')}.`,
    '- Entry point: invoke the `bmad` skill for every BMAD workflow.',
    `- Skill activations read \`UV_CONFIG_FILE=${uvConfig}\` and \`UV_PYTHON_INSTALL_DIR=${pythonInstallDir}\`.`,
  ].join('\n');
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
function injectBlock({
  projectRoot, version, modules, uvConfig, pythonInstallDir,
  extra = [], noInject = false, fsImpl = fs, splice = spliceFile,
}) {
  if (noInject) return { written: [], skipped: [], disabled: true };
  const body = blockBody({ version, modules, uvConfig, pythonInstallDir });
  const written = [];
  const skipped = [];
  for (const t of targets({ projectRoot, extra, fsImpl })) {
    if (fsImpl.existsSync(t.abs)) {
      const text = fsImpl.readFileSync(t.abs, 'utf8');
      if (isImportOnly(text)) {
        skipped.push({
          file: t.file,
          reason: `every line is an \`@<file>\` import, so it is left as a pointer; the block is in ${PRIMARY}`,
        });
        continue;
      }
    }
    written.push({ file: t.file, action: splice(t.abs, MA_AGENTS_MARKERS, body) });
  }
  return { written, skipped, disabled: false };
}

/** The `ma-agents` block currently in a file, or null. */
function currentBlock(file, fsImpl = fs) {
  if (!fsImpl.existsSync(file)) return null;
  return findBlock(fsImpl.readFileSync(file, 'latin1'), MA_AGENTS_MARKERS);
}

module.exports = {
  PRIMARY, OPTIONAL, MA_AGENTS_MARKERS,
  isImportOnly, blockBody, targets, injectBlock, currentBlock,
};
