#!/usr/bin/env node
/**
 * Story 39.11 AC2 and AC6 — the bundle survives an npm publish.
 *
 * `ma-agents@4.0.0-beta.2` was published on 2026-12-14 and could not be
 * installed at all. npm removes two classes of file when it packs a tarball,
 * and neither behaviour is configurable:
 *
 *   1. SYMBOLIC LINKS are stripped. One inside a tarball can point outside the
 *      package, so npm refuses to carry them. The vendored CPython held 1,049.
 *   2. `.gitignore` is ALWAYS excluded, whatever `files` says, because npm uses
 *      those files for its own packaging rules. The extension tree shipped one.
 *
 * 1,049 + 1 = the 1,050 files `v7 install` reported as "recorded in
 * manifest.json but missing from the bundle" on a customer's machine.
 *
 * WHY NOTHING CAUGHT IT. Every other bundle test builds a bundle and verifies
 * it IN PLACE. Story 39.4 came closest: it packed a real tarball, installed it
 * and ran `--help`, `list`, `install` and `v7 status` — but `v7 status` does
 * not verify the bundle. `v7 install` is the ONLY command that calls
 * `requireVerifiedBundle`, and it was never run from a packed tarball. One
 * command short, and the gap was invisible because everything that was tested
 * passed.
 *
 * So this file tests the npm ROUND TRIP, not the built artefact:
 *
 *   AC2 — a built bundle contains nothing npm would strip (a static property,
 *         cheap, and the one that localises the fault when AC6 fails).
 *   AC6 — `npm pack`, extract, and run `v7 install` FROM THE EXTRACTED
 *         PACKAGE. This is the step 39.4 missed and the only one that would
 *         have caught the defect.
 *
 * AC6 is skipped, loudly, when there is no built bundle or no Python 3.11 —
 * both are real conditions on a developer's machine. CI has both, and the
 * Linux job is where the symlinks were.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const BUNDLE = path.join(repoRoot, 'bundle');
const { NPM_STRIPPED_NAMES } = require('../lib/bundle');
const { readPythonSupport, pythonVersionList, hostPlatform } = require('../lib/bundle-runtime');

let passed = 0;
let failed = 0;
let skipped = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, why) {
  console.log(`  ‑ ${name} — SKIPPED: ${why}`);
  skipped++;
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `npm-round-trip-${tag}-`));
  cleanup.push(d);
  return d;
}

/** Every entry under `root`, classified. Symlinks are NOT followed. */
function walk(root) {
  const out = { files: [], links: [], dirs: [] };
  const go = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) out.links.push(r);
      else if (e.isDirectory()) { out.dirs.push(r); go(abs, r); }
      else out.files.push(r);
    }
  };
  go(root, '');
  return out;
}

const haveBundle = fs.existsSync(path.join(BUNDLE, 'manifest.json'));

// ─── AC2: the built bundle carries nothing npm would strip ───────────────────

if (!haveBundle) {
  skip('AC2 the bundle contains no symbolic links', 'no bundle/manifest.json — run `node bin/cli.js bundle build`');
  skip('AC2 the bundle contains no file npm strips', 'no bundle/manifest.json');
} else {
  const tree = walk(BUNDLE);

  test('AC2 the bundle contains no symbolic links', () => {
    assert.strictEqual(
      tree.links.length, 0,
      `npm strips symbolic links from a published tarball, so a bundle that holds ${tree.links.length} `
      + `cannot be installed from npm. First few: ${tree.links.slice(0, 5).join(', ')}`
    );
  });

  test('AC2 the bundle contains no file npm strips', () => {
    const stripped = tree.files.filter((f) => NPM_STRIPPED_NAMES.includes(f.split('/').pop()));
    assert.deepStrictEqual(
      stripped, [],
      `npm always excludes ${NPM_STRIPPED_NAMES.join(', ')} from a tarball, whatever \`files\` says, `
      + 'so the manifest would record a file the customer cannot receive'
    );
  });

  // The guard against this test going quietly inert. It asserts an ABSENCE,
  // and an absence passes just as well when the walk is broken as when the
  // bundle is clean — so prove the walk can still see what it is looking for.
  test('MUTANT the walk would notice a symlink if one were there', () => {
    const d = tmpDir('mutant');
    fs.writeFileSync(path.join(d, 'real'), 'x');
    try {
      fs.symlinkSync('real', path.join(d, 'link'));
    } catch (err) {
      skipped++;
      console.log(`    (symlink creation unavailable here: ${err.code}; the walk itself is unproven)`);
      return;
    }
    const seen = walk(d);
    assert.deepStrictEqual(seen.links, ['link'], 'the walk must report a symlink as a symlink');
    assert.deepStrictEqual(seen.files, ['real'], 'and must not also count it as a regular file');
  });

  test('MUTANT the stripped-name filter would notice a .gitignore', () => {
    const planted = ['a/b/.gitignore', 'c/.npmrc', 'd/keep.md'];
    const caught = planted.filter((f) => NPM_STRIPPED_NAMES.includes(f.split('/').pop()));
    assert.deepStrictEqual(caught, ['a/b/.gitignore', 'c/.npmrc']);
  });
}

