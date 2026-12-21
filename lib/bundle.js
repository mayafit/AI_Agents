'use strict';
/**
 * `ma-agents bundle build` — the upstream half of the 4.x offline bundle (Story 36.3).
 *
 * FR280 / FR302: `package.json` `bmadRef` is the one record of what the bundle holds
 *   (`core` commit, `skillsCli` version, `tea` / `cis` tags, `extensions` tag).
 * FR299: the bundle and `manifest.json` are a pure function of that record — entries
 *   sorted, no timestamps, no absolute paths, line endings as committed upstream.
 * FR283: the Skills CLI ships with its runtime dependencies (the tree that
 *   `npm install --omit=dev --ignore-scripts` produces from the packed tarball).
 * Decisions P5-11.2 / .5 / .10.
 *
 * Layout written to `<out>/`:
 *   bmad-method/skills/   BMAD-METHOD `skills/` at exactly `bmadRef.core`
 *   tea/skills/           tea `skills/` at `bmadRef.tea` (omitted when the tag is empty)
 *   cis/skills/           cis `skills/` at `bmadRef.cis` (omitted when the tag is empty)
 *   skills-cli/           the `skills` package at `bmadRef.skillsCli` + node_modules
 *   manifest.json         per item: source, requested ref, resolved ref, file count,
 *                         size, tree hash and the SHA-256 of every file
 *
 * Story 39.1 adds `ma-bmad-extensions`, the Python runtime (uv, interpreter) and the wheelhouse.
 * Fetches are by exact commit or exact tag only; no branch head is ever fetched.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const {
  acquireRuntime, findPython, readPythonSupport, hostPlatform, PLATFORMS,
} = require('./bundle-runtime');
const { verifyBundle } = require('./bundle-verify');

const BUILDER_MODULE = 'lib/bundle.js';
const MANIFEST_NAME = 'manifest.json';
const MANIFEST_SCHEMA = 1;

/** The upstream repositories: constants of the builder, listed in the manifest. */
const UPSTREAM = Object.freeze({
  core: Object.freeze({ item: 'bmad-method', repository: 'https://github.com/bmad-code-org/BMAD-METHOD' }),
  tea: Object.freeze({ item: 'tea', repository: 'https://github.com/bmad-code-org/bmad-method-test-architecture-enterprise' }),
  cis: Object.freeze({ item: 'cis', repository: 'https://github.com/bmad-code-org/bmad-module-creative-intelligence-suite' }),
  extensions: Object.freeze({ item: 'ma-bmad-extensions', repository: 'https://github.com/mayafit/ma-bmad-extensions' }),
});

/**
 * The skill that pulls `tiktoken` in, and what `tiktoken` does on a machine with
 * no network. Recorded in the manifest and in `docs/on-prem-runtime.md` so that
 * 39.5's `--network none` gate reads it as a known item and not a discovery
 * (Story 39.1 AC8).
 */
const TIKTOKEN_LIMITATION = Object.freeze({
  package: 'tiktoken',
  pulledInBy: 'bmad-toolsmith',
  scripts: ['count_tokens.py', 'prepass.py'],
  limitation:
    'tiktoken downloads its encoding file from the network at first use. Offline that download fails '
    + 'unless TIKTOKEN_CACHE_DIR points at a cache seeded while online. The wheelhouse carries the '
    + 'tiktoken wheel, which is a different thing from the encoding data: the wheel installs offline, '
    + 'the encoding does not.',
  remedy: 'Seed a cache online and set TIKTOKEN_CACHE_DIR in the activation environment.',
  closedBy: 'not this story; recorded, not fixed',
});
const SKILLS_CLI_PACKAGE = 'skills';
const SKILLS_CLI_ITEM = 'skills-cli';
const BMAD_REF_KEYS = Object.freeze(['core', 'skillsCli', 'tea', 'cis', 'extensions']);

const OMISSION_REASON = Object.freeze({
  tea: 'bmadRef.tea is empty: no tea tag carries a bmod record',
  cis: 'bmadRef.cis is empty: no cis tag carries a bmod record (Story 36.1 AC12)',
});

const SHA_RE = /^[0-9a-f]{40}$/;
const SEMVER_EXACT_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
/** A release tag: `v` + an exact SemVer version. A branch name never has this shape. */
const TAG_RE = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

// ─── bmadRef (AC1) ───────────────────────────────────────────────────────────

/**
 * Problems with a `bmadRef` record; empty when it is valid.
 * `core` is a full commit, `skillsCli` an exact version, `tea` / `cis` tags or
 * empty (an empty one is an omission the manifest records), `extensions` a tag
 * and never empty: an extension-less bundle is not a smaller bundle, it is a
 * bundle missing the thing this product ships (Story 39.1 AC1).
 */
