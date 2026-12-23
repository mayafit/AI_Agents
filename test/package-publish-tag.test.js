'use strict';

/**
 * Story 39.4 AC6 (FR281) — the dist-tag is mandatory, and never defaults.
 *
 * AC6's PASS is "a dry run showing the refusal when no dist-tag is given". The
 * dry run is in the PR's verification record; this file makes the refusal a
 * standing fence rather than a one-time observation, and runs the real script
 * end to end for the case that matters most — no `--tag` at all, which is the
 * invocation that would otherwise publish a pre-release to `latest`.
 */

const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const { decide, parseArgs, bundleBlockers } = require('../scripts/publish-npm');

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

console.log('Story 39.4 — the publish dist-tag is explicit');

check('AC6 no --tag is refused', () => {
  const v = decide({ version: '4.0.0-beta.1', tag: null });
  assert.strictEqual(v.ok, false);
  assert.match(v.reason, /explicit --tag/);
});

check('AC6 a pre-release on `latest` is refused (FR281)', () => {
  const v = decide({ version: '4.0.0-beta.1', tag: 'latest' });
  assert.strictEqual(v.ok, false);
  assert.match(v.reason, /pre-release/);
});

check('AC6 a pre-release on `beta` is allowed', () => {
  assert.deepStrictEqual(decide({ version: '4.0.0-beta.1', tag: 'beta' }), { ok: true });
});

check('AC6 a release on `beta` is refused', () => {
  const v = decide({ version: '4.0.0', tag: 'beta' });
  assert.strictEqual(v.ok, false);
});

check('AC6 a release on `latest` is allowed (Story 39.5 performs it)', () => {
  assert.deepStrictEqual(decide({ version: '4.0.0', tag: 'latest' }), { ok: true });
});

check('AC6 --tag=beta and --tag beta parse the same', () => {
  assert.strictEqual(parseArgs(['--tag', 'beta']).tag, 'beta');
  assert.strictEqual(parseArgs(['--tag=beta']).tag, 'beta');
  assert.strictEqual(parseArgs(['--dry-run']).tag, null);
  assert.strictEqual(parseArgs(['--tag', 'beta', '--dry-run']).dryRun, true);
});

check('AC6 the script itself exits non-zero with no --tag, and publishes nothing', () => {
  const script = path.join(__dirname, '..', 'scripts', 'publish-npm.js');
  const res = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.strictEqual(res.status, 1, `expected exit 1, got ${res.status}`);
  assert.match(res.stderr, /publish refused/);
  assert.ok(
    !/running: npm publish/.test(res.stdout || ''),
    'the script reached the npm invocation despite refusing'
  );
});

check('MUTANT a script that defaulted the tag would fail this file', () => {
  // The defect being fenced: `tag = tag || "latest"`.
  const defaulted = (input) => decide({ ...input, tag: input.tag || 'latest' });
  const v = defaulted({ version: '4.0.0-beta.1', tag: null });
  assert.strictEqual(v.ok, false, 'defaulting to latest was accepted for a pre-release');
  // And the one case the default would silently allow, which is why the
  // no-tag refusal has to live in `decide` and not only in the version check.
  const release = defaulted({ version: '4.0.0', tag: null });
  assert.strictEqual(
    release.ok,
    true,
    'sanity: a default of `latest` WOULD pass for a plain release — that is exactly why '
      + '`decide` refuses a missing tag before it ever looks at the version'
  );
});

// ─── the bundle guard ────────────────────────────────────────────────────────
//
// `4.0.0-beta.5` was published with no `bundle/` at all - 31 MB and 1,786
// files against beta.4's 126 MB and 3,799 - and deprecated within the hour.
// `bundle/` is gitignored and built by a command npm never runs, so nothing
// between "the release PR is green" and "it is on the registry" asked whether
// it was there. These cases are that question.

function tree(spec) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pubguard-'));
  if (spec !== null) {
    fs.mkdirSync(path.join(d, 'bundle'), { recursive: true });
    fs.writeFileSync(path.join(d, 'bundle', 'manifest.json'), spec, 'utf8');
  }
  return d;
}

