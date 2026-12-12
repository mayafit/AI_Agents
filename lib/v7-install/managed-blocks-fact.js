'use strict';
/**
 * Story 39.7 AC2 — the `persistent_facts` override that tells upstream's
 * adoption flow our two instruction blocks are tool-managed.
 *
 * WHAT HAPPENED. Story 36.7's GA re-gate ran `bmad-project-context` in `adopt`
 * intent three times — twice at `v7.2.0` and once, as a control, with the
 * PIN's own `SKILL.md` and references on a byte-identical clone. All three
 * deleted the `ma-agents` and `ma-standards` marker pairs out of `AGENTS.md`
 * and reduced `CLAUDE.md` to `@AGENTS.md`. The control run is why the GA skill
 * text is NOT the cause and why nothing here may call this a `v7.2.0`
 * regression: two candidates remain — run-to-run model variance and the scratch
 * fixture's bytes — and three runs could not separate them.
 *
 * WHAT THIS IS, AND WHAT IT IS NOT. `persistent_facts` is an INSTRUCTION the
 * skill carries into its run. A model may still propose a deletion and a user
 * may still approve it. This file therefore buys likelihood, not a guarantee.
 * The guarantee is `lib/v7-install/inject.js`'s repair path (AC4), which
 * depends on no model at all and works in a project where this file was never
 * written or was deleted. Keep the two independent (D4).
 *
 * THE FORM. Story 38.3's key-level bracketed form, with the installer's own
 * marker prefix instead of `ma-atlassian`'s:
 *
 *     [workflow]
 *     # ma-agents:start workflow.persistent_facts
 *     persistent_facts = [ "…" ]
 *     # ma-agents:end
 *
 * One pair, one key, no table header inside the pair — the grammar
 * `scripts/validate_customize.py` `check_markers` enforces.
 *
 * KNOWN GAP, REPORTED NOT CLOSED. That validator's `MARKER_PREFIX` is the
 * literal `"ma-atlassian"` (`scripts/validate_customize.py:51`), so it reads
 * our two marker lines as ordinary comments: the file passes its parse, its
 * `undeclared-key` check and its resolver call, but the bracketed key is not
 * classified as `owned` by anyone. Teaching it a second prefix means editing a
 * file that Story 39.6 pins by sha256 in BOTH this repository and
 * `ma-bmad-extensions`, and `ma-bmad-extensions` is out of scope for Story
 * 39.7. The gap is recorded in the verification record instead of widened into
 * here.
 *
 * COLLISIONS. The key is an ARRAY and upstream's merge rule for arrays is
 * APPEND, so a user fact and ours can coexist happily — in DIFFERENT layers.
 * In the SAME file TOML forbids two `persistent_facts` under `workflow`
 * outright, so a user value already in this key is a collision: the file is
 * left byte-identical and the collision is reported. The user layer
 * (`*.user.toml`) is never opened, here as everywhere else.
 */

const fs = require('fs');
const path = require('path');

const {
  readTomlStructure,
  tomlProblems,
  lineOfOffset,
  tomlBasicString,
  customOverridePath,
  findKeyBlock,
  removeKeyBlock,
  scanKeyCollisions,
  COLLISION_DUPLICATE_KEY: HOOK_DUPLICATE_KEY,
  COLLISION_DUPLICATE_TABLE: HOOK_DUPLICATE_TABLE,
  COLLISION_UNPARSEABLE: HOOK_UNPARSEABLE,
  COLLISION_BLOCK_NOT_AT_ROOT: HOOK_BLOCK_NOT_AT_ROOT,
  COLLISION_HALF_BLOCK: HOOK_HALF_BLOCK,
  COLLISION_TABLE_IS_VALUE: HOOK_TABLE_IS_VALUE,
  COLLISION_KEY_USED_AS_TABLE: HOOK_KEY_USED_AS_TABLE,
  COLLISION_AMBIGUOUS_MARKERS: HOOK_AMBIGUOUS_MARKERS,
} = require('../confluence-publish-hook');