function validateBmadRef(ref) {
  const problems = [];
  if (!ref || typeof ref !== 'object' || Array.isArray(ref)) return ['bmadRef is missing or not an object'];
  const keys = Object.keys(ref);
  for (const k of BMAD_REF_KEYS) if (!keys.includes(k)) problems.push(`bmadRef.${k} is missing`);
  for (const k of keys) if (!BMAD_REF_KEYS.includes(k)) problems.push(`bmadRef.${k} is not a known key`);
  for (const k of BMAD_REF_KEYS) {
    if (k in ref && typeof ref[k] !== 'string') problems.push(`bmadRef.${k} is not a string`);
  }
  if (problems.length) return problems;
  if (!SHA_RE.test(ref.core)) problems.push(`bmadRef.core ${JSON.stringify(ref.core)} is not a full 40-hex commit`);
  if (!SEMVER_EXACT_RE.test(ref.skillsCli)) problems.push(`bmadRef.skillsCli ${JSON.stringify(ref.skillsCli)} is not an exact SemVer version`);
  for (const k of ['tea', 'cis']) {
    if (ref[k] !== '' && !TAG_RE.test(ref[k])) problems.push(`bmadRef.${k} ${JSON.stringify(ref[k])} is not a release tag (v<semver>) or empty`);
  }
  if (ref.extensions === '') {
    problems.push('bmadRef.extensions is empty: the bundle must carry ma-bmad-extensions at a release tag (Story 39.1 AC1)');
  } else if (!TAG_RE.test(ref.extensions)) {
    problems.push(`bmadRef.extensions ${JSON.stringify(ref.extensions)} is not a release tag (v<semver>)`);
  }
  return problems;
}

function readPackageJson(packageRoot) {
  return JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
}

// ─── file system helpers ─────────────────────────────────────────────────────

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function makeWritable(target) {
  let st;
  try { st = fs.lstatSync(target); } catch { return; }
  try { fs.chmodSync(target, st.mode | 0o200); } catch { /* best effort */ }
  if (st.isDirectory()) for (const e of fs.readdirSync(target)) makeWritable(path.join(target, e));
}

const RETRYABLE_RM = new Set(['EBUSY', 'EPERM', 'ENOTEMPTY', 'EACCES']);

/**
 * Delete a tree; on Windows a fetched `.git` (read-only packs) or a file held by
 * an editor / antivirus fails with EBUSY / EPERM, so retry with backoff.
 */
function removeTree(target, { attempts = 6, delayMs = 250 } = {}) {
  for (let i = 1; ; i++) {
    try {
      fs.rmSync(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      return;
    } catch (err) {
      if (!RETRYABLE_RM.has(err.code) || i >= attempts) {
        if (RETRYABLE_RM.has(err.code)) {
          err.message += ` (could not delete ${target} after ${i} attempts; close editors or antivirus scans holding it and re-run)`;
        }
        throw err;
      }
      makeWritable(target);
      sleepMs(delayMs * 2 ** (i - 1));
    }
  }
}

/** Relative `/`-separated paths of every file under `root`, sorted. Symlinks are refused. */
/**
 * A symbolic link's target, refused unless it is safely inside the tree.
 *
 * A module tree has no business containing links at all, but a real CPython
 * installation does (`bin/2to3`, `bin/python3`, the libpython soname chain),
 * and dereferencing them would both bloat the bundle and quietly change the
 * installation. So they are RECORDED — with the two shapes that are actually
 * dangerous refused outright: an absolute target, which points at whatever
 * happens to be on the machine the bundle is unpacked on, and a relative one
 * that climbs out of the tree.
 */
function linkTarget(abs, rel) {
  const target = fs.readlinkSync(abs).split('\\').join('/');
  if (target.startsWith('/') || /^[A-Za-z]:/.test(target)) {
    throw new Error(`absolute symbolic link in bundle tree: ${rel} -> ${target}`);
  }
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(rel), target));
  if (resolved === '..' || resolved.startsWith('../')) {
    throw new Error(`symbolic link escapes the bundle tree: ${rel} -> ${target}`);
  }
  return target;
}

/**
 * Every entry under `root` as `{ path, type, target? }`, sorted.
 *
 * `symlinks` defaults to `refuse`, which is what every module tree wants; the
 * runtime passes `record`.
 */
function listEntries(root, { symlinks = 'refuse' } = {}) {
  const out = [];
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) {
        if (symlinks === 'refuse') throw new Error(`symbolic link in bundle tree: ${r}`);
        out.push({ path: r, type: 'symlink', target: linkTarget(abs, r) });
        continue;
      }
      if (e.isDirectory()) walk(abs, r);
      else if (e.isFile()) out.push({ path: r, type: 'file' });
      else throw new Error(`unsupported file type in bundle tree: ${r}`);
    }
  };
  walk(root, '');
  return out.sort((a, b) => compareStrings(a.path, b.path));
}

function listFiles(root, opts) {
  return listEntries(root, opts).filter((e) => e.type === 'file').map((e) => e.path);
}

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Hash a tree: SHA-256 of every file, and a tree hash over the sorted lines
 * `<sha256>  <relative path>\n` (paths with `/`, so Windows and Linux agree).
 */
function hashTree(root, opts) {
  const files = listEntries(root, opts).map((e) => {
    // A link has no content to hash; its TARGET is what it is. Hashing the
    // target keeps the entry shape uniform and makes the tree hash move when a
    // link is repointed, which hashing the pointed-at file would not.
    if (e.type === 'symlink') {
      return { path: e.path, symlink: e.target, sha256: sha256(`symlink:${e.target}`), size: 0 };
    }
    const buf = fs.readFileSync(path.join(root, ...e.path.split('/')));
    return { path: e.path, sha256: sha256(buf), size: buf.length };
  });
  return {
    fileCount: files.length,
    size: files.reduce((n, f) => n + f.size, 0),
    treeSha256: sha256(files.map((f) => `${f.sha256}  ${f.path}\n`).join('')),
    files,
  };
}

function copyTree(src, dest, { skip = () => false } = {}) {
  for (const rel of listFiles(src)) {
    if (skip(rel)) continue;
    const to = path.join(dest, ...rel.split('/'));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(src, ...rel.split('/')), to);
  }
}

