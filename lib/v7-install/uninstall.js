'use strict';
/**
 * `uninstall` (Story 39.3 AC1, AC2, AC8; FR298, FR301).
 *
 * One sentence governs this file: **it never removes a file it did not
 * install.** Everything it takes away is named by `<scope>/.ma-agents/
 * install.json`, which Story 39.2 wrote from what the install ACTUALLY added
 * rather than from what was requested.
 *
 * That is why there is no "clean up anything that looks like ours" path. The
 * tree cannot be used as evidence: bmad-method's PluginResolver writes skills
 * into the same directories and records nothing, and users hand-author skills
 * there too. A removal driven by appearance would eventually delete somebody's
 * work, and the user would have no way to know what it took.
 *
 * With no record, this refuses and exits non-zero (AC2). Guessing would be the
 * one behaviour that cannot be walked back.
 */

const fs = require('fs');
const path = require('path');

const { readInstallRecord } = require('./record');
const { resolveScope } = require('./scope');
const { binEntry, runRemove } = require('./skills-cli');
const {
  MA_AGENTS_MARKERS, removeFile, findBlock, MarkerBlockError,
} = require('../inject/marker-block');
const { removeFactOverride } = require('./managed-blocks-fact');

class NothingInstalled extends Error {}

/**
 * Group the record's skills by the agent target they were added for.
 *
 * `adds` is the precise source: each entry is one `add` that succeeded, with
 * its tool and the skills it passed. Falling back to the flat `installedSkills`
 * against every recorded tool would ask the CLI to remove skills from a tool
 * they were never added to — noisy at best, and at worst a removal in a
 * directory this install never touched.
 */
function removalPlan(record) {
  const byTool = new Map();
  for (const add of record.adds || []) {
    if (!add.tool) continue;
    if (!byTool.has(add.tool)) byTool.set(add.tool, new Set());
    for (const s of add.skills || []) byTool.get(add.tool).add(s);
  }
  if (byTool.size === 0) {
    // An older or partial record with no `adds`: fall back to the flat list
    // against the recorded tools, which is still strictly the record.
    for (const tool of record.tools || []) {
      byTool.set(tool, new Set(record.installedSkills || []));
    }
  }
  return [...byTool.entries()]
    .map(([tool, skills]) => ({ tool, skills: [...skills].sort() }))
    .filter((e) => e.skills.length > 0)
    .sort((a, b) => (a.tool < b.tool ? -1 : 1));
}

/**
 * Remove the `ma-agents` block from the files the install recorded writing.
 *
 * Only those files, and only that block. `ma-standards` and `bmad:context`
 * belong to other writers (FR301), and the user's own prose belongs to the
 * user; Story 36.5's splice is what keeps all three apart, and `removeFile` is
 * its inverse.
 */
function removeBlocks(projectRoot, record, { fsImpl = fs, log = () => {} } = {}) {
  const injected = record.injected;
  const written = (injected && injected.written) || [];
  const cleared = [];
  const absent = [];
  const mangled = [];
  for (const rel of written) {
    const abs = path.isAbsolute(rel) ? rel : path.join(projectRoot, ...rel.split('/'));
    if (!fsImpl.existsSync(abs)) {
      absent.push(rel);
      continue;
    }
    // A MANGLED PAIR IS REPORTED, NOT THROWN. `findBlock` and `removeFile`
    // both refuse a file whose markers are duplicated, unbalanced or out of
    // order — and an adoption run that deletes one line of a pair instead of
    // both leaves exactly that. Letting it escape aborts `uninstall` partway
    // through, with the install record already gone or about to be.
    let present;
    try {
      present = findBlock(fsImpl.readFileSync(abs, 'utf8'), MA_AGENTS_MARKERS);
    } catch (err) {
      if (!(err instanceof MarkerBlockError)) throw err;
      mangled.push({ file: rel, reason: err.message });
      log(`block left alone: ${rel} — ${err.message}`);
      continue;
    }
    if (!present) {
      // Someone already took it out, or `bmad-project-context` proposed the
      // de-duplication FR301 allows. Either way there is nothing of ours left
      // and nothing to report as a failure.
      absent.push(rel);
      continue;
    }
    removeFile(abs, MA_AGENTS_MARKERS);
    cleared.push(rel);
    log(`block removed: ${rel}`);
  }
  return { cleared: cleared.sort(), absent: absent.sort(), mangled };
}

