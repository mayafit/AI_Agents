'use strict';
/**
 * Bundle verification (Story 39.1 AC5 and AC6, FR299).
 *
 * One function answers both questions, so the build and the install can never
 * disagree about what a complete bundle is:
 *
 *   AC5 the builder calls it on the tree it just wrote, and refuses to finish a
 *       bundle whose manifest is not a bijection with that tree.
 *   AC6 `install` calls it on the bundle it is about to read, BEFORE step 2 of
 *       the install sequence — before the runtime copy, before the Skills CLI
 *       copy, before any `add`, and before anything is written to the project.
 *
 * A subset check would pass a bundle carrying a file nobody recorded, which is
 * precisely the shape a tampered bundle has, so both directions are errors: a
 * manifest entry with no file, and a file with no manifest entry.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MANIFEST_NAME = 'manifest.json';

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Every entry in `root`, as sorted `/`-separated relative paths.
 *
 * Symbolic links are listed, not refused: a bundled CPython contains them, and
 * a verifier that threw on the first one could never check a real bundle. What
 * each link POINTS AT is checked against the manifest below, so a repointed
 * link is caught like any other change.
 */
function listFiles(root) {
  const out = [];
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) { out.push(r); continue; }
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (e.isFile()) out.push(r);
      else throw new Error(`unsupported file type in bundle tree: ${r}`);
    }
  };
  walk(root, '');
  return out.sort(compareStrings);
}

/**
 * The bundle-relative path → SHA-256 map a manifest claims.
 *
 * Every recorded item contributes its files under the item's own path, so the
 * map covers the whole tree and not merely the items' roots.
 */
function manifestFiles(manifest) {
  const map = new Map();
  for (const item of manifest.items || []) {
    const base = item.path;
    for (const f of item.files || []) {
      const rel = base ? `${base}/${f.path}` : f.path;
      if (map.has(rel)) throw new Error(`manifest records ${rel} twice`);
      map.set(rel, f.symlink !== undefined ? { symlink: f.symlink } : { sha256: f.sha256 });
    }
  }
  return map;
}

/**
 * Verify `bundleDir` against its own `manifest.json`.
 *
 * Returns `{ ok, problems, checked }`. `problems` is ordered, so the caller can
 * name "the first offending item" without deciding an order of its own. This
 * function only reads; nothing it does can change the bundle or the project.
 */
function verifyBundle(bundleDir, { manifest } = {}) {
  const problems = [];
  const manifestPath = path.join(bundleDir, MANIFEST_NAME);
  if (!fs.existsSync(manifestPath)) {
    return { ok: false, checked: 0, problems: [`no ${MANIFEST_NAME} in ${bundleDir}`] };
  }
  let doc = manifest;
  if (!doc) {
    try {
      doc = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch (err) {
      return { ok: false, checked: 0, problems: [`${MANIFEST_NAME} is not readable JSON: ${err.message}`] };
    }
  }

  let claimed;
  try {
    claimed = manifestFiles(doc);
  } catch (err) {
    return { ok: false, checked: 0, problems: [err.message] };
  }

  let onDisk;
  try {
    onDisk = listFiles(bundleDir).filter((rel) => rel !== MANIFEST_NAME);
  } catch (err) {
    return { ok: false, checked: 0, problems: [err.message] };
  }

  let checked = 0;
  for (const rel of [...claimed.keys()].sort(compareStrings)) {
    const abs = path.join(bundleDir, ...rel.split('/'));
    const want = claimed.get(rel);
    let stat;
    try { stat = fs.lstatSync(abs); } catch { stat = null; }
    if (!stat) {
      problems.push(`${rel}: recorded in ${MANIFEST_NAME} but missing from the bundle`);
      continue;
    }
    checked += 1;
    if (want.symlink !== undefined) {
      if (!stat.isSymbolicLink()) {
        problems.push(`${rel}: recorded as a symbolic link to ${want.symlink}, but is a regular file`);
        continue;
      }
      const target = fs.readlinkSync(abs).split('\\').join('/');
      if (target !== want.symlink) {
        problems.push(`${rel}: symbolic link points at ${target}, manifest records ${want.symlink}`);
      }
      continue;
    }
    if (stat.isSymbolicLink()) {
      problems.push(`${rel}: recorded as a regular file, but is a symbolic link`);
      continue;
    }
    const actual = sha256(fs.readFileSync(abs));
    if (actual !== want.sha256) {
      problems.push(`${rel}: SHA-256 mismatch (manifest ${want.sha256}, actual ${actual})`);
    }
  }

  for (const rel of onDisk) {
    if (!claimed.has(rel)) problems.push(`${rel}: present in the bundle but absent from ${MANIFEST_NAME}`);
  }

  return { ok: problems.length === 0, checked, problems };
}

/**
 * `verifyBundle` as an install step: returns 0, or prints the first offending
 * item and returns non-zero. The caller must run this before it writes
 * anything, which is what keeps a refused install byte-identical to no install.
 */
function requireVerifiedBundle(bundleDir, { stderr = console.error, stdout = console.log } = {}) {
  const { ok, checked, problems } = verifyBundle(bundleDir);
  if (ok) {
    stdout(`bundle verified: ${checked} files match ${MANIFEST_NAME}`);
    return 0;
  }
  stderr(`bundle verification failed: ${problems[0]}`);
  if (problems.length > 1) stderr(`  and ${problems.length - 1} more problem(s); nothing has been written`);
  else stderr('  nothing has been written');
  return 1;
}

module.exports = { MANIFEST_NAME, verifyBundle, requireVerifiedBundle, manifestFiles, listFiles };
