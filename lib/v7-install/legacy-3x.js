'use strict';
/**
 * The 3.x half of Story 39.3: detection, the verified backup, and the strip
 * that must happen BEFORE the first Skills CLI `add` (FR298, FR294).
 *
 * Everything here is governed by one rule, inherited from Story 31.16 and the
 * bug that produced it (`obsolete-tool-dir-sweep-deletes-user-authored-skills`):
 *
 *     the record is POSITIVE evidence only.
 *
 * `.ma-agents.json` says what ma-agents installed. It does NOT say what it did
 * not install: bmad-method's own PluginResolver writes skills into these same
 * trees and writes no record, and users hand-author skills there. So a folder
 * the record names is ours to remove, and a folder it does not name is content
 * of unknown provenance that we keep. That asymmetry is the whole design. It
 * deliberately over-preserves — a stale folder costs the user an `rm -rf` we
 * print for them, a deleted hand-written skill costs them the file.
 *
 * Why the strip has to run before the first `add` is not a style preference;
 * Story 36.1 AC13 measured all three reasons against a real 3.18.1 tree:
 *
 *   1. the Skills CLI replaces a same-named folder WHOLE — `bmad-code-review/`
 *      lost its `steps/step-01…04-*.md` and had `SKILL.md` rewritten, with the
 *      plan box printing `overwrites:` and `-y` proceeding;
 *   2. fourteen tracked 3.x `bmad-*` folders share a name with a v7 skill;
 *   3. `setup.py --status` counts a leftover `bmad-*` folder with no
 *      `bmod.toml` as an installed member of `core-tools` or `method`.
 *
 * So "add first, clean afterwards" does not merely look untidy. It overwrites
 * files the backup was taken to protect, and it leaves the module's reported
 * membership wrong.
 */

const fs = require('fs');
const path = require('path');
const markerBlock = require('../inject/marker-block');

/** The 3.x per-tool-directory install record. NOT a project-root file. */
const LEGACY_RECORD = '.ma-agents.json';

/** Derived from the record and left alone by the Skills CLI; never residue. */
const LEGACY_BOOKKEEPING = Object.freeze([LEGACY_RECORD, 'MANIFEST.yaml']);

/** The 3.x module directory, removed wholesale — it has no 4.x counterpart. */
const MA_SKILLS_REL = path.join('_bmad', 'ma-skills');

/**
 * The file that tells a v7 skill from a v6 one.
 *
 * Measured, not assumed. Story 36.1 AC13 ran `setup.py --status` over a real
 * 3.18.1 tree and found that "v6 `bmad-*` folders WITHOUT `bmod.toml` are
 * counted as installed members by name". The same tree, checked here while
 * this story was written, holds 42 `bmad-*` folders and not one `bmod.toml`.
 * So the presence of this file is the discriminator, and it is also what makes
 * the sweep idempotent: after the upgrade the v7 skills DO carry `bmod.toml`,
 * so a second run sweeps nothing.
 */
const MODULE_RECORD_FILE = 'bmod.toml';

/** Upstream reserves this prefix (FR287); no ma-agents-owned skill may use it. */
const BMAD_PREFIX = 'bmad-';

/**
 * Every instruction file the 3.x installer wrote (F29 "Upgrade from 3.x").
 *
 * `.roomodes` is here even though the 4.x writers skip it: the BACKUP copies
 * it regardless of form, and only the writers discriminate (D5).
 */
const LEGACY_INSTRUCTION_FILES = Object.freeze([
  'AGENTS.md',
  'CLAUDE.md',
  '.clinerules',
  '.roomodes',
  path.join('.github', 'copilot-instructions.md'),
]);

/** Where 3.x artefacts go when `[core] output_folder` says nothing. */
const DEFAULT_OUTPUT_FOLDER = '_bmad-output';

