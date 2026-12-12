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
  markerCommentOffsets,
  lineOfOffset,
  tomlBasicString,
  keyPathRelation,
  customOverridePath,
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
 * Locate our bracketed region.
 *
 * The END marker carries no argument (the 38.3 grammar), so it is shared with
 * any other `# ma-agents:end` a future writer might put in this file. Our
 * region therefore runs from OUR start marker to the FIRST end marker after it,
 * which is also how `check_markers` pairs them — the two must agree or the
 * validator and this writer would disagree about what our region is.
 */
function findFactBlock(content) {
  const begins = markerCommentOffsets(content, FACT_MARKER_BEGIN);
  if (begins.length === 0) return null;
  const ends = markerCommentOffsets(content, FACT_MARKER_END);
  if (begins.length > 1) {
    return { begin: begins[0], end: null, ambiguous: true, begins };
  }
  const begin = begins[0];
  const endMarker = ends.find((o) => o > begin);
  if (endMarker === undefined) return { begin, end: null, ambiguous: false, begins };
  const nl = content.indexOf('\n', endMarker);
  return { begin, end: nl === -1 ? content.length : nl, ambiguous: false, begins };
}

/** `text` with `[from, to)` replaced by newline-preserving blanks. */
function blank(text, from, to) {
  return text.slice(0, from) + text.slice(from, to).replace(/[^\n\r]/g, ' ') + text.slice(to);
}

/**
 * Everything in `content` that makes our write impossible or wrong.
 *
 * Measured over the file MINUS our own region, so our own key is never read as
 * a competing definition of itself.
 */
function scanFactCollisions(content) {
  const out = [];
  const found = findFactBlock(content);

  if (found && found.ambiguous) {
    out.push({
      kind: COLLISION_AMBIGUOUS_MARKERS,
      line: lineOfOffset(content, found.begins[1]),
      detail: `${found.begins.length} \`${FACT_MARKER_BEGIN}\` lines are present (also at line `
        + `${lineOfOffset(content, found.begins[0])}), so which region is ma-agents' cannot be decided`,
    });
  } else if (found && found.end === null) {
    out.push({
      kind: COLLISION_HALF_BLOCK,
      line: lineOfOffset(content, found.begin),
      detail: `\`${FACT_MARKER_BEGIN}\` is present with no following \`${FACT_MARKER_END}\``,
    });
  }

  const outside = found && found.end !== null ? blank(content, found.begin, found.end) : content;
  const structure = readTomlStructure(outside);
  for (const p of structure.problems) {
    out.push({ kind: COLLISION_UNPARSEABLE, line: p.line, detail: p.message });
  }
  for (const t of structure.tables) {
    // `[workflow]` itself is NOT a collision here — unlike the publish hook, this
    // writer puts its key INSIDE the user's table rather than using a dotted key
    // at root, so a table the user already declared is where our key belongs.
    // A header AT or UNDER our key is still one: it makes a table of an array.
    const rel = keyPathRelation(t.path, FACT_KEY_PATH);
    if (rel === 'same' || rel === 'under') {
      out.push({
        kind: COLLISION_KEY_USED_AS_TABLE,
        line: t.line,
        detail: `\`[${t.path.join('.')}]\` declares a table at or under \`${FACT_FULL_KEY}\`, `
          + 'which ma-agents defines as an ARRAY of facts',
      });
    }
  }
  for (const k of structure.keys) {
    const rel = keyPathRelation(k.path, FACT_KEY_PATH);
    if (rel === 'same') {
      out.push({
        kind: COLLISION_DUPLICATE_KEY,
        line: k.line,
        detail: `\`${k.path.join('.')}\` is already defined outside ma-agents' markers; TOML forbids a `
          + `second one, and a second one would discard BOTH. Put your own facts in `
          + `_bmad/custom/${FACT_SKILL}.user.toml, where arrays append`,
      });
    } else if (rel === 'prefix') {
      out.push({
        kind: COLLISION_TABLE_IS_VALUE,
        line: k.line,
        detail: `\`${k.path.join('.')}\` is assigned a VALUE outside ma-agents' markers, so `
          + `\`${FACT_FULL_KEY}\` has no table to live in`,
      });
    } else if (rel === 'under') {
      out.push({
        kind: COLLISION_KEY_USED_AS_TABLE,
        line: k.line,
        detail: `\`${k.path.join('.')}\` nests a key under \`${FACT_FULL_KEY}\`, which ma-agents `
          + 'defines as an ARRAY of facts',
      });
    }
  }
  return out;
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

/**
 * Insert-or-replace the region, returning the new content.
 *
 * Replacement is in place: a region the user moved stays where they put it,
 * because unlike the publish hook's dotted key at root, a bracketed bare key
 * only resolves correctly where its `[workflow]` header is, and that is the
 * user's arrangement to keep.
 */
function injectFactBlock(content, block) {
  const found = findFactBlock(content);
  if (found && found.end !== null) {
    return content.slice(0, found.begin) + block + content.slice(found.end);
  }
  const headerLine = workflowHeader(content);
  if (headerLine === null) {
    // No `[workflow]` anywhere: append our own header and the region. Appending
    // rather than prepending keeps any table the user already opened intact —
    // a header at the top would swallow the keys that follow it.
    const sep = content === '' ? '' : (content.endsWith('\n') ? '' : '\n') + '\n';
    return `${content}${sep}[${FACT_TABLE}]\n${block}\n`;
  }
  // Immediately after the user's header line, so our key is unambiguously in
  // their `[workflow]` table and no second header is ever written.
  const lines = content.split('\n');
  const before = lines.slice(0, headerLine).join('\n');
  const after = lines.slice(headerLine).join('\n');
  return `${before}\n${block}\n${after}`;
}

/** Content with our region excised, swallowing one trailing newline. */
function removeFactBlock(content) {
  const found = findFactBlock(content);
  if (!found || found.end === null) return content;
  const after = content[found.end] === '\r' && content[found.end + 1] === '\n'
    ? found.end + 2
    : content[found.end] === '\n' ? found.end + 1 : found.end;
  return content.slice(0, found.begin) + content.slice(after);
}

/** True when nothing but whitespace and empty tables remain. */
function isVestigial(content) {
  const s = readTomlStructure(content);
  return s.problems.length === 0 && s.keys.length === 0 && /^[\s\S]*$/.test(content)
    && content.replace(/^\s*(#.*)?$/gm, '').replace(/^\s*\[[^\]\n]*\]\s*$/gm, '').trim() === '';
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
  factText, buildFactBlock, factOverridePath,
  findFactBlock, scanFactCollisions, injectFactBlock, removeFactBlock,
  writeFactOverride, removeFactOverride,
};