/** A checkout's own git metadata: fetched, never bundled. */
const isGitMetadata = (rel) => rel === '.git' || rel.startsWith('.git/');

/**
 * Files npm will not put in a published tarball (Story 39.11 AC2).
 *
 * npm ALWAYS excludes these, whatever the `files` allowlist says, because it
 * uses them for its own packaging rules. A bundle that carries one records it
 * in the manifest, npm drops it, and `v7 install` refuses on a customer's
 * machine with "recorded in manifest.json but missing from the bundle" - which
 * is exactly how `4.0.0-beta.2` shipped unusable.
 *
 * Excluded HERE, at build time, rather than tolerated at verification time:
 * the verifier's job is to notice a bundle that is not what it claims to be,
 * and teaching it to expect holes would blind it to real ones.
 */
const NPM_STRIPPED_NAMES = Object.freeze(['.gitignore', '.npmignore', '.npmrc']);
const isNpmStripped = (rel) => NPM_STRIPPED_NAMES.includes(rel.split('/').pop());

/**
 * Set every file and directory time in the tree to a fixed instant
 * (Story 39.1 AC7).
 *
 * File CONTENT is already deterministic — everything is fetched by exact
 * commit, tag or version and hashed by content. Modification times are the one
 * thing that would differ between two builds of the same `bmadRef`, so they are
 * pinned to `SOURCE_DATE_EPOCH` when it is set and to the Unix epoch otherwise,
 * the same approach Story 29.6 uses for the Atlas bundle.
 */
function normalizeTimes(root, epoch) {
  const when = new Date(Number(epoch) * 1000);
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      try { fs.utimesSync(abs, when, when); } catch { /* best effort: a read-only file keeps its time */ }
    }
  };
  walk(root);
  try { fs.utimesSync(root, when, when); } catch { /* best effort */ }
}

/** `SOURCE_DATE_EPOCH` when set to a plain integer, else 0. */
function sourceDateEpoch(env = process.env) {
  const raw = env.SOURCE_DATE_EPOCH;
  return raw && /^\d+$/.test(raw) ? Number(raw) : 0;
}

// ─── git (AC2) ───────────────────────────────────────────────────────────────

/** Run git with line-ending conversion off, so the files are the committed bytes. */
function git(args, cwd) {
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.longpaths=true', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed (exit ${r.status}): ${(r.stderr || r.stdout || '').trim()}`);
  }
  return (r.stdout || '').trim();
}

/**
 * A fresh repository to fetch into.
 *
 * `sparse` limits the checkout to `skills/`, which is all the bundle takes from
 * an UPSTREAM module. It must be off for `ma-bmad-extensions`: our modules,
 * their `bmod.toml` records and the tools the gates run all live outside
 * `skills/`, and a sparse checkout would drop them silently — the checkout
 * succeeds, the copy succeeds, and the bundle is simply missing most of the
 * product (Story 39.1 AC1).
 */
function initSparse(dir, repository, { sparse = true } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  git(['init', '-q'], dir);
  git(['remote', 'add', 'origin', fetchUrl(repository)], dir);
  if (!sparse) return;
  git(['config', 'core.sparseCheckout', 'true'], dir);
  fs.writeFileSync(path.join(dir, '.git', 'info', 'sparse-checkout'), '/skills/\n');
}

function fetchUrl(repository) {
  return /^https:\/\/github\.com\//.test(repository) ? `${repository}.git` : repository;
}

/**
 * Fetch exactly `sha` (never a branch) and assert HEAD is that commit.
 * Returns the resolved commit.
 */
function fetchCommit(repository, sha, dir) {
  if (!SHA_RE.test(sha)) throw new Error(`refusing to fetch ${JSON.stringify(sha)}: not a full commit`);
  initSparse(dir, repository);
  git(['fetch', '-q', '--depth', '1', 'origin', sha], dir);
  git(['checkout', '-q', 'FETCH_HEAD'], dir);
  const head = git(['rev-parse', 'HEAD'], dir);
  if (head !== sha) throw new Error(`HEAD of ${repository} is ${head}, expected bmadRef commit ${sha}`);
  return head;
}

/**
 * Fetch exactly the tag `tag` and assert `git describe --tags --exact-match HEAD`
 * names it. Returns the resolved commit.
 */
function fetchTag(repository, tag, dir, { sparse = true } = {}) {
  if (!TAG_RE.test(tag)) throw new Error(`refusing to fetch ${JSON.stringify(tag)}: not a release tag`);
  initSparse(dir, repository, { sparse });
  git(['fetch', '-q', '--depth', '1', 'origin', `refs/tags/${tag}:refs/tags/${tag}`], dir);
  git(['checkout', '-q', `refs/tags/${tag}`], dir);
  const described = git(['describe', '--tags', '--exact-match', 'HEAD'], dir);
  if (described !== tag) throw new Error(`HEAD of ${repository} describes as ${described}, expected tag ${tag}`);
  return git(['rev-parse', 'HEAD'], dir);
}

// ─── Skills CLI (AC2) ────────────────────────────────────────────────────────

/**
 * Run npm. Every token is a constant or a validated version, and paths travel as
 * `cwd`, so the command line is safe to hand to the shell (needed for npm.cmd on
 * Windows).
 */
