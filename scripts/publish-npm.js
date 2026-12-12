#!/usr/bin/env node
'use strict';

/**
 * Story 39.4 AC6 (FR281) — publishing ma-agents to npm.
 *
 * This script makes a publish POSSIBLE and correct. It does not decide that one
 * should happen: FR281 permits a `4.0.0-beta.N` on dist-tag `beta`, the PO
 * decides per beta, and nothing is published at `beta.1`.
 *
 * The one thing it refuses to do is guess. `npm publish` with no `--tag`
 * silently defaults to `latest`, which for a 4.x pre-release would mean every
 * `npx ma-agents` in the world picking up an unreleased installer. So:
 *
 *   - no `--tag` is an error, not a default;
 *   - a pre-release on `latest` is an error — FR281 reserves `latest` for a
 *     `4.0.0` that passed Story 39.5's gate on an upstream GA tag;
 *   - a plain release on `beta` is an error too, in the other direction.
 *
 * Credentials are the ambient npm auth; this script never reads, prints or
 * writes a token.
 *
 * Usage:
 *   node scripts/publish-npm.js --tag beta            # publish 4.0.0-beta.N on `beta`
 *   node scripts/publish-npm.js --tag beta --dry-run  # show what would be published
 *   node scripts/publish-npm.js --tag latest          # only for a 4.x release (39.5)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { publishBlockers } = require('./release-fence');

const ROOT = path.join(__dirname, '..');

/** True for `4.0.0-beta.1`, false for `4.0.0`. */
function isPreRelease(version) {
  return /-/.test(String(version));
}

/**
 * Decide whether this publish may proceed. Pure, so the test can exercise every
 * branch without running npm.
 *
 * @param {{version: string, tag: string|null}} input
 * @returns {{ok: boolean, reason?: string}}
 */
function decide({ version, tag }) {
  if (!version) return { ok: false, reason: 'package.json has no version' };
  if (!tag) {
    return {
      ok: false,
      reason:
        'refusing to publish without an explicit --tag. `npm publish` defaults to `latest`, '
        + 'and FR281 reserves `latest` for a 4.0.0 that passed the Story 39.5 gate. '
        + 'Pass --tag beta for a pre-release.',
    };
  }
  if (tag === 'latest' && isPreRelease(version)) {
    return {
      ok: false,
      reason:
        `refusing to publish the pre-release ${version} on dist-tag \`latest\` (FR281). `
        + 'A pre-release goes on `beta`; `latest` is for a 4.0.0 released by Story 39.5 '
        + 'on an upstream GA tag.',
    };
  }
  if (tag === 'beta' && !isPreRelease(version)) {
    return {
      ok: false,
      reason:
        `refusing to publish the release ${version} on dist-tag \`beta\`. `
        + 'If this really is a beta, give it a -beta.N suffix first.',
    };
  }
  return { ok: true };
}

function parseArgs(argv) {
  const out = { tag: null, dryRun: false, unknown: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--tag') out.tag = argv[++i] || null;
    else if (a.startsWith('--tag=')) out.tag = a.slice('--tag='.length) || null;
    else if (a === '--dry-run') out.dryRun = true;
    else out.unknown.push(a);
  }
  return out;
}

function main(argv) {
  const args = parseArgs(argv);
  if (args.unknown.length) {
    console.error(`unknown argument(s): ${args.unknown.join(' ')}`);
    return 2;
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  // EVERY reason, not the first one. The FR281 version rule and Story 39.7's
  // release fence are independent, and a caller told only about the version
  // would fix the version, re-run, and meet the other one as a surprise.
  //
  // The fence is checked for `--dry-run` too: a dry run that passes a fence the
  // real run would fail teaches the wrong thing about what will happen.
  const refusals = [];
  const verdict = decide({ version: pkg.version, tag: args.tag });
  if (!verdict.ok) refusals.push(verdict.reason);
  refusals.push(...publishBlockers({ tag: args.tag }));
  if (refusals.length > 0) {
    for (const r of refusals) console.error(`publish refused: ${r}`);
    return 1;
  }

  const cmd = ['publish', '--tag', args.tag];
  if (args.dryRun) cmd.push('--dry-run');
  console.log(`${pkg.name}@${pkg.version} -> dist-tag ${args.tag}`);
  console.log(`running: npm ${cmd.join(' ')}`);

  const isWin = process.platform === 'win32';
  const res = isWin
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npm ${cmd.join(' ')}`], {
      cwd: ROOT,
      stdio: 'inherit',
    })
    : spawnSync('npm', cmd, { cwd: ROOT, stdio: 'inherit' });

  return res.status === null ? 1 : res.status;
}

module.exports = { decide, isPreRelease, parseArgs };

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}
