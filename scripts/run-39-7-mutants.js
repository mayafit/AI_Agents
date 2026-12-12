#!/usr/bin/env node
'use strict';

/**
 * Story 39.7 — the mutant runner.
 *
 * A fence that has never been seen to go red is not a fence. This project has
 * shipped two that matched their own explanatory comments and passed files they
 * should have failed (39.2's `python-install-dir`, 39.3's `--all`), so every
 * guard this story adds gets a mutant here, and the run is recorded.
 *
 * For each mutant: apply the single substring replacement, run the named
 * suites, record which failed, then restore the file FROM THE BYTES READ
 * BEFORE THE PATCH — not from git, for the reason given at the restore itself —
 * and verify the restore with a content hash. A mutant that leaves every suite
 * green is reported as a FAILURE OF THE MUTANT RUN, not as a passing test.
 *
 *   node scripts/run-39-7-mutants.js            # all
 *   node scripts/run-39-7-mutants.js m4 m8      # named
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SET = path.join(ROOT, 'test', 'fixtures', 'adoption-block-protection', 'mutants.json');

function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function runSuite(rel) {
  const r = spawnSync(process.execPath, [path.join(ROOT, rel)], { cwd: ROOT, encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const m = out.match(/(\d+) passed, (\d+) failed/);
  const named = [...out.matchAll(/^\s*[✗x]\s(.+?):/gm)].map((x) => x[1].trim());
  return { status: r.status, failed: m ? Number(m[2]) : (r.status === 0 ? 0 : null), names: named, out };
}

function main(argv) {
  const wanted = new Set(argv);
  const { mutants } = JSON.parse(fs.readFileSync(SET, 'utf8'));
  const rows = [];
  let allRed = true;

  // AN ID THAT MATCHES NOTHING IS AN ERROR, not an empty run. Without this a
  // CI step naming a renamed mutant prints "0/0 mutants red" and exits 0,
  // having verified nothing at all.
  const known = new Set(mutants.map((m) => m.id));
  const unknown = [...wanted].filter((id) => !known.has(id));
  if (unknown.length) {
    console.error(`no such mutant: ${unknown.join(', ')}. Known: ${[...known].join(', ')}`);
    return 2;
  }

  for (const m of mutants) {
    if (wanted.size && !wanted.has(m.id)) continue;
    const file = path.join(ROOT, m.file);
    const before = sha(file);
    const text = fs.readFileSync(file, 'utf8');
    // `core.autocrlf` is true in this repository, so the working tree is CRLF
    // while the mutant set is written with `\n`. Match and patch on an
    // LF-normalised copy and restore the file's own endings afterwards, so a
    // mutant is stale only when the CODE moved — never because of a checkout.
    // UNIFORMLY CRLF, or not converted at all. Re-joining a MIXED-ending file
    // with `\r\n` would rewrite bytes no mutant named, and the suite could
    // then go red for that rather than for the mutant — scored as a catch it
    // did not make.
    const crlf = /\r\n/.test(text) && !/[^\r]\n/.test(text);
    const lf = crlf ? text.split('\r\n').join('\n') : text;
    const hits = lf.split(m.find).length - 1;
    if (hits !== 1) {
      console.error(`${m.id}: the target text occurs ${hits} times in ${m.file}; the mutant is stale`);
      rows.push({ id: m.id, ac: m.ac, result: 'STALE', detail: `${hits} matches` });
      allRed = false;
      continue;
    }
    const patched = lf.replace(m.find, m.with);
    fs.writeFileSync(file, crlf ? patched.split('\n').join('\r\n') : patched);
    let red = false;
    const detail = [];
    try {
      for (const s of m.suites) {
        const r = runSuite(s);
        if (r.status !== 0) {
          red = true;
          detail.push(`${path.basename(s)}: exit ${r.status}, ${r.failed} failing`
            + (r.names.length ? ` (${r.names.slice(0, 3).join('; ')}${r.names.length > 3 ? '; …' : ''})` : ''));
        } else {
          detail.push(`${path.basename(s)}: GREEN`);
        }
      }
    } finally {
      // Restored from the bytes read a moment ago, not from git: `git checkout --`
      // restores through the index, and this repository's line-ending config
      // rewrites some files on the way out — a restore that is not byte-exact
      // would leave the working tree dirty and the next mutant reading a file
      // that is not the one the suite is supposed to be guarding.
      fs.writeFileSync(file, text);
      if (sha(file) !== before) throw new Error(`restore of ${m.file} did not match the original bytes`);
    }
    if (!red) allRed = false;
    rows.push({ id: m.id, ac: m.ac, result: red ? 'RED' : 'GREEN (MUTANT SURVIVED)', what: m.what, detail });
  }

  console.log('\n| mutant | AC | what it breaks | result |');
  console.log('|---|---|---|---|');
  for (const r of rows) {
    console.log(`| ${r.id} | ${r.ac} | ${r.what || r.detail} | ${r.result} — ${[].concat(r.detail).join(' / ')} |`);
  }
  const survivors = rows.filter((r) => r.result !== 'RED');
  console.log(`\n${rows.length - survivors.length}/${rows.length} mutants red.`);
  if (survivors.length) console.log(`SURVIVED: ${survivors.map((r) => r.id).join(', ')}`);
  return allRed ? 0 : 1;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { main };