function npm(args, cwd) {
  for (const a of args) {
    if (!/^[A-Za-z0-9@._=\/-]+$/.test(a)) throw new Error(`unsafe npm argument ${JSON.stringify(a)}`);
  }
  const r = spawnSync(`npm ${args.join(' ')}`, {
    cwd, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' },
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`npm ${args.join(' ')} failed (exit ${r.status}): ${(r.stderr || '').trim()}`);
  return r.stdout || '';
}

/** Extract a `.tgz` written by `npm pack`, dropping its leading `package/` segment. */
function extractNpmTarball(tgzPath, dest) {
  const data = zlib.gunzipSync(fs.readFileSync(tgzPath));
  const root = path.resolve(dest);
  let off = 0;
  let paxPath = null;
  const field = (o, n) => data.toString('utf8', o, o + n).replace(/\0.*$/s, '');
  while (off + 512 <= data.length) {
    const header = data.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const size = parseInt(field(off + 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const prefix = field(off + 345, 155);
    let name = paxPath || (prefix ? `${prefix}/${field(off, 100)}` : field(off, 100));
    paxPath = null;
    const body = data.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') {
      const m = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8'));
      if (m) paxPath = m[1];
      continue;
    }
    if (type === 'g') continue;
    const parts = name.split('/').filter(Boolean);
    parts.shift(); // `package/`
    if (parts.length === 0) continue;
    if (parts.some((p) => p === '..' || p.includes('\\') || p.includes(':'))) throw new Error(`unsafe path in tarball: ${name}`);
    const target = path.join(root, ...parts);
    if (type === '5') fs.mkdirSync(target, { recursive: true });
    else if (type === '0' || type === '\0' || type === '7') {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, body);
    } else {
      throw new Error(`unsupported tar entry type ${JSON.stringify(type)} for ${name}`);
    }
  }
}

/** The package's bin entry (the one named after the package), relative, `/`-separated. */
function skillsCliBinEntry(pkg) {
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin && pkg.bin[pkg.name];
  if (!bin) throw new Error(`package ${pkg.name} has no bin entry named ${pkg.name}`);
  return bin.replace(/^\.\//, '');
}

/** `node <dir>/<bin> --version` must exit 0 and print exactly `version`. */
function verifySkillsCli(dir, version) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const bin = skillsCliBinEntry(pkg);
  const r = spawnSync(process.execPath, [path.join(dir, ...bin.split('/')), '--version'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, DISABLE_TELEMETRY: '1', DO_NOT_TRACK: '1' },
  });
  const out = (r.stdout || '').trim();
  if (r.status !== 0 || out !== version) {
    throw new Error(`node ${SKILLS_CLI_ITEM}/${bin} --version: exit ${r.status}, printed ${JSON.stringify(out)}, `
      + `expected ${JSON.stringify(version)}${r.stderr ? `; stderr: ${r.stderr.trim().split('\n').slice(0, 3).join(' | ')}` : ''}`);
  }
  return bin;
}

/** Installed packages of a Skills CLI tree as sorted `name@version`. */
function installedPackages(dir) {
  const out = [];
  const visit = (nm) => {
    if (!fs.existsSync(nm)) return;
    for (const e of fs.readdirSync(nm, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('.')) continue;
      if (e.name.startsWith('@')) {
        for (const s of fs.readdirSync(path.join(nm, e.name), { withFileTypes: true })) {
          if (s.isDirectory()) record(path.join(nm, e.name, s.name));
        }
      } else record(path.join(nm, e.name));
    }
  };
  const record = (pkgDir) => {
    const pj = path.join(pkgDir, 'package.json');
    if (fs.existsSync(pj)) {
      const p = JSON.parse(fs.readFileSync(pj, 'utf8'));
      out.push(`${p.name}@${p.version}`);
    }
    visit(path.join(pkgDir, 'node_modules'));
  };
  visit(path.join(dir, 'node_modules'));
  return [...new Set(out)].sort(compareStrings);
}

/**
 * `npm pack skills@<version>`, extract into `dest`, then complete it with its
 * runtime dependencies: the `node_modules` that
 * `npm install --omit=dev --ignore-scripts` produces for the package's
 * `dependencies`. The install runs in a sibling folder whose package.json holds
 * only those `dependencies` — the same production tree, but npm never resolves
 * the package's devDependencies (npm 10 crashes on their peer set even with
 * `--omit=dev`), and the package's own files stay exactly as packed.
 * `--no-bin-links` keeps platform-specific `.bin` shims out of the tree, and the
 * hidden lockfile (which names the maintainer's registry) is dropped, so Windows
 * and Linux builds hash the same.
 */
function packSkillsCli(version, workDir, dest) {
  if (!SEMVER_EXACT_RE.test(version)) throw new Error(`bmadRef.skillsCli ${JSON.stringify(version)} is not an exact version`);
  fs.mkdirSync(workDir, { recursive: true });
  const packed = JSON.parse(npm(['pack', `${SKILLS_CLI_PACKAGE}@${version}`, '--json', '--pack-destination', '.'], workDir));
  const { filename, integrity } = packed[0];
  fs.mkdirSync(dest, { recursive: true });
  extractNpmTarball(path.join(workDir, filename), dest);
  const pkg = JSON.parse(fs.readFileSync(path.join(dest, 'package.json'), 'utf8'));
  const depsDir = path.join(workDir, 'deps');
  fs.mkdirSync(depsDir, { recursive: true });
  fs.writeFileSync(path.join(depsDir, 'package.json'),
    `${JSON.stringify({ name: `${pkg.name}-runtime-dependencies`, private: true, dependencies: pkg.dependencies || {} }, null, 2)}\n`);
  npm(['install', '--omit=dev', '--ignore-scripts', '--no-bin-links', '--no-audit', '--no-fund'], depsDir);
  const nm = path.join(depsDir, 'node_modules');
  let resolved = [];
  if (fs.existsSync(nm)) {
    resolved = lockfilePackages(path.join(nm, '.package-lock.json'));
    fs.rmSync(path.join(nm, '.package-lock.json'), { force: true });
    copyTree(nm, path.join(dest, 'node_modules'));
  }
  return { integrity, declared: pkg.dependencies || {}, resolved };
}

