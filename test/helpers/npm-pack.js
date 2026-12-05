'use strict';

/**
 * Story 39.4 — the one way the tests learn what `npm pack` would ship.
 *
 * Every assertion about tarball contents goes through here, so the whole story
 * reflects a single measurement mechanism rather than four slightly different
 * ones. Two things it fixes in place:
 *
 *   - `--ignore-scripts` (Dev Note D2). `prepare` runs `build-plugin.js` and
 *     `build-atlas.js`; a probing pack that runs them can report a tree that is
 *     not the tree under assertion. The project already packs this way.
 *   - `--json` on stdout. npm writes its notices to stderr, so stdout is pure
 *     JSON — but only if stderr is left alone, which is why it is captured
 *     separately rather than merged.
 *
 * A dry run of this package takes ~18 s (1800 entries, 30 MB unpacked). Callers
 * pay that per call, so they pack as few times as the acceptance criterion
 * actually needs.
 */

const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

/**
 * Run `npm pack --dry-run` and return what the tarball would contain.
 *
 * @param {{cwd?: string}} [opts]
 * @returns {{entryCount: number, size: number, unpackedSize: number,
 *            files: Array<{path: string, size: number}>, paths: string[]}}
 */
function packDryRun(opts = {}) {
  const cwd = opts.cwd || ROOT;
  // `npm` is a shell shim on Windows; execFileSync needs the cmd wrapper there.
  const isWin = process.platform === 'win32';
  const bin = isWin ? process.env.ComSpec || 'cmd.exe' : 'npm';
  const argv = isWin
    ? ['/d', '/s', '/c', 'npm pack --dry-run --ignore-scripts --json']
    : ['pack', '--dry-run', '--ignore-scripts', '--json'];

  const stdout = execFileSync(bin, argv, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch (err) {
    throw new Error(`npm pack --json did not return JSON: ${String(stdout).slice(0, 400)}`);
  }
  const report = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!report || !Array.isArray(report.files)) {
    throw new Error('npm pack --json returned no file list');
  }

  const files = report.files.map((f) => ({ path: f.path.replace(/\\/g, '/'), size: f.size }));
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  return {
    entryCount: report.entryCount,
    size: report.size,
    unpackedSize: report.unpackedSize,
    files,
    paths: files.map((f) => f.path),
  };
}

module.exports = { packDryRun, ROOT };
