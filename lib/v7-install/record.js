'use strict';
/**
 * Step 7: `<scope>/.ma-agents/install.json` (Story 39.2 AC7, FR298).
 *
 * This file is the only thing standing between 39.3's `uninstall` and either
 * leaving skills behind or deleting files it did not install. It therefore
 * records what was ACTUALLY added — the skills, the agent targets and the
 * sources — and not what was requested: a module that failed to add, or a tool
 * that was skipped for having no Skills CLI target, must not appear here, or
 * uninstall will try to remove something no install ever wrote.
 *
 * It is written deterministically (sorted, stable key order) so that AC11's
 * "a second install changes no file" can be a byte comparison. The one field
 * that cannot be deterministic is the timestamp, which is why AC1's tree
 * comparison excludes it and why it is kept in a single, clearly named place
 * rather than sprinkled through the record.
 */

const fs = require('fs');
const path = require('path');

const SCHEMA = 1;
const FILE = 'install.json';

function sortedUnique(list) {
  return [...new Set(list)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Build the record from what the install actually did.
 *
 * `runs` are the `add` invocations that SUCCEEDED, each carrying its source,
 * tool and the skills it passed. `skipped` are the tools the install declined
 * to use, recorded with the reason so `status` can report them rather than
 * leaving the user to wonder where a tool went.
 */
function buildInstallRecord({
  version, bmadRef, scope, paths, platform, modules, runs = [], skipped = [],
  sources = [], answeredModules = {}, injected = null, unconfigured = [], now = new Date(),
}) {
  const installedSkills = sortedUnique(runs.flatMap((r) => r.skills || []));
  const tools = sortedUnique(runs.map((r) => r.tool));
  return {
    schema: SCHEMA,
    installer: { version, installedAt: now.toISOString() },
    bmadRef: bmadRef ? { ...bmadRef } : null,
    scope,
    platform,
    paths: {
      base: paths.base,
      runtime: paths.runtimeDir,
      skillsCli: paths.skillsCliDir,
      uvConfig: paths.uvConfig,
      uvConfigIsShared: paths.uvConfigIsShared,
    },
    modules: modules
      .map((m) => ({
        code: m.code,
        version: m.version,
        record: m.recordFolder,
        source: m.source,
        skills: sortedUnique([m.recordFolder, ...m.members]),
        answers: answeredModules[m.code] ? { ...answeredModules[m.code] } : {},
      }))
      .sort((a, b) => (a.code < b.code ? -1 : 1)),
    tools,
    skippedTools: [...skipped].sort((a, b) => (a.tool < b.tool ? -1 : 1)),
    additionalSources: [...sources].sort(),
    /** Every skill this install added, flat — what uninstall removes. */
    installedSkills,
    adds: runs
      .map((r) => ({ source: r.source, tool: r.tool, codes: [...(r.codes || [])].sort(), skills: sortedUnique(r.skills || []) }))
      .sort((a, b) => (a.source === b.source ? (a.tool < b.tool ? -1 : 1) : a.source < b.source ? -1 : 1)),
    /**
     * Modules installed without a required config answer (Story 39.19 AC5).
     *
     * Kept so `status` and a support transcript can see the gap without
     * re-deriving the rule from the bundle — which they could not do anyway
     * once the bundle is gone. Always an array; empty is the normal case.
     */
    unconfigured: [...unconfigured].map((u) => ({ module: u.module, keys: [...u.keys] })),
    injected,
  };
}

function recordPath(paths) {
  return paths.installRecord || path.join(paths.base, FILE);
}

function writeInstallRecord(paths, record) {
  const file = recordPath(paths);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  return file;
}

function readInstallRecord(paths) {
  const file = recordPath(paths);
  if (!fs.existsSync(file)) return null;
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (record.schema !== SCHEMA) {
    throw new Error(`${file}: schema ${record.schema}, this installer writes ${SCHEMA}`);
  }
  return record;
}

/**
 * The parts of two records that must match for an install to be a no-op.
 *
 * The timestamp is the one field a re-install always changes, so AC11's
 * idempotence is judged on everything else. Returning the comparable view
 * rather than a boolean lets a caller show WHAT differs.
 */
function comparable(record) {
  if (!record) return null;
  const { installer, ...rest } = record;
  return { ...rest, installer: { version: installer.version } };
}

module.exports = { SCHEMA, FILE, buildInstallRecord, writeInstallRecord, readInstallRecord, recordPath, comparable };