/**
 * The `name@version` set npm resolved, read from the hidden lockfile.
 *
 * This is npm's own record of what the declared ranges resolve to, read before
 * the lockfile is dropped from the tree. It is the independent half of the
 * drift check: `installedPackages` walks what the bundle actually carries, this
 * walks what the declared ranges say it should carry, and the two are compared.
 */
function lockfilePackages(lockPath) {
  if (!fs.existsSync(lockPath)) return [];
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const out = [];
  for (const [key, entry] of Object.entries(lock.packages || {})) {
    if (!key.startsWith('node_modules/')) continue;
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (!entry || !entry.version) continue;
    out.push(`${name}@${entry.version}`);
  }
  return [...new Set(out)].sort(compareStrings);
}

/**
 * Fail when the bundled Skills CLI tree is not what its declared dependency
 * ranges resolve to (Story 39.1 AC4, FR283).
 *
 * A bundle whose tree quietly lost a transitive dependency installs fine and
 * then fails at the customer's first `skills add`, on a machine with no network
 * to repair it from. The message names the packages, because "the tree drifted"
 * is not something a release owner can act on.
 */
function checkSkillsCliDrift(cliDir, resolved) {
  const present = new Set(installedPackages(cliDir));
  const expected = new Set(resolved);
  const missing = [...expected].filter((p) => !present.has(p)).sort(compareStrings);
  const extra = [...present].filter((p) => !expected.has(p)).sort(compareStrings);
  if (!missing.length && !extra.length) return { packages: [...expected].sort(compareStrings) };
  const parts = [];
  if (missing.length) parts.push(`missing from the bundled tree: ${missing.join(', ')}`);
  if (extra.length) parts.push(`in the bundled tree but not in the resolved set: ${extra.join(', ')}`);
  throw new Error(
    `${SKILLS_CLI_ITEM} dependency drift — the bundled tree does not match what `
    + `${SKILLS_CLI_PACKAGE}'s declared ranges resolve to:\n  ${parts.join('\n  ')}`
  );
}

// ─── snapshot facts read from the tree (AC3) ─────────────────────────────────

/** Folders named `name` under `root` that contain `marker`, as relative `/` paths. */
function findFolders(root, name, marker) {
  return listFiles(root)
    .filter((rel) => rel.endsWith(`/${name}/${marker}`) || rel === `${name}/${marker}`)
    .map((rel) => rel.slice(0, -(`/${marker}`.length)))
    .sort(compareStrings);
}

function githubSource(repository) {
  const m = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/.exec(repository);
  if (!m) throw new Error(`not a GitHub repository URL: ${repository}`);
  return `github:${m[1]}`;
}

/**
 * The `bmad` required_skills source: the folder of the snapshot that holds
 * `bmad/SKILL.md`, as `github:<owner>/<repo>/<folder>` (read, never a literal).
 */
function bmadRequiredSkillsSource(coreDir, repository) {
  const found = findFolders(coreDir, 'bmad', 'SKILL.md');
  if (found.length !== 1) throw new Error(`expected exactly one bmad/SKILL.md in the snapshot, found ${found.length}: ${found.join(', ')}`);
  const folder = path.posix.dirname(found[0]);
  if (folder === '.') throw new Error('bmad/ sits at the snapshot root; expected it under skills/');
  return { source: `${githubSource(repository)}/${folder}`, skillPath: `${found[0]}/SKILL.md` };
}

/** `[bmod] version` of `bmod-method/bmod.toml` in the snapshot. */
function bmodMethodVersion(coreDir) {
  const found = findFolders(coreDir, 'bmod-method', 'bmod.toml');
  if (found.length !== 1) throw new Error(`expected exactly one bmod-method/bmod.toml in the snapshot, found ${found.length}`);
  const text = fs.readFileSync(path.join(coreDir, ...found[0].split('/'), 'bmod.toml'), 'utf8');
  const table = /^\[bmod\][ \t]*\r?\n([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(text);
  const v = table && /^version\s*=\s*"([^"]*)"/m.exec(table[1]);
  if (!v) throw new Error(`${found[0]}/bmod.toml has no [bmod] version`);
  return { path: `${found[0]}/bmod.toml`, version: v[1] };
}

// ─── manifest (AC3, AC4) ─────────────────────────────────────────────────────

/**
 * Write `<out>/manifest.json` from the tree on disk and the resolved refs.
 * Deterministic: everything is sorted and nothing depends on time or the
 * output location. Returns { text, sha256 }.
 */