// ─── AC6: the npm round trip, ending in a real `v7 install` ──────────────────

/**
 * An interpreter this bundle's wheelhouse actually supports, or ''.
 *
 * Story 39.14: the accepted set comes from the BUNDLE under test, not from a
 * constant. The previous version compared against `REQUIRED_PYTHON`, and when
 * that export was removed the comparison silently became `=== undefined` -
 * never true, so the test skipped itself for ever while still reporting
 * success. Locally the missing-bundle skip hid it; in CI, where
 * MA_REQUIRE_AC6 turns a skip into a failure, it would have broken the job.
 */
function pythonAvailable(supported) {
  for (const exe of ['python3.13', 'python3.12', 'python3.11', 'python3', 'python']) {
    const r = spawnSync(exe, ['-c', 'import sys; print(".".join(map(str, sys.version_info[:2])))'], {
      encoding: 'utf8', shell: false, windowsHide: true,
    });
    if (!r.error && r.status === 0 && supported.includes((r.stdout || '').trim())) return exe;
  }
  return '';
}

const NAME = 'AC6 npm pack -> extract -> `v7 install` from the extracted package';

// A bundle built without `--runtime` (the test chain builds one, for speed)
// carries no uv for this platform, so `v7 install` cannot get as far as the
// thing this test exists to prove. Skipped rather than failed - but the skip
// is why `.github/workflows/offline-install.yml` runs this same file against a
// FULL bundle: a prerequisite that is never met in CI is a test that silently
// stopped testing, which is this story's own subject.
const hostRuntime = path.join(BUNDLE, 'runtime', hostPlatform() || 'linux-x64');
const haveRuntime = haveBundle && fs.existsSync(hostRuntime);

// Read from the bundle under test. Absent before `bundle build --runtime`, in
// which case the branch below skips for the missing-runtime reason first.
//
// AFTER `hostRuntime`, and the reason is KEPT. The first version of this read
// sat above that `const`, so every call threw a ReferenceError out of the
// temporal dead zone, the bare `catch` turned it into "no readable manifest",
// and CI reported a missing manifest for a wheelhouse it had just built. A
// catch that discards why is how a wiring mistake comes back dressed as a
// data problem - the same failure this file exists to prevent, one level up.
let SUPPORTED = null;
let SUPPORT_ERROR = '';
try {
  SUPPORTED = readPythonSupport(hostRuntime);
} catch (err) {
  SUPPORTED = null;
  SUPPORT_ERROR = err.message;
}

// MA_REQUIRE_AC6=1 turns every skip above into a failure. Set by the CI job
// that builds a full bundle: there, a skip would mean the round trip never ran
// anywhere, and the whole point of this file is that nobody noticed exactly
// that about `v7 install` before a customer did.
const required = process.env.MA_REQUIRE_AC6 === '1';
const skipOrFail = (name, why) => {
  if (!required) return skip(name, why);
  return test(name, () => assert.fail(`MA_REQUIRE_AC6=1 but the round trip could not run: ${why}`));
};