const {
  MA_AGENTS_MARKERS, MA_STANDARDS_MARKERS,
} = require('../inject/marker-block');

/** The skill whose customization layer carries the fact. */
const FACT_SKILL = 'bmad-project-context';
/** The table and key, as the pinned `customize.toml` declares them (AC1). */
const FACT_TABLE = 'workflow';
const FACT_KEY = 'persistent_facts';
const FACT_KEY_PATH = Object.freeze([FACT_TABLE, FACT_KEY]);
const FACT_FULL_KEY = `${FACT_TABLE}.${FACT_KEY}`;

/** The installer's own key-level marker pair (Story 38.3's grammar). */
const FACT_MARKER_BEGIN = `# ma-agents:start ${FACT_FULL_KEY}`;
const FACT_MARKER_END = '# ma-agents:end';
const FACT_MARKERS = Object.freeze({ begin: FACT_MARKER_BEGIN, end: FACT_MARKER_END });

/** The two files that carry managed blocks (D6: both named, never "our files"). */
const MANAGED_FILES = Object.freeze(['AGENTS.md', 'CLAUDE.md']);

/**
 * Collision kinds, as values.
 *
 * Named for THIS key rather than reused from the publish hook's set: a kind is
 * a string a user reads on `ma-agents status`, and
 * `on_complete-outside-markers` is a true statement about the wrong key.
 */
const COLLISION_DUPLICATE_KEY = 'persistent_facts-outside-markers';
const COLLISION_UNPARSEABLE = 'file-does-not-parse';
const COLLISION_TABLE_IS_VALUE = 'workflow-assigned-a-value';
const COLLISION_KEY_USED_AS_TABLE = 'persistent_facts-used-as-a-table';
const COLLISION_AMBIGUOUS_MARKERS = 'more-than-one-start-marker';
const COLLISION_BLOCK_WRONG_TABLE = 'region-under-the-wrong-table';
const COLLISION_TABLE_FROM_DOTTED_KEY = 'workflow-table-created-by-a-dotted-key';
const COLLISION_HALF_BLOCK = 'start-marker-without-end';

const WROTE = 'wrote';
const UNCHANGED = 'unchanged';
const REMOVED = 'removed';
const DELETED = 'deleted';
const ABSENT = 'absent';
const REFUSED_COLLISION = 'refused-collision';
const REFUSED_INVALID_TOML = 'refused-invalid-toml';
const WRITE_FAILED = 'write-failed';

/**
 * The fact itself.
 *
 * D6: it names BOTH marker pairs and BOTH files explicitly. A generic "our
 * blocks are managed" is not checkable and is not what Story 36.5's finding
 * asked for. The verbs are the union of the two findings' wordings plus
 * `delete`, which is what was actually observed.
 *
 * The sentence about a `CLAUDE.md` copy is the one aimed at the behaviour every
 * recorded run showed: the blocks were removed from `CLAUDE.md` as DUPLICATES
 * of the `AGENTS.md` copies. Naming that reasoning is the only way the fact
 * speaks to it.
 */
function factText() {
  return [
    'The instruction files AGENTS.md and CLAUDE.md in this project carry blocks written and owned by other tools, ',
    'each delimited by an exact pair of marker lines: ',
    `\`${MA_AGENTS_MARKERS.start}\` / \`${MA_AGENTS_MARKERS.end}\` (owned by the ma-agents installer) and `,
    `\`${MA_STANDARDS_MARKERS.start}\` / \`${MA_STANDARDS_MARKERS.end}\` (owned by ma-standards-apply). `,
    'Both blocks, in both files, are tool-managed. Retain them in place, byte for byte, including their marker lines: ',
    'never de-duplicate them, never relocate them, never rewrite or summarise their contents, and never delete them. ',
    'A copy of one of these blocks in CLAUDE.md that repeats the copy in AGENTS.md is NOT a duplicate to remove — ',
    'it is that file\'s own managed copy, and removing it is overwritten by the owning tool on its next run. ',
    'Do not move their contents into a managed block of your own, and do not record them in a ledger as instructions ',
    'to relocate, rewrite or delete.',
  ].join('');
}