check('a 4.x publish with no bundle/ is refused, and the message says how to build one', () => {
  const root = tree(null);
  const out = bundleBlockers({ version: '4.0.0-beta.6', root });
  assert.strictEqual(out.length, 1, `expected exactly one blocker, got ${JSON.stringify(out)}`);
  assert.match(out[0], /no bundle/, out[0]);
  assert.match(out[0], /bundle build --platform/, 'the refusal must name the command that fixes it');
  fs.rmSync(root, { recursive: true, force: true });
});

check('a --skip-runtime bundle is refused too: it would fail at the first activation', () => {
  // The nastier half. This bundle PASSES `bundle verify` and passes an
  // existence check, and carries no uv and no wheelhouse - so the install
  // succeeds and the customer's first skill run is what breaks.
  const root = tree(JSON.stringify({ runtime: { platforms: [], artefacts: [] } }));
  const out = bundleBlockers({ version: '4.0.0', root });
  assert.strictEqual(out.length, 1, JSON.stringify(out));
  assert.match(out[0], /skip-runtime/, out[0]);
  fs.rmSync(root, { recursive: true, force: true });
});

check('a complete 4.x bundle is accepted', () => {
  const root = tree(JSON.stringify({ runtime: { platforms: ['linux-x64', 'win-x64'] } }));
  assert.deepStrictEqual(bundleBlockers({ version: '4.0.0-beta.6', root }), []);
  fs.rmSync(root, { recursive: true, force: true });
});

check('the shape is the REAL manifest shape, not one invented for the fixtures', () => {
  // The fixtures above are written by this file, so they prove only that the
  // guard agrees with itself. `runtime` is an object (`{platforms, artefacts}`)
  // and the first version of this guard read it as an array - which is
  // falsy-empty for the real shape, so it refused every correct bundle and
  // every fixture passed anyway. If a built bundle is present, hold the guard
  // to it.
  const real = path.join(__dirname, '..', 'bundle', 'manifest.json');
  if (!fs.existsSync(real)) {
    console.log('  SKIP  no built bundle/ here (build one with `bundle build --platform`)');
    return;
  }
  const doc = JSON.parse(fs.readFileSync(real, 'utf8'));
  if (!(doc.runtime && (doc.runtime.platforms || []).length)) {
    console.log('  SKIP  the bundle here was built --skip-runtime');
    return;
  }
  assert.deepStrictEqual(
    bundleBlockers({ version: '4.0.0-beta.6', root: path.join(__dirname, '..') }), [],
    'the guard refuses a real, complete bundle - it is reading the manifest wrongly'
  );
});

check('an unparseable manifest blocks rather than being treated as absent', () => {
  const root = tree('{ not json');
  const out = bundleBlockers({ version: '4.0.0', root });
  assert.strictEqual(out.length, 1, JSON.stringify(out));
  assert.match(out[0], /does not parse/, out[0]);
  fs.rmSync(root, { recursive: true, force: true });
});

check('the guard does not apply to the 3.x line, which ships no bundle', () => {
  const root = tree(null);
  assert.deepStrictEqual(bundleBlockers({ version: '3.18.1', root }), [],
    '3.x has no bundle/ in its files allowlist; blocking it would break the maint line');
  fs.rmSync(root, { recursive: true, force: true });
});

check('MUTANT a guard that only ran for --tag latest would not have caught beta.5', () => {
  // beta.5 went out on `--tag beta`. The Story 39.7 fence is latest-only by
  // design, and copying that shape here is the obvious mistake: it would
  // leave every beta publish exactly as unguarded as the one that failed.
  const root = tree(null);
  assert.strictEqual(bundleBlockers({ version: '4.0.0-beta.5', root }).length, 1,
    'a pre-release with no bundle must be refused, not waved through');
  fs.rmSync(root, { recursive: true, force: true });
});

console.log(failures === 0 ? '\nAll package-publish-tag checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
