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

/**
 * One version, moved by one, for the mutant to bump to. Takes the last run of
 * digits in the string (`4.0.0-beta.1` -> `4.0.0-beta.2`, `4.1.0` -> `4.1.1`)
 * so it stays a version of the same shape and is never the one in place.
 */
function bumpOne(version) {
  const m = /^(.*?)(\d+)(\D*)$/.exec(String(version));
  if (!m) throw new Error(`cannot bump ${version}: it ends in no digits`);
  return `${m[1]}${Number(m[2]) + 1}${m[3]}`;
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
  // Derived from the CURRENT version, never written out. A literal here goes
  // stale the moment the real version reaches it: the mutant then "bumps" to
  // the value already in place, both sides still agree, and the check passes
  // while testing nothing. Story 39.9 found exactly that, with the literal
  // `4.0.0-beta.2` and the version line arriving at `4.0.0-beta.2`.
  const bumped = bumpOne(pkg.version);
  assert.notStrictEqual(bumped, pkg.version, `bumpOne did not move ${pkg.version}`);

  const bumpedVersion = { ...pkg, version: bumped };
  assert.ok(
    versionLineProblems(bumpedVersion).length > 0,
    `bumping \`version\` alone to ${bumped} was accepted`
  );
  const bumpedTag = { ...pkg, bmadRef: { ...pkg.bmadRef, extensions: `v${bumped}` } };
  assert.ok(
    versionLineProblems(bumpedTag).length > 0,
    `bumping \`bmadRef.extensions\` alone to v${bumped} was accepted`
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