function writeManifest(out, { bmadRef, repositories, resolved, runtime = [], wheelhouse = null, skillsCliPackages = [] }) {
  const items = [];
  const modules = [];
  const omitted = [];
  for (const key of ['core', 'tea', 'cis', 'extensions']) {
    const { item } = UPSTREAM[key];
    const repository = repositories[key];
    const requestedRef = bmadRef[key];
    if ((key === 'tea' || key === 'cis') && requestedRef === '') {
      omitted.push({ name: item, repository, requestedRef, reason: OMISSION_REASON[key] });
      continue;
    }
    const tree = hashTree(path.join(out, item));
    items.push({ name: item, path: item, repository, requestedRef, resolvedCommit: resolved[key], ...tree });
    modules.push(item);
  }
  const cliDir = path.join(out, SKILLS_CLI_ITEM);
  const cliPkg = JSON.parse(fs.readFileSync(path.join(cliDir, 'package.json'), 'utf8'));
  const cliTree = hashTree(cliDir);
  const dependencies = installedPackages(cliDir);
  items.push({
    name: SKILLS_CLI_ITEM,
    path: SKILLS_CLI_ITEM,
    repository: `npm:${SKILLS_CLI_PACKAGE}`,
    requestedRef: bmadRef.skillsCli,
    resolvedIntegrity: resolved.skillsCli,
    ...cliTree,
  });
  for (const platform of [...new Set(runtime.map((r) => r.platform))].sort(compareStrings)) {
    const rel = `runtime/${platform}`;
    const dir = path.join(out, 'runtime', platform);
    if (!fs.existsSync(dir)) continue;
    // `record`: a CPython installation legitimately contains symbolic links.
    items.push({ name: rel, path: rel, repository: 'runtime', requestedRef: platform, ...hashTree(dir, { symlinks: 'record' }) });
  }
  const coreDir = path.join(out, UPSTREAM.core.item);
  const bmad = bmadRequiredSkillsSource(coreDir, repositories.core);
  const manifest = {
    schema: MANIFEST_SCHEMA,
    builder: BUILDER_MODULE,
    bmadRef: Object.fromEntries(BMAD_REF_KEYS.map((k) => [k, bmadRef[k]])),
    repositories: {
      core: repositories.core, tea: repositories.tea, cis: repositories.cis, extensions: repositories.extensions,
    },
    modules,
    omitted,
    runtime: {
      platforms: [...new Set(runtime.map((r) => r.platform))].sort(compareStrings),
      artefacts: runtime,
      wheelhouse,
      limitations: [TIKTOKEN_LIMITATION],
    },
    bmodMethod: bmodMethodVersion(coreDir),
    bmadRequiredSkillsSource: bmad.source,
    bmadSkill: `${UPSTREAM.core.item}/${bmad.skillPath}`,
    skillsCli: {
      package: cliPkg.name,
      version: cliPkg.version,
      bin: skillsCliBinEntry(cliPkg),
      enginesNode: (cliPkg.engines && cliPkg.engines.node) || '',
      treeSha256: cliTree.treeSha256,
      dependencyCount: dependencies.length,
      dependencies,
      resolvedFromDeclaredRanges: skillsCliPackages,
    },
    size: items.reduce((n, i) => n + i.size, 0),
    items,
  };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.writeFileSync(path.join(out, MANIFEST_NAME), text);
  return { text, sha256: sha256(text), manifest };
}

// ─── wheelhouse (AC3) ────────────────────────────────────────────────────────

/**
 * Build the per-platform wheelhouse and place it inside each platform runtime
 * (Story 39.1 AC3, FR282).
 *
 * The derivation itself is `scripts/build-wheelhouse.py` from Story 36.2: it
 * reads the PEP 723 header of every script in the snapshot and in the extension
 * tree, resolves the union per platform and downloads the wheels. This function
 * does not re-implement that; it runs it over the trees this build just fetched,
 * so the wheelhouse follows the headers of the exact commits being bundled
 * rather than a list someone maintains by hand.
 *
 * uv is started through `lib/runtime/uv.js`, the single uv execution site
 * FR304 requires; `test/uv-transition-resilience.test.js` fails any other one.
 */
function buildWheelhouse({ out, coreDir, extensionsDir, platforms = PLATFORMS, snapshotCommit, packageRoot, work, uv, log = () => {} }) {
  const { runUv } = require('./runtime/uv');
  const script = path.join(packageRoot, 'scripts', 'build-wheelhouse.py');
  if (!fs.existsSync(script)) throw new Error(`wheelhouse builder not found: ${script}`);
  const staging = path.join(work, 'wheelhouse');
  fs.mkdirSync(staging, { recursive: true });
  const argv = [script, '--snapshot', coreDir, '--extra-skills', extensionsDir, '--out', staging];
  for (const p of [...platforms].sort(compareStrings)) argv.push('--platform', p);
  if (snapshotCommit) argv.push('--snapshot-commit', snapshotCommit);
  log(`wheelhouse: ${platforms.join(', ')} from the PEP 723 headers of the snapshot and the extension tree`
    + (uv ? ' (using the bundled uv)' : ''));
  // `UV` is what build-wheelhouse.py itself reads to pick the uv it resolves with.
  const r = runUv(argv, { stdio: ['ignore', 'pipe', 'pipe'], ...(uv ? { uv, env: { UV: uv } } : {}) });
  if (r.error) {
    throw new Error(`wheelhouse build could not start uv${uv ? ` (${uv})` : ' (none bundled for this host, and none on PATH)'}: ${r.error.message}`);
  }
  if (r.status !== 0) {
    const tail = `${r.stdout || ''}\n${r.stderr || ''}`.trim().split('\n').slice(-8).join('\n  ');
    throw new Error(`wheelhouse build failed (exit ${r.status}):\n  ${tail}`);
  }
  const produced = path.join(staging, 'wheelhouse');
  const manifestFile = path.join(produced, 'wheelhouse-manifest.json');
  if (!fs.existsSync(manifestFile)) throw new Error(`wheelhouse build wrote no ${path.basename(manifestFile)} in ${produced}`);
  // Each platform runtime is copied to a customer machine on its own, so each
  // carries the whole wheelhouse it needs: its wheels and the manifest naming them.
  for (const p of [...platforms].sort(compareStrings)) {
    const from = path.join(produced, p);
    if (!fs.existsSync(from)) throw new Error(`wheelhouse build produced nothing for ${p}`);
    const to = path.join(out, 'runtime', p, 'wheelhouse');
    copyTree(from, path.join(to, p));
    fs.mkdirSync(to, { recursive: true });
    fs.copyFileSync(manifestFile, path.join(to, 'wheelhouse-manifest.json'));
  }
  const doc = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  return {
    manifest: 'wheelhouse-manifest.json',
    sha256: sha256(fs.readFileSync(manifestFile)),
    platforms: [...platforms].sort(compareStrings),
    scriptCount: Array.isArray(doc.scripts) ? doc.scripts.length : null,
    dependencies: doc.dependencies || doc.union || null,
  };
}

