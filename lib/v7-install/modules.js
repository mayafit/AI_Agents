'use strict';
/**
 * The modules a bundle can install, read from the bundle itself (Story 39.2
 * AC5, FR283, FR297).
 *
 * A module is any skill folder whose `bmod.toml` declares a `code`. Upstream
 * uses two shapes for that, and both must be read (Story 39.18):
 *
 *   - a `bmod-<code>` record folder whose record lists its MEMBER skills;
 *   - a *single-skill* module, where the one skill IS the module: the record
 *     sits in that skill's own folder, which is named for the skill rather
 *     than the code, and lists no members because there are none to list.
 *     `founder` and `creative` ship this way at v7.2.1 and v7.3.0.
 *
 * So a record is recognised by what it DECLARES, not by what its folder is
 * called. Recognising it by a `bmod-` prefix made both single-skill modules
 * invisible, and `founder` was offered by the wizard anyway — the install died
 * at `the bundle carries no module founder`.
 *
 * The installer has no hardcoded list of members: it reads each record,
 * because a list in the installer and a list in the record is the same drift
 * hazard as a hardcoded wheelhouse, and it fails the same way — an upstream
 * commit adds a member, the installer never installs it, and nobody notices
 * until the skill is missing.
 *
 * Only the `[bmod]` table is read, and only three keys of it, so this is a
 * targeted reader rather than a TOML parser. Anything it cannot read is an
 * error naming the file: a record it half-understands would produce a module
 * missing some of its skills, which is exactly the failure above.
 */

const fs = require('fs');
const path = require('path');

/** `[bmod]` ... up to the next table header. */
const BMOD_TABLE = /^\[bmod\][ \t]*\r?\n([\s\S]*?)(?=^\[|(?![\s\S]))/m;

function tableValue(body, key) {
  const m = new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm').exec(body);
  return m ? m[1] : null;
}

/** A single- or multi-line array of basic strings. */
function tableArray(body, key) {
  const m = new RegExp(`^${key}\\s*=\\s*\\[([\\s\\S]*?)\\]`, 'm').exec(body);
  if (!m) return null;
  const out = [];
  for (const item of m[1].split(',')) {
    const t = item.replace(/#.*$/, '').trim();
    if (!t) continue;
    const s = /^"([^"]*)"$/.exec(t);
    if (!s) return { error: `cannot read ${key} entry ${JSON.stringify(t)}` };
    out.push(s[1]);
  }
  return out;
}

/** `[[bmod.config_questions]]` ... up to the next table header. */
const QUESTION_TABLE = /^\[\[bmod\.config_questions\]\][ \t]*\r?\n([\s\S]*?)(?=^\[|(?![\s\S]))/gm;

/**
 * The config questions a record declares.
 *
 * The wizard needs these BEFORE anything is installed — it has to ask them in
 * the same run that selects the modules — whereas `setup.py
 * --list-config-questions` can only answer once the skills are on disk. So the
 * declarations are read here and the PENDING filter stays where it belongs, at
 * setup time: a question the project has already answered must not be asked
 * again, and only `setup.py` knows which those are.
 *
 * `key`, `prompt` and `default` are required of every entry, as upstream's own
 * parser requires them: a half-read question would be asked without its text or
 * sent without its key.
 */
function readQuestions(text, file, code) {
  const out = [];
  QUESTION_TABLE.lastIndex = 0;
  let m;
  while ((m = QUESTION_TABLE.exec(text)) !== null) {
    const body = m[1];
    const q = { module: code };
    for (const field of ['key', 'prompt', 'default']) {
      const v = tableValue(body, field);
      if (v === null) throw new Error(`${file}: [[bmod.config_questions]] entry ${out.length} has no ${field}`);
      q[field] = v;
    }
    q.scope = tableValue(body, 'scope') || 'team';
    out.push(q);
  }
  return out;
}

/**
 * Read one `bmod.toml`.
 *
 * An ABSENT `skills` list means a single-skill module: the record's own folder
 * is the whole module, so there are no members to name. A MALFORMED one is
 * still an error — absent and unreadable must not look alike, because an
 * unreadable list would silently install a module short of its members.
 */
function readModuleRecord(file) {
  const text = fs.readFileSync(file, 'utf8');
  const table = BMOD_TABLE.exec(text);
  if (!table) throw new Error(`${file}: no [bmod] table`);
  const body = table[1];
  const code = tableValue(body, 'code');
  if (!code) throw new Error(`${file}: [bmod] has no code`);
  const version = tableValue(body, 'version');
  if (!version) throw new Error(`${file}: [bmod] ${code} has no version`);
  const skills = tableArray(body, 'skills');
  const singleSkill = skills === null;
  if (!singleSkill && skills.error) throw new Error(`${file}: ${skills.error}`);
  return {
    code,
    version,
    members: singleSkill ? [] : skills,
    singleSkill,
    questions: readQuestions(text, file, code)
  };
}

/**
 * Does this folder hold a module record?
 *
 * A `bmod.toml` alone is not enough: 108 of the 118 in the bundle are skill
 * manifests, which declare no `code`. Those are not modules and must not be
 * reported as unreadable ones either — pushing them at `readModuleRecord`
 * would bury the real problems under a hundred lines of noise.
 */
function declaresModuleCode(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return false; }
  const table = BMOD_TABLE.exec(text);
  return Boolean(table && tableValue(table[1], 'code'));
}

