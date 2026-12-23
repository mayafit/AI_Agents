'use strict';
/**
 * The smallest wheelhouse manifest a fake bundle must carry (Story 39.14).
 *
 * Since 39.14 the installer refuses to guess which Python minors a bundle
 * supports: `readPythonSupport` reads `python_versions` out of the wheelhouse
 * manifest and throws when it is absent. That is the point of the change — the
 * supported set has exactly one source, `PYTHON_MINORS` in
 * `scripts/build-wheelhouse.py`, and a bundle that cannot state it must not be
 * installed from.
 *
 * So every fake bundle in the tests needs one. It lives here rather than being
 * inlined three times, because three copies would drift and the drift would
 * show up as a confusing throw in an unrelated suite.
 *
 * Deliberately NOT a copy of the real builder's output: it carries only the
 * fields the installer reads. A fixture that mirrored the whole schema would
 * be a second specification of it.
 */

const fs = require('fs');
const path = require('path');

const MINORS = ['3.11', '3.12', '3.13'];
const REQUIREMENT = '>=3.11,<3.14';

/** The manifest object a fake bundle's runtime should carry. */
function manifest({ versions = MINORS, requirement = REQUIREMENT } = {}) {
  return {
    schema: 2,
    generator: 'test/helpers/wheelhouse-manifest.js',
    python_versions: [...versions],
    python_requirement: requirement,
    platforms: {},
  };
}

/**
 * Write it to `<runtimeDir>/wheelhouse/wheelhouse-manifest.json`.
 *
 * @param {string} runtimeDir a `runtime/<platform>` folder in a fake bundle
 */
function writeManifest(runtimeDir, options = {}) {
  const dir = path.join(runtimeDir, 'wheelhouse');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'wheelhouse-manifest.json');
  fs.writeFileSync(file, `${JSON.stringify(manifest(options), null, 2)}\n`);
  return file;
}

module.exports = { MINORS, REQUIREMENT, manifest, writeManifest };
