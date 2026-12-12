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
 * first commit of the branch. It is waiting on AC6, which is a recorded set of
 * six real adoption runs whose PASS condition includes a CONTROL run
 * reproducing the deletion, and on a human having read that record. The tracker
 * row moving to `done` is the only signal that carries both.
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
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^ {2}([A-Za-z0-9._-]+):[ \t]*([A-Za-z0-9._-]+)?[ \t]*(?:#.*)?$/);
    if (m && m[1] === row) return { found: true, status: m[2] || null, line: i + 1 };
  }
  return { found: false, status: null, line: null };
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
  if (tag !== LATEST_TAG) return [];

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
      `the tracker has no \`${STORY_ROW}\` row, so whether Story 39.7 is finished cannot be `
      + `established. A \`${LATEST_TAG}\` publish is blocked until it can.`,
    ];
  }
  if (row.status !== DONE) {
    return [
      `Story ${STORY_ROW} is \`${row.status}\` at ${path.basename(sprintStatusFile)}:${row.line}, `
      + `not \`${DONE}\`. Story 36.7's GA re-gate (verdict STOP, blocking item 4) requires the `
      + 'adoption mitigation to be finished before 4.0.0 goes to dist-tag `latest`: the default '
      + 'adopt proposal was observed deleting the installer\'s own block from AGENTS.md and '
      + 'CLAUDE.md. Finish Story 39.7 — AC6 included, which needs a control run that reproduces '
      + 'the deletion — and move the row.',
    ];
  }
  return [];
}

module.exports = { LATEST_TAG, STORY_ROW, DONE, DEFAULT_SPRINT_STATUS, rowStatus, publishBlockers };