// ─── build (AC2) ─────────────────────────────────────────────────────────────

function prepareOut(out) {
  if (fs.existsSync(out)) {
    const entries = fs.readdirSync(out);
    if (entries.length && !entries.includes(MANIFEST_NAME)) {
      throw new Error(`refusing to replace ${out}: it is not empty and holds no ${MANIFEST_NAME} from an earlier build`);
    }
    removeTree(out);
  }
  fs.mkdirSync(out, { recursive: true });
}

/**
 * Build the bundle into `out` from `bmadRef`. `repositories` overrides the
 * upstream URLs (tests point it at local repositories).
 */
function buildBundle({
  out, bmadRef, repositories = {}, log = () => {},
  platforms = PLATFORMS,
  packageRoot = path.resolve(__dirname, '..'),
  runtime: runtimeHooks = {},
  skipRuntime = false,
} = {}) {
  const problems = validateBmadRef(bmadRef);
  if (problems.length) throw new Error(`invalid bmadRef:\n  ${problems.join('\n  ')}`);
  const repos = {
    core: repositories.core || UPSTREAM.core.repository,
    tea: repositories.tea || UPSTREAM.tea.repository,
    cis: repositories.cis || UPSTREAM.cis.repository,
    extensions: repositories.extensions || UPSTREAM.extensions.repository,
  };
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-bundle-'));
  const resolved = {};
  try {
    prepareOut(out);
    log(`core: ${repos.core} @ ${bmadRef.core}`);
    resolved.core = fetchCommit(repos.core, bmadRef.core, path.join(work, 'core'));
    copyTree(path.join(work, 'core', 'skills'), path.join(out, UPSTREAM.core.item, 'skills'));
    for (const key of ['tea', 'cis']) {
      if (bmadRef[key] === '') { log(`${key}: omitted (${OMISSION_REASON[key]})`); continue; }
      log(`${key}: ${repos[key]} @ ${bmadRef[key]}`);
      resolved[key] = fetchTag(repos[key], bmadRef[key], path.join(work, key));
      copyTree(path.join(work, key, 'skills'), path.join(out, UPSTREAM[key].item, 'skills'));
    }

    // AC1: the extension tree is copied WHOLE and unchanged — not `skills/` the
    // way an upstream module is. The modules, their bmod.toml files and the
    // tools the gates run all live outside `skills/`, and a bundle that carried
    // only `skills/` would install and then fail its own gates.
    log(`extensions: ${repos.extensions} @ ${bmadRef.extensions}`);
    const extWork = path.join(work, 'extensions');
    resolved.extensions = fetchTag(repos.extensions, bmadRef.extensions, extWork, { sparse: false });
    const extDir = path.join(out, UPSTREAM.extensions.item);
    // `.gitignore` goes too (Story 39.11 AC2): npm would strip it from the
    // tarball and the manifest would then record a file the customer cannot
    // have. This is the one documented departure from Story 39.1's rule that
    // the bundled tree is byte-identical to `git archive <tag>`; the exclusion
    // is enumerated, tested, and narrower than shipping something unusable.
    copyTree(extWork, extDir, { skip: (rel) => isGitMetadata(rel) || isNpmStripped(rel) });

    log(`skills-cli: npm ${SKILLS_CLI_PACKAGE}@${bmadRef.skillsCli}`);
    const cliDir = path.join(out, SKILLS_CLI_ITEM);
    const packed = packSkillsCli(bmadRef.skillsCli, path.join(work, 'pack'), cliDir);
    resolved.skillsCli = packed.integrity;
    verifySkillsCli(cliDir, bmadRef.skillsCli);
    const drift = checkSkillsCliDrift(cliDir, packed.resolved);

    let runtimeRecords = [];
    let wheelhouse = null;
    if (skipRuntime) {
      log('runtime: skipped (skipRuntime)');
    } else {
      runtimeRecords = acquireRuntime({ out, platforms, log, ...runtimeHooks });
      wheelhouse = buildWheelhouse({
        out, coreDir: path.join(work, 'core'), extensionsDir: extDir,
        platforms, snapshotCommit: resolved.core, packageRoot, work, log,
        // The uv this build just downloaded and verified, so the wheelhouse is
        // resolved by the uv the bundle carries and the build host needs none.
        uv: require('./bundle-runtime').bundledUv(out),
      });
      // Story 39.11: the bundle carries uv and the wheelhouse, NOT an
      // interpreter. What is reported here is the BUILD HOST's Python - the
      // one the wheelhouse was just resolved against - and it is a report,
      // not a gate: the wheelhouse step fails loudly on its own if uv cannot
      // find a usable interpreter, and this build runs online.
      //
      // It runs AFTER the wheelhouse (Story 39.14) because the question it
      // asks is "is this host within the support range", and the range is
      // stated by the wheelhouse manifest, which does not exist until the
      // line above has written it. Asking before meant asking `uv python
      // find` with no specifier at all, which ignores UV_PYTHON and returns
      // the newest interpreter in sight - a report about a different
      // interpreter than the one that resolved the wheels.
      //
      // runUvQuery, NOT runUv: `uv python find` is a query, and runUv's fixed
      // `run --no-cache` head turns it into "execute an interpreter on a
      // script named find". Same bug as the install preflight had.
      // The manifest is the same file in every platform's runtime, so any
      // built platform answers the question; the host's is preferred only so
      // a cross-platform build (`--platform linux-x64` on Windows) still has
      // one to read.
      const reportFrom = [hostPlatform(), ...platforms]
        .find((p) => fs.existsSync(path.join(out, 'runtime', p, 'wheelhouse', 'wheelhouse-manifest.json')));
      const support = readPythonSupport(path.join(out, 'runtime', reportFrom));
      const host = findPython({
        run: require('./runtime/uv').runUvQuery,
        uv: require('./bundle-runtime').bundledUv(out),
        required: support.requirement,
      });
      log(host.found
        ? `python: build host has ${host.selected}, within ${support.requirement} (NOT bundled - the customer provides it)`
        : `python: build host interpreter not identified (${host.reason})`);
    }

    // AC7: pinned before the manifest is written, so the manifest records a
    // tree whose times are already final.
    normalizeTimes(out, sourceDateEpoch());

    const written = writeManifest(out, {
      bmadRef, repositories: repos, resolved,
      runtime: runtimeRecords, wheelhouse, skillsCliPackages: drift.packages,
    });

    // AC5: the manifest is a bijection with the tree, checked by the same
    // function `install` uses (AC6) — so a bundle this build calls complete is
    // exactly a bundle that install will accept.
    const check = verifyBundle(out, { manifest: written.manifest });
    if (!check.ok) {
      throw new Error(`the manifest is not a bijection with the bundle tree:\n  ${check.problems.slice(0, 10).join('\n  ')}`
        + (check.problems.length > 10 ? `\n  ...and ${check.problems.length - 10} more` : ''));
    }
    log(`manifest: ${check.checked} files recorded and verified`);
    return written;
  } finally {
    removeTree(work);
  }
}

