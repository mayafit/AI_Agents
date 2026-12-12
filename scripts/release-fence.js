#!/usr/bin/env node
'use strict';

/**
 * Story 39.7 AC7 — the Epic 39 release fence, mechanical.
 *
 * Story 36.7's GA re-gate returned a STOP, and its blocking item 4 is this:
 * a `4.0.0` must not go to dist-tag `latest` while the default `adopt`
 * proposal deletes the installer's own block from `AGENTS.md` and `CLAUDE.md`.
 * Story 39.5 carries Story 39.7 as a named precondition in its command list;
 * this file is the half a person cannot forget to read.
 *
 * WHY A TRACKER ROW AND NOT A TEST RESULT. The work this fence is waiting on is
 * not "the unit tests are green" — Story 39.7's own tests are green from the
 * first commit of the branch. It is waiting on a HUMAN HAVING ACCEPTED THE
 * ADOPTION EVIDENCE: the recorded set of six real adoption runs, read and ruled
 * on by the release owner. The tracker row moving to `done` is the only signal
 * that carries that judgement.
 *
 * WHAT SETTLED IT. Story 39.8 (`_bmad-output/implementation-artifacts/
 * 39-8-ac6-supersession.md`, PO decision of 2026-12-12) records that acceptance.
 * Story 39.7's AC6 originally made the fence wait on a control run that
 * reproduces the deletion; 39.8 supersedes that PASS rule only. AC6's verdict
 * stays INCONCLUSIVE — it did not pass — and the project rests on the
 * structural half of the protection (AC4's deterministic repair, AC5's
 * import-only `CLAUDE.md` rule, and this fence). So this file no longer asks
 * anyone to produce that control run.
 *
 * FAIL CLOSED. Anything this cannot read — a missing tracker, an unparseable
 * one, a row that is not there — BLOCKS. A fence that opens when it cannot see
 * is not a fence, and this one guards the publish that reaches every
 * `npx ma-agents` in the world.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

/** The dist-tag this fence guards. `beta` and anything else pass. */
const LATEST_TAG = 'latest';

/** The tracker row that has to be `done`. */
const STORY_ROW = '39-7-adoption-block-protection';

/** What that row has to say. */
const DONE = 'done';

const DEFAULT_SPRINT_STATUS = path.join(
  ROOT, '_bmad-output', 'implementation-artifacts', 'sprint-status.yaml',
);

/**
 * The status of one tracker row.
 *
 * Read with a line scanner rather than a YAML parse, on purpose: this file is
 * one flat map of `  <id>: <status>   # a very long trailing comment`, the
 * comments run to thousands of characters, and a dependency that fails to load
 * must not be the thing that decides a publish may proceed. A row is a line
 * with exactly two leading spaces, the id, a colon, and a bare word.
 *
 * @returns {{found: boolean, status: string|null, line: number|null}}
 */
function rowStatus(text, row) {
  // EVERY match, not the first. YAML's own rule for a duplicated key is
  // last-one-wins, so a tracker holding `… : done` above `… : backlog` MEANS
  // backlog — and a first-match scanner would open the fence on a file that
  // says the opposite. Returning all of them lets the caller fail closed on the
  // disagreement itself, which is the only safe reading of a file that cannot
  // make up its mind.
  const lines = String(text).split(/\r?\n/);
  const hits = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^ {2}([A-Za-z0-9._-]+):[ \t]*([A-Za-z0-9._-]+)?[ \t]*(?:#.*)?$/);
    if (m && m[1] === row) hits.push({ status: m[2] || null, line: i + 1 });
  }
  if (hits.length === 0) return { found: false, status: null, line: null, hits };
  return { found: true, status: hits[hits.length - 1].status, line: hits[hits.length - 1].line, hits };
}

/**
 * Why this publish may not proceed. Empty means the fence is open.
 *
 * Pure apart from one file read, so every branch is exercisable without npm.
 *
 * @param {{tag: string|null, sprintStatusFile?: string}} input
 * @returns {string[]} one message per blocker
 */
function publishBlockers({ tag, sprintStatusFile = DEFAULT_SPRINT_STATUS }) {
  // NO TAG IS `latest`. `npm publish` with no `--tag` publishes to `latest` —
  // that is npm's default and the reason `publish-npm.js` refuses a missing
  // tag in the first place. A fence that returned "nothing to see" for the one
  // invocation that silently reaches `latest` would be the exact hole this
  // module's own docstring says it must not have.
  if (tag !== null && tag !== undefined && tag !== LATEST_TAG) return [];

  let text;
  try {
    text = fs.readFileSync(sprintStatusFile, 'utf8');
  } catch (err) {
    return [
      `the tracker at ${sprintStatusFile} cannot be read (${err.code || err.message}), so whether `
      + `Story ${STORY_ROW} is finished cannot be established. A \`${LATEST_TAG}\` publish is `
      + 'blocked until it can.',
    ];
  }

  const row = rowStatus(text, STORY_ROW);
  if (!row.found) {
    return [
      `the tracker has no line matching the expected \`  ${STORY_ROW}: <status>\` shape, so whether `
      + `Story 39.7 is finished cannot be established (the row may be there but indented, quoted or `
      + `nested differently). A \`${LATEST_TAG}\` publish is blocked until it can be read.`,
    ];
  }
  if (row.hits.length > 1) {
    return [
      `the tracker holds ${row.hits.length} \`${STORY_ROW}\` rows (lines `
      + `${row.hits.map((h) => h.line).join(', ')}), saying `
      + `${row.hits.map((h) => `\`${h.status}\``).join(' and ')}. A file that contradicts itself about `
      + `whether Story 39.7 is finished is not evidence that it is. Remove the duplicate and re-run.`,
    ];
  }
  if (row.status !== DONE) {
    return [
      `Story ${STORY_ROW} is \`${row.status}\` at ${path.basename(sprintStatusFile)}:${row.line}, `
      + `not \`${DONE}\`. Story 36.7's GA re-gate (verdict STOP, blocking item 4) requires the `
      + 'adoption mitigation to be finished before 4.0.0 goes to dist-tag `latest`: the default '
      + 'adopt proposal was observed deleting the installer\'s own block from AGENTS.md and '
      + 'CLAUDE.md. This row waits on a human having accepted the adoption evidence — the release '
      + 'owner reading Story 39.7\'s recorded adoption runs and ruling on them. Story 39.8 '
      + '(_bmad-output/implementation-artifacts/39-8-ac6-supersession.md) is what settled that '
      + 'question; it superseded AC6\'s PASS rule, so no control run reproducing the deletion is '
      + 'owed. If you are seeing this, the row does not say `done`: get that acceptance recorded, '
      + 'or restore the row if it regressed. Do not edit this file to get past it.',
    ];
  }
  return [];
}

module.exports = { LATEST_TAG, STORY_ROW, DONE, DEFAULT_SPRINT_STATUS, rowStatus, publishBlockers };
