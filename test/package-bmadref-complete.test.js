'use strict';

/**
 * Story 39.4 AC5 (FR302) — `bmadRef` is complete at pack time.
 *
 * A DEVIATION from AC5 as written, stated here rather than buried:
 *
 *   AC5 asks that `core`, `skillsCli`, `tea`, `cis` and `extensions` each be
 *   NON-EMPTY. `cis` is deliberately empty, and has been since 39.1. F29
 *   "Bundle" says "a repository whose tag carries no bmod record is OMITTED and
 *   the omission recorded in the manifest", and `test/bmad-ref-record.test.js`
 *   (shipped with 39.1, reviewed and merged) encodes exactly that with
 *   `isTagOrEmpty` for `tea`, `cis` and `extensions`. Requiring `cis` non-empty
 *   would mean either pinning a tag that carries nothing, or failing the pack
 *   on a state F29 declares correct.
 *
 *   So AC5 is implemented as: all five keys PRESENT; `core`, `skillsCli` and
 *   `extensions` non-empty — those three are what the bundle cannot be built
 *   without; `tea` and `cis` a tag or the explicit empty string that F29 reads
 *   as an omission. An accidentally blanked `core`, `skillsCli` or `extensions`
 *   — the failure AC5 is actually guarding against, and the one 39.1 made
 *   possible by giving `extensions` meaning — still fails here.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

let failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failures += 1;
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
}

const KEYS = ['core', 'skillsCli', 'tea', 'cis', 'extensions'];
/** The three without which no bundle can be built. */
const REQUIRED_NON_EMPTY = ['core', 'skillsCli', 'extensions'];
/** F29: a repository whose tag carries no bmod record is omitted, recorded as ''. */
const MAY_BE_OMITTED = ['tea', 'cis'];

function packTimeProblems(manifest) {
  const problems = [];
  const ref = manifest.bmadRef;
  if (!ref || typeof ref !== 'object') return ['package.json has no bmadRef'];
  for (const k of KEYS) {
    if (!(k in ref)) problems.push(`bmadRef.${k} is missing`);
  }
  for (const k of REQUIRED_NON_EMPTY) {
    if (k in ref && String(ref[k] || '').trim() === '') problems.push(`bmadRef.${k} is empty`);
  }
  for (const k of MAY_BE_OMITTED) {
    if (!(k in ref)) continue;
    const v = String(ref[k] ?? '');
    if (v !== '' && v.trim() === '') problems.push(`bmadRef.${k} is whitespace, neither a tag nor an omission`);
  }
  return problems;
}

console.log('Story 39.4 — bmadRef completeness at pack time');

check('AC5 bmadRef carries exactly the five keys', () => {
  const keys = Object.keys(pkg.bmadRef || {}).sort();
  assert.deepStrictEqual(keys, [...KEYS].sort(), `bmadRef keys are ${keys.join(', ')}`);
});

check('AC5 nothing required is empty at pack time', () => {
  assert.deepStrictEqual(packTimeProblems(pkg), []);
});

check('AC5 cis is omitted by declaration, not by accident (F29)', () => {
  // If cis ever gains a bmod-carrying tag this flips, and the omission entry in
  // bundle/manifest.json flips with it. The assertion is written so that moment
  // is a deliberate edit rather than a silent drift.
  assert.ok(
    pkg.bmadRef.cis === '' || /^v?\d/.test(pkg.bmadRef.cis),
    `bmadRef.cis is ${JSON.stringify(pkg.bmadRef.cis)}: neither an omission nor a version tag`
  );
});

check('MUTANT blanking a required pin fails the pack', () => {
  for (const k of REQUIRED_NON_EMPTY) {
    const mutant = { ...pkg, bmadRef: { ...pkg.bmadRef, [k]: '' } };
    assert.ok(
      packTimeProblems(mutant).some((p) => p.includes(`bmadRef.${k} is empty`)),
      `blanking bmadRef.${k} was accepted`
    );
  }
});

check('MUTANT dropping a key fails the pack', () => {
  for (const k of KEYS) {
    const ref = { ...pkg.bmadRef };
    delete ref[k];
    assert.ok(
      packTimeProblems({ ...pkg, bmadRef: ref }).some((p) => p.includes(`bmadRef.${k} is missing`)),
      `dropping bmadRef.${k} was accepted`
    );
  }
});

check('AC5 core is a full commit SHA and skillsCli an exact version', () => {
  assert.ok(/^[0-9a-f]{40}$/.test(pkg.bmadRef.core), `bmadRef.core is not a 40-hex SHA: ${pkg.bmadRef.core}`);
  assert.ok(
    /^\d+\.\d+\.\d+/.test(pkg.bmadRef.skillsCli),
    `bmadRef.skillsCli is not an exact version: ${pkg.bmadRef.skillsCli}`
  );
});

console.log(failures === 0 ? '\nAll package-bmadref-complete checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
