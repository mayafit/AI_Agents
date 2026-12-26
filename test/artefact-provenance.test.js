'use strict';
/**
 * Story 39.13 — what gets published is what was reviewed.
 *
 * `npm publish` used to run `prepare`, which rebuilds `atlas.cjs` and the
 * plugin bundle. The bytes that reached the registry were therefore whatever
 * the publisher's machine emitted in the seconds after the decision to
 * publish, not what anyone reviewed, approved in a PR or ran CI against. They
 * happened to agree. Nothing made them.
 *
 * Two halves, and neither is safe alone:
 *
 *   - the publish passes `--ignore-scripts`, so the tarball carries the
 *     committed artefacts (AC2);
 *   - the publish first proves the committed artefacts are what the source
 *     builds, and refuses otherwise (AC3, AC7) — because `--ignore-scripts`
 *     on its own just trades "freshly built bytes nobody reviewed" for
 *     "committed bytes somebody forgot to rebuild".
 *
 * The expensive cases — actually running the two builds — are skipped loudly
 * when the build toolchain is absent, which is the normal state of a
 * `--omit=dev` checkout. The cheap structural cases always run.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const publish = require('../scripts/publish-npm.js');

let passed = 0;
let failed = 0;
let skipped = 0;

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, why) { console.log(`  ‣ SKIPPED ${name} — ${why}`); skipped++; }

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/** Is the build toolchain installed? A `--omit=dev` tree has none of it. */
function haveToolchain() {
  try { require.resolve('esbuild'); require.resolve('lunr'); return true; }
  catch { return false; }
}

const ATLAS = path.join(ROOT, 'lib', 'knowledge-atlas', 'dist', 'atlas.cjs');

console.log('\nStory 39.13 — artefact provenance\n');

// ─── AC2: the argv npm actually receives ─────────────────────────────────────

test('AC2 the publish argv carries --ignore-scripts', () => {
  // Asserted on the argv, not on the source text: a `--ignore-scripts` in a
  // comment or in an unreachable string would satisfy a grep and change
  // nothing about what npm does.
  assert.deepStrictEqual(
    publish.publishArgv({ tag: 'beta' }),
    ['publish', '--tag', 'beta', '--ignore-scripts'],
  );
});

test('AC2 --dry-run keeps --ignore-scripts', () => {
  assert.deepStrictEqual(
    publish.publishArgv({ tag: 'beta', dryRun: true }),
    ['publish', '--tag', 'beta', '--ignore-scripts', '--dry-run'],
  );
});

test('AC2 the tag still reaches npm unchanged', () => {
  assert.strictEqual(publish.publishArgv({ tag: 'latest' })[2], 'latest');
});

// ─── AC3 / AC7: the staleness guard ──────────────────────────────────────────

test('AC3 both rebuilt artefacts are checked', () => {
  const what = publish.CHECKED_ARTEFACTS.map((a) => a.what).sort();
  assert.deepStrictEqual(what, [
    'lib/bmad-extension-plugin/',
    'lib/knowledge-atlas/dist/atlas.cjs',
  ], 'these are exactly the two artefacts `prepare` rebuilds');
});