/**
 * The 3.x instruction-block markers (Story 41.4).
 *
 * Upper case, hyphenated: nothing else in 4.x matches them, by design.
 * `marker-block.js` compares a marker against a whole line with no trimming,
 * prefix matching or case folding, which is what stops the installer
 * clobbering the `ma-standards` block, upstream's block or a user's own
 * markers. THAT RULE IS CORRECT AND IS NOT WIDENED HERE: this module hands
 * the old markers to the same generic primitive instead.
 */
const LEGACY_MARKERS = Object.freeze({
  start: '<!-- MA-AGENTS-START -->',
  end: '<!-- MA-AGENTS-END -->',
});

/**
 * Remove the 3.x block from every legacy instruction file (Story 41.4).
 *
 * THE DEFECT THIS FIXES. Before 4.0.1 an upgrade left the 3.x block exactly
 * where it was and appended the 4.x block underneath, so an upgraded project
 * carried TWO ma-agents blocks that disagreed - one of them frozen for ever,
 * because no later install, update or uninstall matches those markers. Found
 * on a real upgraded 3.18.1 project: the stale block named a skills directory
 * that did not apply to the project and stated a different BMAD phase model
 * from the live one.
 *
 * WHY REMOVING IS SAFE. The 3.x block is tool-owned by 3.x's own contract.
 * The header 3.x wrote says so verbatim - "Edit outside the
 * MA-AGENTS-START/END markers to preserve your changes" - and the block text
 * repeats that its contents are regenerated on every install. Taking it away
 * takes nothing the user was ever told they could keep, and the upgrade has
 * already copied the file into the backup before this runs.
 *
 * WHAT IS NOT TOUCHED. Every byte outside the markers, including the "Generated
 * by ma-agents" header line and any prose the user added. Some of that is
 * itself stale - a phase model, a `_bmad/bmm/config.yaml` path - and it is
 * still not ours. A human decides what to do with their own text.
 *
 * MALFORMED MARKERS ARE SKIPPED, NEVER GUESSED AT. `locate` throws on
 * duplicated, unbalanced or out-of-order markers and refuses to write; this
 * reports that and moves on. Deleting from a start marker to end-of-file
 * because the end marker is missing would destroy user content, and a throw
 * that escapes would abort the upgrade after the skills were written - the
 * same half-upgraded state Story 39.5 found with `.clinerules`.
 *
 * A file left holding nothing but whitespace is DELETED, which is NFR49 and
 * `marker-block.js`'s own rule. In practice it does not arise on an upgrade:
 * 3.x always wrote a header line above the block, so something always
 * remains. If it ever does, `AGENTS.md` is recreated by the injection that
 * follows; an OPTIONAL target such as `CLAUDE.md` is only written when
 * present, so it would stay gone - correctly, since nothing of the user's
 * was in it.
 *
 * NO `fsImpl` HERE, DELIBERATELY. `marker-block.removeFile` closes over the
 * real `fs`, so an injected filesystem would be honoured by the existence
 * checks and ignored by the write - a fake that silently edits the real disk.
 * Half an injection point is worse than none.
 *
 * Returns one entry per file acted on or refused; a file with no 3.x block
 * produces nothing.
 */
function stripLegacyBlocks(projectRoot) {
  const results = [];
  for (const rel of LEGACY_INSTRUCTION_FILES) {
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) continue;
    // `.clinerules` is a DIRECTORY in a real 3.x project - 3.18.1 creates
    // `.clinerules/workflows/` itself - and `existsSync` is true for it. Story
    // 39.5 shipped an upgrade that died with EISDIR on exactly this.
    try { if (!fs.statSync(abs).isFile()) continue; } catch { continue; }
    try {
      const action = markerBlock.removeFile(abs, LEGACY_MARKERS);
      if (action === 'removed' || action === 'deleted') results.push({ file: rel, action });
    } catch (err) {
      results.push({
        file: rel,
        action: 'skipped',
        reason: `${err.message}; the 3.x block was left exactly as found`,
      });
    }
  }
  return results;
}