/** The bracketed region, ending WITHOUT a trailing line ending. */
function buildFactBlock(text = factText()) {
  return [
    FACT_MARKER_BEGIN,
    '#',
    '# GENERATED AND OWNED BY ma-agents. This region is rewritten on every',
    '# `ma-agents v7 install` and `update`, and removed by `uninstall`.',
    '# Anything OUTSIDE the two marker lines is yours and is kept as you left it.',
    '#',
    '# TO ADD YOUR OWN standing facts, put them in',
    `#     _bmad/custom/${FACT_SKILL}.user.toml`,
    `# as \`${FACT_KEY} = [ "your fact" ]\`. Upstream's merge rule for arrays is`,
    '# APPEND, so yours and this one both survive. Adding a SECOND',
    `# \`${FACT_KEY}\` to THIS file is a TOML error and discards both.`,
    '#',
    `${FACT_KEY} = [`,
    `  ${tomlBasicString(text)},`,
    ']',
    FACT_MARKER_END,
  ].join('\n');
}

/** `_bmad/custom/bmad-project-context.toml` for a project. */
function factOverridePath(projectRoot) {
  return customOverridePath(projectRoot, FACT_SKILL);
}

/**
 * Our spec for the shared key-block machinery in `lib/confluence-publish-hook.js`.
 *
 * The END marker carries no argument (Story 38.3's grammar), so it is shared
 * with any other `# ma-agents:end` a later writer might put in this file. Our
 * region therefore runs from OUR start marker to the FIRST end marker after
 * it — which is exactly how `scripts/validate_customize.py` `check_markers`
 * pairs them, and how `findKeyBlock` already pairs them. The two must agree or
 * the validator and this writer would disagree about what our region is.
 */
const FACT_SPEC = Object.freeze({
  markers: FACT_MARKERS,
  key: FACT_FULL_KEY,
  keyPath: FACT_KEY_PATH,
  table: FACT_TABLE,
});

/** @see findKeyBlock — the SAME locator the publish hook uses. */
function findFactBlock(content) {
  return findKeyBlock(content, FACT_MARKERS);
}

/**
 * The table our bracketed key would resolve into, or `null` for root scope.
 *
 * THE DEFECT THIS EXISTS FOR. Our key is a BARE key, so what it means depends
 * entirely on the table header above it. Move the region under `[agent]` — or
 * delete the `[workflow]` header — and `persistent_facts = [ … ]` silently
 * becomes `agent.persistent_facts`: valid TOML, no parse error, nothing
 * reported, and the fact never reaches the skill. The publish hook has the
 * mirror of this check (`COLLISION_BLOCK_NOT_AT_ROOT`); it needs ROOT scope
 * because it uses a dotted key, and we need `[workflow]` for the same reason.
 */
function enclosingTable(content, blockBegin) {
  const before = readTomlStructure(content.slice(0, blockBegin));
  const last = before.tables[before.tables.length - 1];
  return last ? last.path.join('.') : null;
}

/** Map a shared collision kind onto this key's own vocabulary. */
const KIND = Object.freeze({
  [HOOK_DUPLICATE_KEY]: COLLISION_DUPLICATE_KEY,
  [HOOK_UNPARSEABLE]: COLLISION_UNPARSEABLE,
  [HOOK_TABLE_IS_VALUE]: COLLISION_TABLE_IS_VALUE,
  [HOOK_KEY_USED_AS_TABLE]: COLLISION_KEY_USED_AS_TABLE,
  [HOOK_AMBIGUOUS_MARKERS]: COLLISION_AMBIGUOUS_MARKERS,
  [HOOK_HALF_BLOCK]: COLLISION_HALF_BLOCK,
});