test('AC3 every checked artefact names the command that refreshes it', () => {
  for (const a of publish.CHECKED_ARTEFACTS) {
    assert.ok(/^npm run build:/.test(a.rebuild), `${a.what}: ${a.rebuild}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts', a.script)), a.script);
  }
});

test('AC3 a check that cannot run is a REFUSAL, not a pass', () => {
  // The whole point. "I could not check" and "I checked and it was fine" are
  // the same outcome only if the artefacts happen to be current, which is the
  // question. A `--omit=dev` checkout — how this repo is usually installed —
  // takes this path.
  const problems = publish.artefactBlockers({
    run: () => ({ status: 1, stderr: 'esbuild not found — run `npm install` first' }),
  });
  assert.strictEqual(problems.length, 2, 'both artefacts refuse');
  assert.ok(problems.every((p) => /npm install/.test(p)), 'and each says how to fix it');
});

test('AC3 a missing toolchain and a stale artefact get different advice', () => {
  // Same exit code, different cause. Telling a publisher whose install is
  // fine to `npm install` sends them to look in the wrong place.
  const [stale] = publish.artefactBlockers({
    run: (_e, argv) => (String(argv[0]).includes('build-atlas')
      ? { status: 1, stderr: 'atlas.cjs is not what this source builds' }
      : { status: 0 }),
  });
  assert.ok(/npm run build:atlas/.test(stale) && !/npm install/.test(stale), stale);
});

test('AC3 a stale artefact names itself and the rebuild command', () => {
  const problems = publish.artefactBlockers({
    run: (_exe, argv) => (String(argv[0]).includes('build-atlas')
      ? { status: 1, stderr: 'atlas.cjs is not what this source builds' }
      : { status: 0, stderr: '' }),
  });
  assert.strictEqual(problems.length, 1);
  assert.ok(problems[0].includes('lib/knowledge-atlas/dist/atlas.cjs'), problems[0]);
  assert.ok(problems[0].includes('npm run build:atlas'), problems[0]);
});

test('AC3 a clean tree blocks nothing', () => {
  assert.deepStrictEqual(publish.artefactBlockers({ run: () => ({ status: 0, stderr: '' }) }), []);
});

test('AC3 a check killed by a signal is a refusal too', () => {
  // `spawnSync` reports `status: null` for a signalled child. Treating that as
  // anything but a refusal would make `kill -9` a way past the guard.
  const problems = publish.artefactBlockers({ run: () => ({ status: null, stderr: '' }) });
  assert.strictEqual(problems.length, 2);
});

// ─── AC4: the esbuild pin ────────────────────────────────────────────────────

test('AC4 esbuild is pinned exactly, with no range', () => {
  // A caret is reasonable for a devDependency that only runs in CI. esbuild's
  // output is a committed, shipped artefact, so a publisher whose install
  // resolved a different 0.28.x would produce different bytes with no signal.
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const spec = pkg.devDependencies.esbuild;
  assert.ok(/^\d+\.\d+\.\d+$/.test(spec), `esbuild must be an exact version, got ${spec}`);
});

test('AC4 the lockfile agrees with the pin', () => {
  const lockFile = path.join(ROOT, 'package-lock.json');
  if (!fs.existsSync(lockFile)) { assert.ok(true, 'no lockfile in this tree'); return; }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  const entry = (lock.packages || {})['node_modules/esbuild'];
  if (!entry) { assert.ok(true, 'esbuild not in the lockfile tree'); return; }
  assert.strictEqual(entry.version, pkg.devDependencies.esbuild, 'the resolved version');
  // The ROOT SPEC, which is the one `npm ci` compares. Pinning package.json
  // without refreshing the lock leaves `^0.28.1` here, and every CI job that
  // runs `npm ci` fails with EUSAGE before it reaches a single test.
  const rootSpec = ((lock.packages || {})[''].devDependencies || {}).esbuild;
  assert.strictEqual(rootSpec, pkg.devDependencies.esbuild,
    'package-lock.json and package.json must agree or `npm ci` refuses');
});

// ─── AC1: the line-ending pin ────────────────────────────────────────────────

test('AC1 lib/knowledge-atlas is pinned to LF', () => {
  const r = spawnSync('git', ['check-attr', 'text', 'eol', '--', 'lib/knowledge-atlas/dist/atlas.cjs'],
    { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, 'git check-attr must run');
  assert.ok(/eol: lf/.test(r.stdout), `expected eol: lf, got:\n${r.stdout}`);
});

test('AC1 the committed atlas blob has no CRLF', () => {
  const r = spawnSync('git', ['show', 'HEAD:lib/knowledge-atlas/dist/atlas.cjs'],
    { cwd: ROOT, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) { assert.ok(true, 'not a git checkout'); return; }
  assert.strictEqual(r.stdout.indexOf(Buffer.from('\r\n')), -1, 'the blob must be LF');
});

test('AC1 the working-tree atlas matches the committed blob byte for byte', () => {
  // The assertion the missing pin made false on every Windows checkout: 781,459
  // bytes in the working tree against 766,808 in the blob, a difference of
  // exactly one `\r` per line.
  const r = spawnSync('git', ['show', 'HEAD:lib/knowledge-atlas/dist/atlas.cjs'],
    { cwd: ROOT, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) { assert.ok(true, 'not a git checkout'); return; }
  const worktree = fs.readFileSync(ATLAS);
  assert.strictEqual(sha256(worktree), sha256(r.stdout),
    `worktree ${worktree.length} bytes vs blob ${r.stdout.length}; `
    + 'a difference that is one byte per line is core.autocrlf, not a stale build');
});

// ─── AC5: the job exists AND is committable ──────────────────────────────────

test('AC5 every CI workflow on disk is tracked by git', () => {
  // `.github/` used to be ignored as a DIRECTORY, and git does not descend
  // into one — so the `!.github/workflows/**` negations below it could never
  // fire and a NEW workflow was silently unaddable. The four existing ones
  // only survived because tracked files ignore .gitignore. The cost is a CI
  // job that looks committed, passes review, and never runs once.
  const dir = path.join(ROOT, '.github', 'workflows');
  if (!fs.existsSync(dir)) { assert.ok(true, 'no workflows in this tree'); return; }
  const r = spawnSync('git', ['ls-files', '--', '.github/workflows'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) { assert.ok(true, 'not a git checkout'); return; }
  const tracked = new Set(r.stdout.split('\n').map((l) => path.basename(l.trim())).filter(Boolean));
  const onDisk = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  const untracked = onDisk.filter((f) => !tracked.has(f));
  assert.deepStrictEqual(untracked, [],
    `workflow(s) on disk but not in git — they will never run: ${untracked.join(', ')}`);
});

test('AC5 the provenance workflow builds on both platforms', () => {
  const wf = path.join(ROOT, '.github', 'workflows', 'artefact-provenance.yml');
  assert.ok(fs.existsSync(wf), 'the AC5 workflow exists');
  const text = fs.readFileSync(wf, 'utf8');
  assert.ok(/ubuntu-latest/.test(text) && /windows-latest/.test(text),
    'both legs, or the cross-platform claim is untested');
  assert.ok(/fail-fast:\s*false/.test(text),
    'one leg agreeing and the other not IS the finding; cancelling it discards half');
  assert.ok(/--ignore-scripts/.test(text),
    'npm ci must not run prepare, or the comparison is against what prepare just built');
});

// ─── the check modes, run for real ───────────────────────────────────────────

if (!haveToolchain()) {
  skip('AC3 build-atlas.js --check passes on a clean tree', 'esbuild/lunr are not installed (--omit=dev)');
  skip('AC3 build-atlas.js --check writes nothing', 'esbuild/lunr are not installed (--omit=dev)');
  skip('MUTANT build-atlas.js --check fails on a tampered artefact', 'esbuild/lunr are not installed (--omit=dev)');
  skip('AC7 build-plugin.js --check passes and leaves no staging dir', 'esbuild/lunr are not installed (--omit=dev)');
  skip('AC6 the packed atlas.cjs is the committed one', 'esbuild/lunr are not installed (--omit=dev)');
} else {
  test('AC3 build-atlas.js --check passes on a clean tree', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-atlas.js'), '--check'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(/up to date/.test(r.stderr), r.stderr);
  });

  test('AC3 build-atlas.js --check writes nothing', () => {
    const before = fs.statSync(ATLAS);
    const beforeHash = sha256(fs.readFileSync(ATLAS));
    spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-atlas.js'), '--check'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.strictEqual(sha256(fs.readFileSync(ATLAS)), beforeHash, 'bytes unchanged');
    assert.strictEqual(fs.statSync(ATLAS).mtimeMs, before.mtimeMs, 'and not even rewritten');
    assert.deepStrictEqual(
      fs.readdirSync(path.join(ROOT, 'lib')).filter((e) => /^\.knowledge-atlas|\.tmp$/.test(e)), [],
      'no temp file left behind',
    );
  });

  test('MUTANT build-atlas.js --check fails on a tampered artefact', () => {
    // Without this the check could be vacuous — a comparison that always
    // passes looks exactly like a clean tree.
    const original = fs.readFileSync(ATLAS);
    try {
      fs.writeFileSync(ATLAS, Buffer.concat([original, Buffer.from('\n// tampered\n')]));
      const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-atlas.js'), '--check'],
        { cwd: ROOT, encoding: 'utf8' });
      assert.strictEqual(r.status, 1, 'a tampered artefact must fail the check');
      assert.ok(/is not what this source builds/.test(r.stderr), r.stderr);
      assert.ok(/npm run build:atlas/.test(r.stderr), 'and must say how to fix it');
    } finally {
      fs.writeFileSync(ATLAS, original);
    }
  });

  test('AC7 build-plugin.js --check passes and leaves no staging dir', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-plugin.js'), '--check'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr);
    const strays = fs.readdirSync(path.join(ROOT, 'lib'))
      .filter((e) => e.startsWith('.bmad-extension-plugin.'));
    assert.deepStrictEqual(strays, [], `staging dirs left behind: ${strays.join(', ')}`);
  });

  test('a run sweeps staging dirs orphaned by a killed one', () => {
    // Found by this suite failing on two `.build-*` dirs left by an earlier
    // run in the same chain. They are not inert: an unexpected directory
    // under `lib/` fails `project-layout-artifact-routing`, so each orphan
    // reappears later as someone else's failure.
    const orphan = path.join(ROOT, 'lib', '.bmad-extension-plugin.build-99999-1');
    fs.mkdirSync(orphan, { recursive: true });
    fs.writeFileSync(path.join(orphan, 'half-written.txt'), 'x');
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-plugin.js'), '--check'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(!fs.existsSync(orphan), 'the orphan must be gone');
    assert.ok(/swept 1 stale staging dir/.test(r.stderr), `and said so: ${r.stderr}`);
  });

  test('the sweep never touches the real output directory', () => {
    // The staging prefix is the output dir's own name with a leading dot and
    // a trailing one. The leading dot is the only thing keeping a recursive
    // delete off the committed bundle, so it is worth an assertion.
    const { _internal, STAGING_PREFIX, OUT_DIR } = require('../scripts/build-plugin.js');
    assert.ok(STAGING_PREFIX.startsWith('.'), 'the prefix must be dot-led');
    assert.ok(!path.basename(OUT_DIR).startsWith(STAGING_PREFIX),
      `the sweep prefix must not match the output dir ${path.basename(OUT_DIR)}`);
    const swept = _internal.sweepStaleStaging(path.dirname(OUT_DIR), null);
    assert.ok(fs.existsSync(OUT_DIR), 'the bundle survives a sweep');
    assert.deepStrictEqual(swept, [], 'and nothing was swept from a clean tree');
  });

  test('AC6 the packed atlas.cjs is the committed one', () => {
    // The cross-platform half of AC6 is the CI matrix: this same assertion run
    // on Linux and on Windows pins both to the one committed blob, so the two
    // tarballs agree by construction.
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-39-13-'));
    try {
      const packed = spawnSync('npm', ['pack', '--ignore-scripts', '--pack-destination', work], {
        cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024,
      });
      assert.strictEqual(packed.status, 0, packed.stderr);
      const tgz = fs.readdirSync(work).find((f) => f.endsWith('.tgz'));
      assert.ok(tgz, 'npm pack produced a tarball');
      // Run FROM `work` with a bare filename: GNU tar reads `C:\...` as
      // host:path and tries to open an rsh connection to a machine called C.
      const ex = spawnSync('tar', ['-xzf', tgz,
        'package/lib/knowledge-atlas/dist/atlas.cjs'], { cwd: work, encoding: 'utf8' });
      assert.strictEqual(ex.status, 0, ex.stderr);
      const packedAtlas = fs.readFileSync(path.join(work, 'package', 'lib', 'knowledge-atlas', 'dist', 'atlas.cjs'));
      assert.strictEqual(sha256(packedAtlas), sha256(fs.readFileSync(ATLAS)),
        'the tarball must carry the committed bytes, not a fresh build');
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  });
}

console.log(`\n  ${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}\n`);
process.exit(failed ? 1 : 0);