/**
 * Run the uninstall.
 *
 * `spawn` is injected so the whole flow can be asserted without a Skills CLI
 * present, which is also how AC1's "the unrecorded survivors are untouched"
 * can be a byte comparison over a real directory tree.
 */
function runUninstall({
  projectRoot = process.cwd(),
  scope = 'project',
  spawn,
  fsImpl = fs,
  log = () => {},
  ops = [],
} = {}) {
  const paths = resolveScope({ projectRoot, scope });
  let record;
  try {
    record = readInstallRecord(paths);
  } catch (err) {
    throw new Error(`${err.message}\nThe install record is unreadable; nothing has been removed.`);
  }
  if (!record) {
    throw new NothingInstalled(
      `no install record at ${path.join(paths.base, 'install.json')}\n`
      + 'There is nothing recorded to remove, and uninstall does not guess from the project tree:\n'
      + 'a skill it did not install is a skill it must not delete.',
    );
  }

  const plan = removalPlan(record);
  const results = [];
  const failed = [];

  if (plan.length === 0) {
    log('the record lists no skills; nothing to remove through the Skills CLI.');
  } else {
    const bin = binEntry(paths.skillsCliDir);
    for (const { tool, skills } of plan) {
      const r = runRemove({ bin, skills, tool, cwd: projectRoot, global: scope === 'global', spawn });
      ops.push({ op: 'remove', tool, skills, ok: r.ok });
      results.push(r);
      if (r.ok) {
        log(`removed ${skills.length} skill(s) from ${tool}`);
      } else {
        // AC2: an entry naming a skill that is already gone is reported and
        // skipped, not fatal. The run is still surfaced so the user can see
        // what the CLI said rather than being told only that something failed.
        failed.push({ tool, skills, status: r.status, tail: r.tail });
        log(`skills remove exited ${r.status} for ${tool}; continuing:\n  ${r.tail}`);
      }
    }
  }

  const blocks = removeBlocks(projectRoot, record, { fsImpl, log });

  // Story 39.7 AC2. Driven by the record, like everything else here: a project
  // whose install never wrote the fact is one this uninstall must not touch
  // the customization file of. `removeFactOverride` itself takes exactly the
  // bracketed region and leaves every other byte alone.
  const factRecord = record.managedBlocksFact;
  const fact = factRecord && factRecord.present
    ? removeFactOverride({ projectRoot, fsImpl })
    : { outcome: 'not-recorded', file: null, error: null };
  if (fact.outcome === 'removed' || fact.outcome === 'deleted') {
    log(`tool-managed fact ${fact.outcome}: ${path.relative(projectRoot, fact.file).split(path.sep).join('/')}`);
  } else if (fact.outcome === 'write-failed') {
    // REPORTED, and carried in `failed`. Silently succeeding here would tell
    // the user the uninstall is complete while the project still carries a
    // ma-agents region in a customization file pointing at a tool that is gone.
    const rel = path.relative(projectRoot, fact.file).split(path.sep).join('/');
    failed.push({ tool: 'managed-blocks-fact', skills: [], status: null, tail: `${rel}: ${fact.error}` });
    log(`could not remove the tool-managed fact from ${rel}: ${fact.error}`);
  }

  // The installer's own state goes last: while it exists, a re-run can still
  // see what this run was doing. Removing it first would turn an interrupted
  // uninstall into AC2's "no record" case with skills still on disk.
  const stateRemoved = [];
  if (fsImpl.existsSync(paths.base)) {
    fsImpl.rmSync(paths.base, { recursive: true, force: true });
    ops.push({ op: 'remove-state', path: paths.base });
    stateRemoved.push(path.relative(projectRoot, paths.base).split(path.sep).join('/') || paths.base);
    log(`removed ${stateRemoved[0]}`);
  }

  return {
    record, plan, results, failed, blocks, fact, stateRemoved, paths, ops,
    skills: record.installedSkills || [],
  };
}

module.exports = { NothingInstalled, removalPlan, removeBlocks, runUninstall };