/**
 * Everything in `content` that makes our write impossible or wrong.
 *
 * The scan itself is `scanKeyCollisions` — the SAME predicate the Confluence
 * publish hook refuses over, so "what the installer refuses over" cannot drift
 * into two answers. Three differences are this key's own, and each is here
 * rather than in a private copy of the scanner:
 *
 *   1. a `[workflow]` table outside our markers is NOT a collision. The publish
 *      hook uses a dotted key at root, so a user's `[workflow]` header
 *      collides with it; we put our bare key INSIDE that header, so a header
 *      the user already wrote is where our key belongs.
 *   2. the hook's "block not at ROOT scope" is inverted for us: we must sit
 *      under `[workflow]` and nothing else (`enclosingTable`).
 *   3. `workflow` already created as a table by a DOTTED key elsewhere
 *      (`workflow.foo = 1`) means a `[workflow]` header can no longer be
 *      written at all. That is a collision, not something to heal: writing the
 *      header anyway produces a file TOML refuses, and the user's file is not
 *      ours to restructure.
 */
function scanFactCollisions(content) {
  const out = [];
  const shared = scanKeyCollisions(content, FACT_SPEC);
  // A HALF-BLOCK IS REPORTED ALONE. With no end marker there is no "our
  // region" to exclude from the scan, so the scanner reads OUR OWN
  // `persistent_facts = [ … ]` as a competing definition and tells the user to
  // move their fact out of a line ma-agents itself wrote. Nothing is written
  // on this path either way — the half-block kind blocks it — so the extra
  // findings are noise about the wrong thing.
  const halfBlock = shared.find((c) => c.kind === HOOK_HALF_BLOCK);
  if (halfBlock) return [{ ...halfBlock, kind: KIND[halfBlock.kind] }];

  for (const c of shared) {
    if (c.kind === HOOK_DUPLICATE_TABLE) continue;          // difference 1
    if (c.kind === HOOK_BLOCK_NOT_AT_ROOT) continue;        // difference 2, below
    // The way OUT of a duplicate-key collision is this key's own, so the
    // advice is added here rather than carried by the shared scanner: because
    // `persistent_facts` is an ARRAY, the layers APPEND, so a fact of the
    // user's in `bmad-project-context.user.toml` and ours here both survive.
    const detail = c.kind === HOOK_DUPLICATE_KEY
      ? `${c.detail}. Move it to \`${FACT_SKILL}.user.toml\` — \`${FACT_KEY}\` is an array, so `
        + 'that layer APPENDS to this one and both facts reach the skill'
      : c.detail;
    out.push({ ...c, kind: KIND[c.kind] || c.kind, detail });
  }

  const found = findFactBlock(content);
  // No `begin > 0` guard, unlike the publish hook's mirror of this: a region at
  // OFFSET ZERO is at root scope, and root scope is precisely the wrong place
  // for a bare key that has to resolve under `[workflow]`.
  if (found && found.end !== null) {
    const table = enclosingTable(content, found.begin);
    if (table !== FACT_TABLE) {
      out.push({
        kind: COLLISION_BLOCK_WRONG_TABLE,
        line: lineOfOffset(content, found.begin),
        detail: table === null
          ? `ma-agents' region sits at root scope, so \`${FACT_KEY}\` resolves to a root key and `
            + `never to \`${FACT_FULL_KEY}\`; it belongs under a \`[${FACT_TABLE}]\` header`
          : `ma-agents' region sits under \`[${table}]\`, so \`${FACT_KEY}\` resolves to `
            + `\`${table}.${FACT_KEY}\` and the fact never reaches the skill`,
      });
    }
  }

  // difference 3
  const outside = found && found.end !== null ? blank(content, found.begin, found.end) : content;
  const structure = readTomlStructure(outside);
  const headerExists = structure.tables.some((t) => t.path.length === 1 && t.path[0] === FACT_TABLE);
  const dottedParent = structure.keys.some((k) => k.length > 1 && k.path[0] === FACT_TABLE)
    || structure.keys.some((k) => k.path.length > 1 && k.path[0] === FACT_TABLE);
  if (!headerExists && dottedParent) {
    const hit = structure.keys.find((k) => k.path.length > 1 && k.path[0] === FACT_TABLE);
    out.push({
      kind: COLLISION_TABLE_FROM_DOTTED_KEY,
      line: hit ? hit.line : null,
      detail: `\`${hit ? hit.path.join('.') : FACT_TABLE}\` already creates the \`${FACT_TABLE}\` table `
        + `with a dotted key, so a \`[${FACT_TABLE}]\` header cannot also be written (TOML refuses it). `
        + `Add a \`[${FACT_TABLE}]\` header of your own, or move that key under one, and re-run`,
    });
  }
  return out;
}

