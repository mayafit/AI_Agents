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

/**
 * The reasons this tree is not fit to publish as a 4.x package.
 *
 * A 4.x package IS its bundle. `package.json`'s `files` allowlist names
 * `bundle/`, and `v7 install` verifies that bundle before it writes anything,
 * so a 4.x tarball without one installs nothing at all - it is not a smaller
 * package, it is a broken one.
 *
 * `bundle/` is gitignored and built by `node bin/cli.js bundle build
 * --platform <p>`, which is a SEPARATE command from anything npm runs: `npm
 * publish` does not build it, `prepare` does not build it, and nothing before
 * this check ever asked whether it was there. `4.0.0-beta.5` went to the
 * registry that way - 31 MB and 1,786 files against beta.4's 126 MB and
 * 3,799 - and was deprecated within the hour. The gap was a step in a human's
 * head; this is that step, written down.
 *
 * Deliberately NOT gated on `--tag latest`: the Story 39.7 fence above guards
 * the GA publish specifically, while this one is about whether the artefact
 * is an artefact at all, which is as true of a beta as of a release.
 *
 * It does not re-verify the bundle's contents. `bundle verify` already does
 * that, it takes real time over 2,000 files, and the failure this exists to
 * catch is a bundle that is absent, not one that is subtly wrong. What it does
 * check beyond existence is that the manifest parses and names at least one
 * platform runtime - a `--skip-runtime` bundle (which CI builds, for speed)
 * carries no uv and no wheelhouse, so publishing one would fail at the
 * customer's first activation rather than at their install.
 */
function bundleBlockers({ version, root = ROOT }) {
  if (!/^4\./.test(String(version))) return [];
  const manifest = path.join(root, 'bundle', 'manifest.json');
  if (!fs.existsSync(manifest)) {
    return [
      `this is ${version}, a 4.x package, and there is no bundle at ${manifest}. `
      + 'npm would publish a tarball that `v7 install` refuses at bundle verification, '
      + 'having written nothing. Run `node bin/cli.js bundle build --platform linux-x64 '
      + '--platform win-x64` first.',
    ];
  }
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  } catch (err) {
    return [`the bundle manifest at ${manifest} does not parse (${err.message}); rebuild it.`];
  }
  // `runtime` is an OBJECT - `{platforms: [...], artefacts: [...]}` - not an
  // array. The first version of this read it as an array, which is falsy-empty
  // for the real shape, so it refused every correct bundle. Caught by running
  // it against the actual tree rather than only against the fixtures below,
  // which is why the last case in package-publish-tag.test.js exists.
  const platforms = (doc.runtime && Array.isArray(doc.runtime.platforms))
    ? doc.runtime.platforms
    : [];
  if (!platforms.length) {
    return [
      `the bundle at ${path.dirname(manifest)} carries no platform runtime, so it was built `
      + 'with --skip-runtime. That bundle has no uv and no wheelhouse: the install would pass '
      + 'verification and then fail at the first skill activation. Rebuild with --platform.',
    ];
  }
  return execBitBlockers({ root, platforms });
}

/**
 * The POSIX runtime binaries this bundle would ship without an executable bit
 * (Story 39.20).
 *
 * Windows has no POSIX permission bits, so a `bundle build` run there writes
 * `runtime/linux-x64/bin/uv` 0644 and `npm pack` records 0644. Every Linux
 * install from that tarball dies with EACCES before it reaches a single
 * skill. beta.4 through beta.9 were all packed on the Windows release
 * machine, and the installer reported the result as the customer having no
 * Python.
 *
 * The installer now chmods what it finds, so this is defence in depth rather
 * than the fix — but it is the half that can tell the publisher *before* the
 * tarball exists, and it is free.
 *
 * ONLY MEANINGFUL ON A PLATFORM THAT HAS THE BITS. On Windows the check
 * cannot be made at all: `fs.statSync` reports no executable bit for any
 * file, so running it there would refuse every publish. It therefore WARNS
 * through a different route — it cannot see the problem, and saying so would
 * mean refusing the only machine that currently cuts releases. That is a
 * known gap, recorded in the story: the durable fix is to pack on Linux.
 */
function execBitBlockers({ root = ROOT, platforms = [] } = {}) {
  if (process.platform === 'win32') return [];
  const out = [];
  for (const p of platforms) {
    if (String(p).startsWith('win')) continue; // no bits expected, none needed
    const binDir = path.join(root, 'bundle', 'runtime', p, 'bin');
    let entries;
    try { entries = fs.readdirSync(binDir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isFile()) continue;
      const file = path.join(binDir, e.name);
      let mode;
      try { mode = fs.statSync(file).mode; } catch { continue; }
      if (mode & 0o111) continue;
      out.push(
        `bundle/runtime/${p}/bin/${e.name} is not executable (mode `
        + `${(mode & 0o7777).toString(8)}). A ${p} install would fail with EACCES before it `
        + 'ran anything. This is what a bundle packed on Windows looks like; rebuild the '
        + 'bundle on Linux, or `chmod +x` it before packing.'
      );
    }
  }
  return out;
}