if (!haveBundle) {
  skipOrFail(NAME, 'no bundle/manifest.json');
} else if (!haveRuntime) {
  skipOrFail(NAME, `the bundle carries no runtime for this platform (${hostRuntime}); build with --runtime`);
} else if (!SUPPORTED) {
  skipOrFail(NAME, `${hostRuntime} has no readable wheelhouse manifest `
    + `(${SUPPORT_ERROR}); rebuild with --runtime`);
} else if (!pythonAvailable(SUPPORTED.versions)) {
  skipOrFail(NAME, `no Python ${pythonVersionList(SUPPORTED.versions)} on this machine `
    + '(the installer requires one the wheelhouse was built for)');
} else {
  test(NAME, () => {
    const work = tmpDir('pack');

    // npm runs `prepare` even when told not to on npm 10, so the pack is done
    // with `--ignore-scripts` AND the environment variable; on npm 11 either
    // would do. The point is to pack the COMMITTED bytes, not a rebuild.
    const packed = spawnSync('npm', ['pack', '--ignore-scripts', '--pack-destination', work], {
      cwd: repoRoot,
      encoding: 'utf8',
      shell: process.platform === 'win32',
      env: { ...process.env, npm_config_ignore_scripts: 'true' },
      maxBuffer: 64 * 1024 * 1024,
    });
    assert.ok(!packed.error, `npm pack could not run: ${packed.error && packed.error.message}`);
    assert.strictEqual(packed.status, 0, `npm pack failed: ${(packed.stderr || '').slice(-400)}`);

    const tgz = fs.readdirSync(work).find((f) => f.endsWith('.tgz'));
    assert.ok(tgz, 'npm pack produced no tarball');

    const out = path.join(work, 'x');
    fs.mkdirSync(out, { recursive: true });
    const untar = spawnSync('tar', ['-xzf', path.join(work, tgz), '-C', out], { encoding: 'utf8' });
    assert.strictEqual(untar.status, 0, `could not extract the tarball: ${untar.stderr}`);

    const pkg = path.join(out, 'package');

    // A tarball carries no node_modules; npm installs the dependencies when a
    // customer installs the package, so the test must too, or `bin/cli.js`
    // fails on `require('chalk')` long before it reaches the bundle. Needs
    // network, which is why this test is a CI test.
    const deps = spawnSync('npm', ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: pkg,
      encoding: 'utf8',
      shell: process.platform === 'win32',
      env: { ...process.env, npm_config_ignore_scripts: 'true' },
      maxBuffer: 64 * 1024 * 1024,
    });
    assert.strictEqual(deps.status, 0, `could not install the package's dependencies: ${(deps.stderr || '').slice(-400)}`);

    // The defect, stated as an assertion on the EXTRACTED package rather than
    // on the bundle we built. This is the difference between the two, and the
    // whole reason this file exists.
    const delivered = walk(path.join(pkg, 'bundle'));
    assert.strictEqual(delivered.links.length, 0, 'npm delivered symlinks it should have stripped — the premise changed');

    const manifest = JSON.parse(fs.readFileSync(path.join(pkg, 'bundle', 'manifest.json'), 'utf8'));
    assert.ok(manifest && typeof manifest === 'object', 'the extracted package has no readable manifest');

    // `v7 install` is the only command that verifies the bundle.
    const project = tmpDir('project');
    const install = spawnSync(process.execPath, [
      path.join(pkg, 'bin', 'cli.js'), 'v7', 'install', '--yes',
      '--scope', 'project', '--tools', 'claude-code',
      '--modules', 'core-tools,method', '--no-inject',
    ], {
      cwd: project, encoding: 'utf8', timeout: 15 * 60 * 1000,
      env: { ...process.env, CI: '1' },
    });

    const output = `${install.stdout || ''}\n${install.stderr || ''}`;
    assert.ok(
      !/recorded in manifest\.json but missing from the bundle/.test(output),
      `the published layout loses files npm cannot carry:\n${output.split('\n').slice(0, 6).join('\n')}`
    );
    assert.strictEqual(
      install.status, 0,
      `v7 install from the extracted package failed (exit ${install.status}):\n${output.slice(-1200)}`
    );

    // An exit 0 alone does NOT prove the preflight ran. The first version of
    // this test passed while the preflight was broken - it asked uv through
    // the script runner, which prepends `run --no-cache`, so uv was told to
    // execute an interpreter on a script named `find`. CI caught it; this
    // assertion is what should have. A check that silently stops checking is
    // this project's recurring defect, and here it was in the check itself.
    // A plain substring, not a regex: the set is now rendered as
    // "3.11, 3.12 or 3.13" and building a pattern out of it would escape
    // badly and, worse, could quietly match nothing.
    const wanted = pythonVersionList(SUPPORTED.versions);
    assert.ok(
      output.includes(`python ${wanted}: uv selected `),
      `the install never reported locating Python ${wanted}; the preflight was skipped, not satisfied:\n${output.slice(-1200)}`
    );
  });
}

for (const d of cleanup) {
  try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
}

console.log(`\nStory 39.11 npm round trip: ${passed} passed, ${failed} failed, ${skipped} skipped`);
process.exit(failed ? 1 : 0);