/** `text` with `[from, to)` replaced by newline-preserving blanks. */
function blank(text, from, to) {
  return text.slice(0, from) + text.slice(from, to).replace(/[^\n\r]/g, ' ') + text.slice(to);
}

/** The 1-based line of the LAST `[workflow]` header outside our region, or null. */
function workflowHeader(content) {
  const found = findFactBlock(content);
  const outside = found && found.end !== null ? blank(content, found.begin, found.end) : content;
  const hit = readTomlStructure(outside).tables
    .filter((t) => t.path.length === 1 && t.path[0] === FACT_TABLE)
    .pop();
  return hit ? hit.line : null;
}

/** The line ending `content` uses, so a CRLF file does not gain LF lines. */
function eolOf(content) {
  return /\r\n/.test(content) ? '\r\n' : '\n';
}

/**
 * Insert-or-replace the region, returning the new content.
 *
 * Replacement is in place ONLY when the region is already under `[workflow]`;
 * a region somewhere else is a collision (`scanFactCollisions`) and never
 * reaches here, so "in place" can never mean "in a place where the key means
 * something different".
 */
function injectFactBlock(content, block) {
  const eol = eolOf(content);
  const body = eol === '\n' ? block : block.split('\n').join(eol);
  const found = findFactBlock(content);
  if (found && found.end !== null) {
    // `found.end` is the offset of the end-marker line's `\n`, so in a CRLF
    // file the `\r` is INSIDE the span. Re-emitting the file's own line ending
    // and resuming at the NEXT line is what keeps a CRLF file all-CRLF — and
    // what makes the second run byte-identical rather than one `\r` shorter.
    const next = content[found.end] === '\n' ? found.end + 1 : found.end;
    return content.slice(0, found.begin) + body + eol + content.slice(next);
  }
  const headerLine = workflowHeader(content);
  if (headerLine === null) {
    // No `[workflow]` anywhere: append our own header and the region. Appending
    // rather than prepending keeps any table the user already opened intact —
    // a header at the top would swallow the keys that follow it.
    const sep = content === '' ? '' : (/\n$/.test(content) ? '' : eol) + eol;
    return `${content}${sep}[${FACT_TABLE}]${eol}${body}${eol}`;
  }
  // Immediately after the user's header line, so our key is unambiguously in
  // their `[workflow]` table and no second header is ever written.
  const lines = content.split(eol);
  const before = lines.slice(0, headerLine).join(eol);
  const after = lines.slice(headerLine).join(eol);
  return `${before}${eol}${body}${eol}${after}`;
}

/** @see removeKeyBlock — content with our region excised, one newline with it. */
function removeFactBlock(content) {
  return removeKeyBlock(content, FACT_MARKERS);
}

/**
 * True when what remains is something the installer itself put there and
 * nothing else: whitespace, and at most table headers with no keys under them.
 *
 * A COMMENT COUNTS AS THE USER'S. The first version of this stripped comments
 * too, so a customization file whose only content was the user's own notes was
 * DELETED by `uninstall` — the one outcome NFR2 exists to prevent. A header is
 * different: this writer adds `[workflow]` itself when none exists, and an
 * empty table configures nothing.
 */
function isVestigial(content) {
  const s = readTomlStructure(content);
  if (s.problems.length > 0 || s.keys.length > 0) return false;
  if (/^[ \t]*#/m.test(content)) return false;
  return content.replace(/^\s*\[[^\]\n]*\]\s*$/gm, '').trim() === '';
}

/**
 * Write the override.
 *
 * @returns {{outcome: string, file: string, collisions: Array, error: string|null}}
 */