/**
 * The artefacts `prepare` used to rebuild during `npm publish`, with the
 * command that proves each one is current (Story 39.13 AC3, AC7).
 *
 * Both are committed, shipped build outputs, and until this story both were
 * rebuilt on the publisher's machine in the seconds after the decision to
 * publish — so the bytes that reached the registry were not the bytes anyone
 * reviewed, approved or ran CI against. They happened to agree. Nothing made
 * them.
 */
const CHECKED_ARTEFACTS = Object.freeze([
  { what: 'lib/knowledge-atlas/dist/atlas.cjs', script: 'build-atlas.js', rebuild: 'npm run build:atlas' },
  { what: 'lib/bmad-extension-plugin/', script: 'build-plugin.js', rebuild: 'npm run build:plugin' },
]);

/**
 * The reasons the committed build artefacts cannot be shown to match the
 * source, so this tree is not fit to publish.
 *
 * This is the half that makes `--ignore-scripts` safe, and the two must never
 * be separated. `--ignore-scripts` on its own trades one failure for another:
 * instead of shipping freshly built bytes nobody reviewed, it ships committed
 * bytes somebody forgot to rebuild.
 *
 * A MISSING TOOLCHAIN IS A REFUSAL, NOT A PASS. The temptation is to let the
 * check skip when esbuild is absent, because that is the common case on a
 * machine where `node_modules` was installed `--omit=dev` — which is exactly
 * how this repo's own checkout is installed, and how the beta.7 publish came
 * to be run with `--ignore-scripts` by hand. But "I could not check" and "I
 * checked and it was fine" are the same outcome only if the artefacts happen
 * to be current, which is the thing in question. So it refuses and names the
 * install that would let it answer.
 */
function artefactBlockers({ root = ROOT, run = spawnSync } = {}) {
  const out = [];
  for (const a of CHECKED_ARTEFACTS) {
    const res = run(process.execPath, [path.join(root, 'scripts', a.script), '--check'], {
      cwd: root, encoding: 'utf8',
    });
    if (res.status === 0) continue;
    const text = String(res.stderr || res.stdout || '');
    const detail = text.trim().split('\n').slice(-2).join(' ').trim();
    // Two very different failures wear the same exit code, and the advice for
    // one is noise in the other: a tree with no build toolchain needs an
    // install, a stale artefact needs a rebuild and a commit. Telling a
    // publisher to `npm install` when their install is fine sends them to
    // look in the wrong place.
    const noToolchain = /not found|Cannot find module|run `npm install`/i.test(text);
    out.push(
      `${a.what} could not be shown to match its source (${a.script} --check exited `
      + `${res.status === null ? 'abnormally' : res.status}). ${detail} `
      + (noToolchain
        ? 'Run `npm install` to get the build toolchain, then re-run this publish.'
        : `Run \`${a.rebuild}\` and commit the result.`)
    );
  }
  return out;
}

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
  refusals.push(...bundleBlockers({ version: pkg.version }));
  refusals.push(...artefactBlockers());
  if (refusals.length > 0) {
    for (const r of refusals) console.error(`publish refused: ${r}`);
    return 1;
  }

  // `--ignore-scripts` (Story 39.13 AC2). Without it `npm publish` runs
  // `prepare`, which rebuilds `atlas.cjs` and the plugin bundle into the
  // tarball — so the published bytes are whatever this machine's toolchain
  // emitted just now, not what was reviewed. The artefact check above has
  // already proved the committed bytes are what the source builds, so
  // rebuilding can only add risk; it cannot add correctness.
  const cmd = publishArgv({ tag: args.tag, dryRun: args.dryRun });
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

/**
 * The argv this script hands npm, exposed so a test can assert it.
 *
 * Asserted on the ARGV and not on the source text, because argv is what npm
 * acts on: a `--ignore-scripts` that appears in a comment, or in a string the
 * code never reaches, would satisfy a grep and change nothing (AC2).
 */
function publishArgv({ tag, dryRun = false }) {
  const cmd = ['publish', '--tag', tag, '--ignore-scripts'];
  if (dryRun) cmd.push('--dry-run');
  return cmd;
}

module.exports = {
  decide, isPreRelease, parseArgs, bundleBlockers, artefactBlockers, publishArgv,
  execBitBlockers, CHECKED_ARTEFACTS,
};

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}