/**
 * The tool skills directories 3.x could have installed into.
 *
 * Taken from the 3.x installer's own agent registry rather than a list copied
 * here, because a list copied here goes stale silently: a tool added to 3.x in
 * a maintenance release would simply never be backed up or stripped. Agents can
 * share a directory, so the result is deduplicated and sorted.
 *
 * Story 39.16 retired `kilocode` and `roo-code`, which both targeted
 * `.agents/skills` — the directory itself is unaffected because `copilot`
 * still targets it, so a 3.x tree written for either retired tool is still
 * backed up and stripped here. That is luck, not design: reading the CURRENT
 * registry to decide what an OLD installer wrote is only sound while every
 * retired tool's directory is still claimed by a supported one. Retiring the
 * last tool that targets some directory would make 3.x trees in it invisible
 * to the upgrade, and the fix then is an explicit legacy-directory list, not
 * a wider registry.
 */
function legacyToolDirs(projectRoot, { agents = null } = {}) {
  let list = agents;
  if (!list) {
    // Required lazily: the 3.x registry drags in a large module graph, and a
    // 4.x-only install must not pay for it (AC5 keeps the READ fenced; this
    // keeps the load fenced too).
    list = require('../agents').getAllAgents();
  }
  const seen = new Map();
  const cwd = process.cwd();
  for (const agent of list) {
    let dir;
    try {
      dir = agent.getProjectPath ? agent.getProjectPath() : null;
    } catch {
      dir = null;
    }
    if (!dir) continue;
    // `getProjectPath()` takes no argument and builds its path from
    // `process.cwd()`. The DIRECTORY is the registry's data; the root is not.
    // So take the relative tail and re-root it on `projectRoot`, or an
    // upgrade run from anywhere but the project would back up and strip the
    // wrong tree entirely.
    const rel = path.relative(cwd, dir);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) continue;
    const abs = path.resolve(projectRoot, rel);
    if (!seen.has(abs)) seen.set(abs, []);
    seen.get(abs).push(agent.id || agent.name || null);
  }
  return [...seen.entries()]
    .map(([dir, ids]) => ({ dir, agents: ids.filter(Boolean).sort() }))
    .sort((a, b) => (a.dir < b.dir ? -1 : 1));
}

/**
 * Read one directory's 3.x record.
 *
 * An unreadable or unparseable record yields `null`, which callers treat as
 * "no evidence" — never as "nothing was installed, so everything is residue".
 */