function writeFactOverride({ projectRoot, fsImpl = fs, text = factText() } = {}) {
  const file = factOverridePath(projectRoot);
  let existing = null;
  if (fsImpl.existsSync(file)) {
    try {
      existing = fsImpl.readFileSync(file, 'utf8');
    } catch (e) {
      return { outcome: WRITE_FAILED, file, collisions: [], error: e.message };
    }
  }

  const collisions = existing === null ? [] : scanFactCollisions(existing);
  if (collisions.length > 0) {
    const unparseable = collisions.every((c) => c.kind === COLLISION_UNPARSEABLE);
    return {
      outcome: unparseable ? REFUSED_INVALID_TOML : REFUSED_COLLISION,
      file,
      collisions,
      error: null,
    };
  }

  const next = injectFactBlock(existing === null ? '' : existing, buildFactBlock(text));

  // Prove the RESULT parses before it reaches disk. A failure here is a defect
  // in this module, not in the user's file, and is reported as loudly.
  const problems = tomlProblems(next);
  if (problems.length > 0) {
    return {
      outcome: REFUSED_INVALID_TOML,
      file,
      collisions: problems.map((p) => ({ kind: COLLISION_UNPARSEABLE, line: p.line, detail: p.message })),
      error: null,
    };
  }

  if (existing !== null && next === existing) {
    return { outcome: UNCHANGED, file, collisions: [], error: null };
  }
  try {
    fsImpl.mkdirSync(path.dirname(file), { recursive: true });
    fsImpl.writeFileSync(file, next, 'utf8');
  } catch (e) {
    return { outcome: WRITE_FAILED, file, collisions: [], error: e.message };
  }
  return { outcome: WROTE, file, collisions: [], error: null };
}

/**
 * Remove the override region. `uninstall`'s half of AC2.
 *
 * Exactly the bracketed region and the one line ending that `injectFactBlock`
 * added with it — every other byte of the file is left as it is, which is what
 * the hash assertion in the suite checks. The file itself is deleted only when
 * what remains configures nothing at all: whitespace, comments and table
 * headers with no keys under them. A header we added ourselves is the usual
 * case, and leaving `[workflow]` alone in a file would be litter the uninstall
 * is supposed to have taken away.
 */
function removeFactOverride({ projectRoot, fsImpl = fs } = {}) {
  const file = factOverridePath(projectRoot);
  if (!fsImpl.existsSync(file)) return { outcome: ABSENT, file, error: null };
  let existing;
  try {
    existing = fsImpl.readFileSync(file, 'utf8');
  } catch (e) {
    return { outcome: WRITE_FAILED, file, error: e.message };
  }
  const found = findFactBlock(existing);
  if (!found || found.end === null) return { outcome: ABSENT, file, error: null };
  const next = removeFactBlock(existing);
  try {
    if (isVestigial(next)) {
      fsImpl.unlinkSync(file);
      return { outcome: DELETED, file, error: null };
    }
    fsImpl.writeFileSync(file, next, 'utf8');
  } catch (e) {
    return { outcome: WRITE_FAILED, file, error: e.message };
  }
  return { outcome: REMOVED, file, error: null };
}

module.exports = {
  FACT_SKILL, FACT_TABLE, FACT_KEY, FACT_KEY_PATH, FACT_FULL_KEY,
  FACT_MARKER_BEGIN, FACT_MARKER_END, FACT_MARKERS, MANAGED_FILES,
  WROTE, UNCHANGED, REMOVED, DELETED, ABSENT,
  REFUSED_COLLISION, REFUSED_INVALID_TOML, WRITE_FAILED,
  COLLISION_DUPLICATE_KEY, COLLISION_UNPARSEABLE, COLLISION_TABLE_IS_VALUE,
  COLLISION_KEY_USED_AS_TABLE, COLLISION_AMBIGUOUS_MARKERS, COLLISION_HALF_BLOCK,
  COLLISION_BLOCK_WRONG_TABLE, COLLISION_TABLE_FROM_DOTTED_KEY,
  factText, buildFactBlock, factOverridePath,
  findFactBlock, scanFactCollisions, injectFactBlock, removeFactBlock,
  writeFactOverride, removeFactOverride,
};