/**
 * Every folder under `root` whose `bmod.toml` declares a module code.
 *
 * Neither the folder's name nor its depth is assumed: upstream keeps records
 * under `skills/`, names a single-skill module's folder for the skill, and a
 * bundled repository may nest them differently. The search is bounded by
 * `maxDepth` so a deep tree cannot turn discovery into a full-disk walk.
 */
function findRecords(root, { maxDepth = 6 } = {}) {
  const found = [];
  const walk = (dir, depth) => {
    if (depth > maxDepth) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const abs = path.join(dir, e.name);
      const toml = path.join(abs, 'bmod.toml');
      if (fs.existsSync(toml) && declaresModuleCode(toml)) {
        found.push({ recordFolder: e.name, file: toml, dir: abs });
        continue; // a record holds no nested records
      }
      walk(abs, depth + 1);
    }
  };
  walk(root, 0);
  return found.sort((a, b) => (a.recordFolder < b.recordFolder ? -1 : 1));
}

/**
 * Every module the bundle offers, by code.
 *
 * `source` is what the Skills CLI installs from: the REPOSITORY root inside the
 * bundle (`bundle/bmad-method`, `bundle/ma-bmad-extensions`, …), which is the
 * form the CLI takes and the form the extension repository's own install test
 * uses. `skillsFor` then gives the `--skill` list: the record folder itself
 * plus every member, because a record alone installs no member and an `add`
 * without `--skill` installs every skill of the source.
 */
function discoverModules(bundleDir) {
  const byCode = new Map();
  const problems = [];
  let sources;
  try {
    sources = fs.readdirSync(bundleDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== 'runtime' && e.name !== 'skills-cli')
      .map((e) => path.join(bundleDir, e.name));
  } catch (err) {
    throw new Error(`cannot read the bundle at ${bundleDir}: ${err.message}`);
  }
  for (const source of sources) {
    for (const r of findRecords(source)) {
      let record;
      try { record = readModuleRecord(r.file); } catch (err) { problems.push(err.message); continue; }
      if (byCode.has(record.code)) {
        problems.push(`module code ${record.code} is declared twice: ${byCode.get(record.code).file} and ${r.file}`);
        continue;
      }
      byCode.set(record.code, { ...record, ...r, source });
    }
  }
  return { modules: byCode, problems };
}

/**
 * The `--skill` list for one module: its record folder and every member.
 *
 * For a single-skill module that is the record folder alone, which is the one
 * skill — exactly what upstream's own installer adds for it.
 */
function skillsFor(module) {
  return [module.recordFolder, ...module.members];
}

module.exports = {
  readModuleRecord, readQuestions, findRecords, declaresModuleCode, discoverModules, skillsFor
};