/** `ma-agents bundle build [--out <dir>]`. */
function runBundleBuild(args, { packageRoot = path.resolve(__dirname, '..'), stdout = console.log, stderr = console.error } = {}) {
  const USAGE = 'Usage: ma-agents bundle build [--out <dir>] [--platform <linux-x64|win-x64>]... [--skip-runtime]';
  let out = path.join(packageRoot, 'bundle');
  let platforms = null;
  let skipRuntime = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) out = path.resolve(args[++i]);
    else if (args[i].startsWith('--out=')) out = path.resolve(args[i].slice('--out='.length));
    else if (args[i] === '--platform' && args[i + 1]) (platforms ||= []).push(args[++i]);
    else if (args[i].startsWith('--platform=')) (platforms ||= []).push(args[i].slice('--platform='.length));
    else if (args[i] === '--skip-runtime') skipRuntime = true;
    else { stderr(`Unknown argument: ${args[i]}\n  ${USAGE}`); return 2; }
  }
  const bmadRef = readPackageJson(packageRoot).bmadRef;
  try {
    const { sha256: digest, manifest } = buildBundle({
      out, bmadRef, packageRoot, skipRuntime,
      ...(platforms ? { platforms } : {}),
      log: (m) => stdout(`  ${m}`),
    });
    stdout(`bundle: ${out}`);
    stdout(`manifest.json sha256 ${digest}`);
    stdout(`modules: ${manifest.modules.join(', ')}${manifest.omitted.length ? `; omitted: ${manifest.omitted.map((o) => o.name).join(', ')}` : ''}`);
    stdout(`skills-cli ${manifest.skillsCli.version} (${manifest.skillsCli.dependencyCount} dependencies), engines.node ${manifest.skillsCli.enginesNode}`);
    if (manifest.runtime.platforms.length) {
      stdout(`runtime: ${manifest.runtime.platforms.join(', ')} (${manifest.runtime.artefacts.length} verified artefacts)`);
    } else {
      stdout('runtime: not built (--skip-runtime)');
    }
    return 0;
  } catch (err) {
    stderr(`bundle build failed: ${err.message}`);
    return 1;
  }
}

module.exports = {
  BUILDER_MODULE, MANIFEST_NAME, UPSTREAM, BMAD_REF_KEYS, SKILLS_CLI_ITEM,
  SHA_RE, SEMVER_EXACT_RE, TAG_RE,
  validateBmadRef, readPackageJson,
  removeTree, listFiles, listEntries, linkTarget, hashTree, copyTree, isGitMetadata,
  isNpmStripped, NPM_STRIPPED_NAMES,
  normalizeTimes, sourceDateEpoch,
  fetchCommit, fetchTag,
  extractNpmTarball, verifySkillsCli, skillsCliBinEntry, installedPackages,
  lockfilePackages, checkSkillsCliDrift, buildWheelhouse,
  bmadRequiredSkillsSource, bmodMethodVersion,
  TIKTOKEN_LIMITATION, PLATFORMS,
  writeManifest, buildBundle, runBundleBuild,
};
