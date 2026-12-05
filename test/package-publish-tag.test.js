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
const { decide, parseArgs } = require('../scripts/publish-npm');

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

console.log(failures === 0 ? '\nAll package-publish-tag checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