function readLegacyRecord(dir, fsImpl = fs) {
  const file = path.join(dir, LEGACY_RECORD);
  let text;
  try {
    text = fsImpl.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

/** The folder names a record claims — each key IS an on-disk basename. */
function recordedSkills(record) {
  if (!record || !record.skills || typeof record.skills !== 'object') return [];
  return Object.keys(record.skills).sort();
}

/**
 * The v6 `bmad-*` folders in one directory.
 *
 * WHY THIS EXISTS, and why the record alone is not enough.
 *
 * The story was specified on the assumption that `.ma-agents.json` names the
 * 3.x `bmad-*` folders. It does not. Measured on this repository's own tracked
 * 3.x tree: `.agents/skills/` holds 42 `bmad-*` folders and the record names
 * exactly TWO of them (`bmad-sprint-planning`, `bmad-sprint-status`). The
 * other 40 — including all fourteen names 36.1 AC13 found colliding with v7
 * skills — were written by bmad-method's own PluginResolver, which writes no
 * record at all. A purely record-driven strip would therefore have removed 2
 * of 42 and left every colliding folder in place, which is the exact state
 * AC13 showed ends in `bmad-code-review/` losing its `steps/*.md` to a whole-
 * folder overwrite and `setup.py --status` miscounting the leftovers.
 *
 * So these folders need a provenance signal of their own, and they have one:
 * the `bmad-` prefix is RESERVED by upstream (FR287 — no ma-agents-owned skill
 * may carry it, enforced by its own CI test). A `bmad-*` folder with no
 * `bmod.toml` is v6 bmad-method output by construction, not user content, and
 * Story 31.16's "preserve unknown provenance" rule is not in tension with
 * removing it: its provenance is known.
 *
 * Two things keep this honest. The backup (AC3) has already copied every one
 * of these folders aside before a single removal, so even a wrong call here is
 * recoverable. And the swept names are REPORTED, not silently dropped.
 */
function v6SkillFolders(dir, { fsImpl = fs } = {}) {
  let names;
  try {
    names = fsImpl.readdirSync(dir);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names.sort()) {
    if (!name.startsWith(BMAD_PREFIX)) continue;
    const abs = path.join(dir, name);
    let st;
    try { st = fsImpl.statSync(abs); } catch { continue; }
    if (!st.isDirectory()) continue;
    // A v7 skill of the same name is NOT swept: it carries the module record,
    // and sweeping it would make the upgrade destroy what it had just
    // installed on any second run.
    if (fsImpl.existsSync(path.join(abs, MODULE_RECORD_FILE))) continue;
    out.push(name);
  }
  return out;
}

/**
 * Is this a 3.x project, and what does it hold?
 *
 * The test is the RECORD, not the tree (AC4): a directory carrying a
 * `.ma-agents.json` with a non-empty `skills` map. Guessing from folder names
 * would misclassify a 4.x project that happens to hold a `bmad-*` folder — and
 * then back up and strip a project that has nothing to upgrade.
 */
function detectLegacy(projectRoot, { agents = null, fsImpl = fs } = {}) {
  const dirs = [];
  for (const entry of legacyToolDirs(projectRoot, { agents })) {
    const record = readLegacyRecord(entry.dir, fsImpl);
    const recorded = recordedSkills(record);
    if (!record) continue;
    // Only what is still ON DISK counts.
    //
    // `.ma-agents.json` is deliberately left in place by the strip (F29: the
    // Skills CLI leaves it unchanged), so after a completed upgrade it still
    // lists skills that are long gone. Taking the record at its word made an
    // already-upgraded project report `is3x: true` for ever, and any later
    // install that changed the fingerprint — a different module set, another
    // tool — would take the upgrade path again and write a second, pointless
    // `.ma-agents-backup-<datetime>/`. The idempotence test missed it because
    // an IDENTICAL re-run short-circuits before detection ever runs.
    const skills = recorded.filter((n) => fsImpl.existsSync(path.join(entry.dir, n)));
    const v6 = v6SkillFolders(entry.dir, { fsImpl }).filter((n) => !skills.includes(n));
    dirs.push({
      ...entry,
      record,
      recorded,
      skills,
      v6,
      recordFile: path.join(entry.dir, LEGACY_RECORD),
      installerVersion: record.toolVersion || null,
      recordedAgents: Array.isArray(record.agents) ? [...record.agents].sort() : [],
    });
  }
  const withSkills = dirs.filter((d) => d.skills.length > 0 || d.v6.length > 0);
  return {
    is3x: withSkills.length > 0,
    dirs,
    /** Only the directories there is actually something to strip in. */
    stripDirs: withSkills,
    maSkills: path.join(projectRoot, MA_SKILLS_REL),
    hasMaSkills: fsImpl.existsSync(path.join(projectRoot, MA_SKILLS_REL)),
    installerVersions: [...new Set(withSkills.map((d) => d.installerVersion).filter(Boolean))].sort(),
  };
}

/**
 * The 3.x output folder, read from the project's own config when it has one.
 *
 * A project that moved `[core] output_folder` keeps its artefacts somewhere
 * else, and backing up `_bmad-output/` regardless would back up an empty or
 * absent directory and quietly leave the real one unprotected. When no config
 * answers, the default is used and the caller is told which it got.
 */
function legacyOutputFolder(projectRoot, fsImpl = fs) {
  const candidates = [
    path.join(projectRoot, '_bmad', 'config.yaml'),
    path.join(projectRoot, '_bmad', 'config.toml'),
  ];
  for (const file of candidates) {
    let text;
    try {
      text = fsImpl.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    // Both forms are `output_folder: value` / `output_folder = "value"` on one
    // line. A full parser for two shapes of one key would be more code and
    // more to get wrong than the key itself is worth.
    const m = text.match(/^[ \t]*output_folder[ \t]*[:=][ \t]*["']?([^"'\r\n#]+)/m);
    if (m) {
      const value = m[1].trim();
      if (value) return { folder: value, from: file };
    }
  }
  return { folder: DEFAULT_OUTPUT_FOLDER, from: null };
}

/**
 * Everything the upgrade copies aside before it removes anything (AC3).
 *
 * Returns entries rather than paths so the backup can keep the project's own
 * layout inside `.ma-agents-backup-<datetime>/`, which is what makes a manual
 * restore a copy rather than a puzzle.
 */
function backupSet(projectRoot, legacy, { fsImpl = fs } = {}) {
  const out = [];
  const seen = new Set();
  const add = (rel) => {
    const key = rel.split(path.sep).join('/');
    if (seen.has(key)) return;
    // Nesting, not just duplication: `_bmad/ma-skills` is both inside the
    // `_bmad` entry and a strip target in its own right. Adding it twice
    // copies it twice and — the part that actually showed — made the
    // "backup verified: N files" line over-report, which is a number the user
    // is asked to trust.
    for (const had of seen) if (key.startsWith(`${had}/`)) return;
    const abs = path.join(projectRoot, rel);
    if (!fsImpl.existsSync(abs)) return;
    seen.add(key);
    out.push({ rel: key, abs, kind: fsImpl.statSync(abs).isDirectory() ? 'dir' : 'file' });
  };
  add('_bmad');
  const output = legacyOutputFolder(projectRoot, fsImpl);
  add(output.folder);
  for (const d of legacy.dirs) {
    add(path.relative(projectRoot, d.recordFile));
  }
  for (const f of LEGACY_INSTRUCTION_FILES) add(f);

  // EVERY folder the strip will remove.
  //
  // F29's backup set names `_bmad/`, the output folder, `.ma-agents.json` and
  // the instruction files — it does not name the skill folders. Run against a
  // real 3.18.x tree that produced a backup of SIX files while the strip
  // removed EIGHTY-FIVE folders, so the one invariant that matters here —
  // verify the backup before destroying anything — was protecting almost
  // nothing it was destroying.
  //
  // The folders are not merely reinstallable content: a v6 `bmad-*` folder
  // carries the user's `customize.toml`, and 36.1 AC13 watched
  // `bmad-code-review/` lose `steps/step-01…04-*.md` to a whole-folder
  // overwrite. So the backup covers what the strip removes, which is a
  // superset of F29's list and the only reading under which NFR87's "the
  // backup holds every pre-upgrade file" is true.
  for (const d of legacy.stripDirs || []) {
    const base = path.relative(projectRoot, d.dir);
    for (const name of [...d.skills, ...(d.v6 || [])]) add(path.join(base, name));
  }
  if (legacy.maSkills && fsImpl.existsSync(legacy.maSkills)) {
    add(path.relative(projectRoot, legacy.maSkills));
  }
  return { entries: out, outputFolder: output };
}

/** A sortable, filename-safe stamp: `2026-12-05T19-12-03Z`. */
function backupStamp(now = new Date()) {
  return now.toISOString().replace(/\.\d+Z$/, 'Z').replace(/:/g, '-');
}

function walkFiles(root, fsImpl = fs, base = root, out = []) {
  for (const name of fsImpl.readdirSync(root).sort()) {
    const abs = path.join(root, name);
    const st = fsImpl.lstatSync(abs);
    if (st.isDirectory()) walkFiles(abs, fsImpl, base, out);
    else out.push({ rel: path.relative(base, abs).split(path.sep).join('/'), size: st.size });
  }
  return out;
}

function copyInto(src, dest, kind, fsImpl = fs) {
  fsImpl.mkdirSync(path.dirname(dest), { recursive: true });
  if (kind === 'dir') fsImpl.cpSync(src, dest, { recursive: true });
  else fsImpl.copyFileSync(src, dest);
}

/**
 * Copy the backup set aside and VERIFY it before anything is removed (AC3, D3).
 *
 * The verification is the point. A copy that threw halfway leaves a backup
 * that looks present and is short, and the very next step of the upgrade is
 * irreversible. So every source file is matched against the backup by relative
 * path and size, and any shortfall aborts with nothing removed — the same
 * check-before-write shape `bundle verify` uses before an install writes.
 *
 * This is the highest-consequence code in Epic 39: it is what stands between a
 * failed upgrade the user can walk back and one they cannot.
 */
function makeBackup(projectRoot, legacy, { now = new Date(), fsImpl = fs, log = () => {} } = {}) {
  const set = backupSet(projectRoot, legacy, { fsImpl });
  const name = `.ma-agents-backup-${backupStamp(now)}`;
  const root = path.join(projectRoot, name);
  if (fsImpl.existsSync(root)) {
    throw new Error(`${name} already exists: refusing to write a backup over one that is already there`);
  }

  const expected = [];
  for (const entry of set.entries) {
    if (entry.kind === 'dir') {
      for (const f of walkFiles(entry.abs, fsImpl)) {
        expected.push({ rel: `${entry.rel}/${f.rel}`, size: f.size });
      }
    } else {
      expected.push({ rel: entry.rel, size: fsImpl.statSync(entry.abs).size });
    }
  }

  try {
    fsImpl.mkdirSync(root, { recursive: true });
    for (const entry of set.entries) {
      copyInto(entry.abs, path.join(root, ...entry.rel.split('/')), entry.kind, fsImpl);
      log(`backup: ${entry.rel}`);
    }
  } catch (err) {
    // A partial backup is worse than none, because the next step trusts it.
    try { fsImpl.rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
    throw new Error(`the backup could not be written (${err.message}); nothing has been removed`);
  }

  const missing = [];
  const short = [];
  for (const want of expected) {
    const abs = path.join(root, ...want.rel.split('/'));
    let st;
    try {
      st = fsImpl.statSync(abs);
    } catch {
      missing.push(want.rel);
      continue;
    }
    if (st.size !== want.size) short.push(`${want.rel} (${st.size} of ${want.size} bytes)`);
  }
  if (missing.length || short.length) {
    try { fsImpl.rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
    const parts = [];
    if (missing.length) parts.push(`missing ${missing.length}: ${missing.slice(0, 5).join(', ')}`);
    if (short.length) parts.push(`short ${short.length}: ${short.slice(0, 5).join(', ')}`);
    throw new Error(`the backup is incomplete (${parts.join('; ')}); nothing has been removed`);
  }

  return { dir: root, name, entries: set.entries, files: expected, outputFolder: set.outputFolder };
}

/**
 * Remove the 3.x parts (AC4, AC7 of the story's numbering: the strip).
 *
 * `ops` is an append-only log of what was done in the order it was done. AC4
 * asserts the ORDER from it, because the end state of "strip then add" and
 * "add then strip" can coincide while only one of them is correct — and the
 * incorrect one has already overwritten the files the backup was protecting.
 * An end-state assertion cannot tell them apart, so the log is not debug
 * output; it is the evidence.
 *
 * The bookkeeping files (`.ma-agents.json`, `MANIFEST.yaml`) are deliberately
 * LEFT: F29 says the Skills CLI leaves them unchanged, so removing them here
 * would be this module silently taking on a job nobody assigned it.
 */
function stripLegacy(projectRoot, legacy, { fsImpl = fs, log = () => {}, ops = [] } = {}) {
  const removed = [];
  const kept = [];
  /** Kept because they are v7 skills, not because their provenance is unknown. */
  const v7Kept = [];

  for (const d of legacy.stripDirs) {
    if (!fsImpl.existsSync(d.dir)) continue;
    const present = new Set(fsImpl.readdirSync(d.dir));
    for (const skill of d.skills) {
      const abs = path.join(d.dir, skill);
      if (!present.has(skill) || !fsImpl.existsSync(abs)) {
        // Recorded but already gone: reported, never fatal (AC2's idiom).
        ops.push({ op: 'strip-skip', path: abs, reason: 'recorded but not present' });
        continue;
      }
      fsImpl.rmSync(abs, { recursive: true, force: true });
      ops.push({ op: 'strip-skill', path: abs });
      removed.push(path.relative(projectRoot, abs).split(path.sep).join('/'));
    }
    // The v6 `bmad-*` sweep: known provenance by prefix (FR287), already
    // backed up, and reported by name below.
    for (const name of d.v6 || []) {
      const abs = path.join(d.dir, name);
      if (!fsImpl.existsSync(abs)) {
        ops.push({ op: 'strip-skip', path: abs, reason: 'v6 folder already gone' });
        continue;
      }
      fsImpl.rmSync(abs, { recursive: true, force: true });
      ops.push({ op: 'strip-v6', path: abs });
      removed.push(path.relative(projectRoot, abs).split(path.sep).join('/'));
    }

    // Anything left that neither the record nor the v6 sweep claimed stays,
    // and is NAMED, so the user can see what survived rather than discovering
    // it later.
    //
    // The two reasons for keeping are reported SEPARATELY, and that
    // distinction is not cosmetic. A `bmad-*` folder carrying `bmod.toml` is a
    // v7 skill — part of the install that is being performed right now. The
    // first version of this lumped it in with unknown provenance and told the
    // user to "remove it yourself if it is stale", which would have had them
    // delete the new install one folder at a time.
    for (const name of [...present].sort()) {
      if (d.skills.includes(name) || (d.v6 || []).includes(name) || LEGACY_BOOKKEEPING.includes(name)) continue;
      const rel = path.relative(projectRoot, path.join(d.dir, name)).split(path.sep).join('/');
      if (fsImpl.existsSync(path.join(d.dir, name, MODULE_RECORD_FILE))) v7Kept.push(rel);
      else kept.push(rel);
    }
  }

  if (legacy.hasMaSkills && fsImpl.existsSync(legacy.maSkills)) {
    fsImpl.rmSync(legacy.maSkills, { recursive: true, force: true });
    ops.push({ op: 'strip-ma-skills', path: legacy.maSkills });
    removed.push(MA_SKILLS_REL.split(path.sep).join('/'));
  }

  for (const r of removed) log(`removed 3.x: ${r}`);
  if (v7Kept.length) log(`kept (already v7): ${v7Kept.join(', ')}`);
  if (kept.length) log(`kept (not in any 3.x record): ${kept.join(', ')}`);
  return { removed: removed.sort(), kept: kept.sort(), v7Kept: v7Kept.sort(), ops };
}

/**
 * The three 3.x skills FR287 retires, with what replaces each.
 *
 * Printed by the upgrade so a user who looks for them later finds the answer
 * in the upgrade's own output rather than in a release note.
 */
const RETIRED_3X = Object.freeze([
  ['bmad-sprint-planning', 'ask `bmad` for the board — `bmad-agent-po` plans the sprint against the configured ticket store'],
  ['bmad-sprint-status', 'ask `bmad` for sprint status — `bmad-agent-po` reads the same store'],
  ['bmad-dev-story', 'ask `bmad` to build the story — upstream `bmad-build` replaces it'],
]);

module.exports = {
  LEGACY_RECORD,
  LEGACY_BOOKKEEPING,
  LEGACY_INSTRUCTION_FILES,
  LEGACY_MARKERS,
  stripLegacyBlocks,
  MA_SKILLS_REL,
  MODULE_RECORD_FILE,
  BMAD_PREFIX,
  DEFAULT_OUTPUT_FOLDER,
  RETIRED_3X,
  v6SkillFolders,
  legacyToolDirs,
  readLegacyRecord,
  recordedSkills,
  detectLegacy,
  legacyOutputFolder,
  backupSet,
  backupStamp,
  makeBackup,
  stripLegacy,
};
