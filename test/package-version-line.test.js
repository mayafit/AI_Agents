'use strict';

/**
 * Story 39.4 AC4 (FR298, NFR86) — one version line, and the Node floor.
 *
 * NFR86 says the installer's `package.json` and every `ma-bmad-extensions`
 * record carry the same version. `bmadRef.extensions` is the tag of the
 * extension tree 39.1 bundles, so it is the one place the two meet: the
 * installer's `version` and that tag must agree, modulo the `v` tag prefix.
 *
 * The extension `bmod.toml` records themselves live under `bundle/`, which is
 * build output and absent from a clean checkout. Where the bundle IS present
 * the records are cross-checked too — opportunistically, so the fence works in
 * CI without forcing a 30 MB build, and bites on a release machine where the
 * bundle is real.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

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

/** The shape NFR86 is asserted in, so the mutant can reuse it. */
function versionLineProblems(manifest) {
  const problems = [];
  const version = manifest.version;
  const tag = manifest.bmadRef && manifest.bmadRef.extensions;
  if (!version) problems.push('package.json has no version');
  if (!tag) problems.push('bmadRef.extensions is empty');
  if (version && tag) {
    const normalized = tag.startsWith('v') ? tag.slice(1) : tag;
    if (normalized !== version) {
      problems.push(`version ${version} != bmadRef.extensions ${tag}`);
    }
  }
  return problems;
}

console.log('Story 39.4 — the version line and engines.node');

check('AC4 engines.node is >=22.20.0', () => {
  assert.ok(pkg.engines, 'package.json has no `engines`');
  assert.strictEqual(
    pkg.engines.node,
    '>=22.20.0',
    `engines.node is ${pkg.engines.node}; FR298 fixes it at >=22.20.0`
  );
});

check('AC4 version equals bmadRef.extensions (NFR86)', () => {
  assert.deepStrictEqual(versionLineProblems(pkg), []);
});

check('AC4 the version is the 4.x pre-release series (FR281)', () => {
  assert.ok(
    /^4\.0\.0-beta\.\d+$/.test(pkg.version) || /^4\.\d+\.\d+$/.test(pkg.version),
    `version ${pkg.version} is neither a 4.0.0-beta.N nor a 4.x release`
  );
});

check('MUTANT bumping one side of the version line turns it red', () => {
  const bumpedVersion = { ...pkg, version: '4.0.0-beta.2' };
  assert.ok(
    versionLineProblems(bumpedVersion).length > 0,
    'bumping `version` alone was accepted'
  );
  const bumpedTag = { ...pkg, bmadRef: { ...pkg.bmadRef, extensions: 'v4.0.0-beta.2' } };
  assert.ok(
    versionLineProblems(bumpedTag).length > 0,
    'bumping `bmadRef.extensions` alone was accepted'
  );
});

check('AC4 the bundled extension records agree, where a bundle exists', () => {
  const extRoot = path.join(ROOT, 'bundle', 'ma-bmad-extensions');
  if (!fs.existsSync(extRoot)) {
    console.log('        (no bundle on disk — the cross-check is a release-machine assertion)');
    return;
  }
  const expected = pkg.version;
  const seen = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'bmod.toml') {
        const m = fs.readFileSync(p, 'utf8').match(/^\s*version\s*=\s*["']([^"']+)["']/m);
        if (m) seen.push({ file: path.relative(ROOT, p), version: m[1] });
      }
    }
  };
  walk(extRoot);
  const wrong = seen.filter((s) => s.version !== expected);
  assert.deepStrictEqual(
    wrong,
    [],
    `bmod.toml records disagree with ${expected}: ${wrong.map((w) => `${w.file}=${w.version}`).join(', ')}`
  );
  console.log(`        (${seen.length} bmod.toml record(s) checked)`);
});

console.log(failures === 0 ? '\nAll package-version-line checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
