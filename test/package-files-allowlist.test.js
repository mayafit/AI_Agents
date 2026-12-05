'use strict';

/**
 * Story 39.4 AC1/AC2/AC3 (FR299) — what the npm tarball contains.
 *
 * The measurement, before the design:
 *
 *   - `files` in package.json is the ONLY mechanism that decides the tarball.
 *     The repository also carried a `.npmignore`; packing with it and without
 *     it produced the same 1802 entries, because every rule in it named a path
 *     `files` does not allow in the first place. It is gone, so this test
 *     reflects one mechanism rather than the interaction of three (Dev Note D1).
 *   - `bundle/` is git-ignored and still packs when listed in `files`. That was
 *     measured, not assumed: a `files` entry wins over the ignore file.
 *   - A git-ignored path INSIDE an allowed directory does NOT get excluded.
 *     `lib/.bmad-extension-plugin.build-<pid>-<ts>/`, the staging directory
 *     `scripts/build-plugin.js` leaks, shipped in the tarball with `.npmignore`
 *     present AND with it removed — `files` including `lib/` overrides the
 *     ignore file both ways. The only thing that excludes it is a negated
 *     `files` pattern, which is why one is there and why AC3 names it. This is
 *     Dev Note D3, confirmed on this tree rather than taken on trust.
 *
 * Two fences, because they fail for different reasons:
 *
 *   AC2 — EXPECTED_FILES below must equal package.json's `files` exactly. A
 *   new top-level entry that nobody reviewed turns this red. This is the "set,
 *   not a subset" half: an addition is caught as surely as a removal.
 *
 *   AC3 — every packed entry must match an allowed pattern and no forbidden
 *   one. The forbidden list is written as paths that EXIST in this repository
 *   (test/, .github/, _bmad-output/, the build scripts), so it is a live
 *   assertion, not a statement about an empty set.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { packDryRun, ROOT } = require('./helpers/npm-pack');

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

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

/**
 * The reviewed allowlist. Changing `files` without changing this is the thing
 * AC2 exists to stop, so these two are deliberately duplicated.
 */
const EXPECTED_FILES = [
  'bin/',
  'lib/',
  'skills/',
  'docs/',
  'scripts/build-plugin.js',
  'scripts/build-wheelhouse.py',
  'bundle/',
  'index.js',
  'README.md',
  'SKILLS_STRUCTURE.md',
  'CONTRIBUTING.md',
  'QUICK_START.md',
  'LICENSE',
  '!lib/.bmad-extension-plugin.build-*',
  '!docs/project-scan-report.json',
  '!docs/source-tree-analysis.md',
  '!docs/development-guide.md',
  '!docs/technical-notes/',
  '!docs/validation/',
];

/** Entry paths npm includes whatever `files` says. */
const ALWAYS_INCLUDED = [/^package\.json$/, /^README\.md$/i, /^LICENSE$/i];

/** Every packed entry must match one of these. */
const ALLOWED = [
  { why: 'the manifest npm always ships', re: /^package\.json$/ },
  { why: 'the installer entry points', re: /^(index\.js|bin\/.+)$/ },
  { why: 'the installer JavaScript and its data', re: /^lib\/.+/ },
  { why: 'the 3.x skills the installer still writes', re: /^skills\/.+/ },
  { why: 'user-facing documentation', re: /^docs\/.+/ },
  { why: 'required at install time: lib/bmad.js requires its OUT_DIR', re: /^scripts\/build-plugin\.js$/ },
  { why: 'required by `bundle build`: lib/bundle.js runs it', re: /^scripts\/build-wheelhouse\.py$/ },
  { why: 'the offline bundle (FR299), git-ignored and packed from `files`', re: /^bundle\/.+/ },
  { why: 'the top-level prose', re: /^(README\.md|LICENSE|CONTRIBUTING\.md|QUICK_START\.md|SKILLS_STRUCTURE\.md)$/ },
];

/**
 * AC3's named negatives. Each names something that EXISTS in this working
 * tree, so a wrong `files` list fails here rather than passing vacuously.
 */
const FORBIDDEN = [
  { why: 'the test suite', re: /^test\// },
  { why: "the repository's own CI", re: /^\.github\// },
  { why: 'planning and implementation artefacts', re: /^_bmad-output\// },
  { why: 'the BMAD working directory', re: /^_bmad\// },
  { why: 'spikes', re: /^spike\// },
  { why: 'the duplicate MIL-498 templates (lib/mil498-templates is the shipped copy)', re: /^mil498\// },
  { why: 'examples', re: /^examples\// },
  { why: 'build-time-only scripts', re: /^scripts\/(?!build-plugin\.js$|build-wheelhouse\.py$)/ },
  { why: 'the staging directory scripts/build-plugin.js leaks (D3)', re: /^lib\/\.bmad-extension-plugin\.build-/ },
  { why: 'an environment file', re: /(^|\/)\.env(\.|$)/, vendoredExempt: true },
  // Root-anchored on purpose. The vendored BMAD module caches under
  // lib/bmad-cache/ carry upstream's own package-lock.json files; those are
  // part of a tree that bundle-filter-set-equality.test.js governs byte for
  // byte, and stripping them would make the vendored copy differ from upstream.
  // What must not ship is THIS package's lockfile, which npm also excludes on
  // its own — asserted anyway, so the exclusion is documented rather than relied on.
  { why: "this package's lockfile", re: /^package-lock\.json$/ },
  { why: 'a log', re: /\.log$/, vendoredExempt: true },
  { why: 'dependencies', re: /(^|\/)node_modules\//, vendoredExempt: true },
  { why: 'developmental documentation', re: /^docs\/(project-scan-report\.json|source-tree-analysis\.md|development-guide\.md|technical-notes\/|validation\/)/ },
];

/**
 * Two trees in the tarball are VENDORED: `lib/bmad-cache/` (the bundled BMAD
 * modules) and `bundle/` (the offline bundle, when one has been built). Both
 * must stay byte-identical to their upstream source — that is the whole point
 * of `bundle-filter-set-equality.test.js` and of the manifest bijection
 * `bundle verify` enforces — so upstream's own `.env.example`, logs or vendored
 * node_modules inside them are not ma-agents' to strip. The path-shaped rules
 * (test/, .github/, scripts/, the staging directory, this package's lockfile)
 * are root-anchored and apply everywhere; only the generic content-shaped ones
 * are exempted there, and each says so explicitly rather than by omission.
 */
const VENDORED = [/^lib\/bmad-cache\//, /^bundle\//];

function offenders(paths) {
  const unallowed = paths.filter((p) => !ALLOWED.some((a) => a.re.test(p)));
  const banned = [];
  for (const p of paths) {
    const vendored = VENDORED.some((v) => v.test(p));
    for (const f of FORBIDDEN) {
      if (vendored && f.vendoredExempt) continue;
      if (f.re.test(p)) banned.push(`${p} (${f.why})`);
    }
  }
  return { unallowed, banned };
}

console.log('Story 39.4 — package files allowlist');

// ── AC1: the allowlist itself ────────────────────────────────────────────────
check('AC1 `bundle/` is listed in `files`', () => {
  assert.ok(Array.isArray(pkg.files), 'package.json has no `files` array');
  assert.ok(pkg.files.includes('bundle/'), '`files` does not list bundle/');
});

check('AC1 `bundle/` is git-ignored, so `files` is the only thing that ships it', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.ok(
    /^\/?bundle\/$/m.test(gitignore),
    '.gitignore no longer ignores bundle/; if the bundle became a committed artifact, this story\'s premise changed'
  );
});

check('AC1 the installer entry points are listed', () => {
  for (const want of ['bin/', 'lib/', 'index.js']) {
    assert.ok(pkg.files.includes(want), `\`files\` does not list ${want}`);
  }
});

check('D1 there is one mechanism: no .npmignore', () => {
  assert.ok(
    !fs.existsSync(path.join(ROOT, '.npmignore')),
    'a .npmignore is back. It was removed because it was measurably redundant against `files`; '
      + 'if it is needed again, this test and the allowlist above have to account for it'
  );
});

// ── AC2: the set, not a subset ───────────────────────────────────────────────
check('AC2 `files` equals the reviewed allowlist exactly', () => {
  assert.deepStrictEqual(
    pkg.files,
    EXPECTED_FILES,
    'package.json `files` and this test disagree. Whichever is right, the tarball contents changed '
      + 'without review — update both deliberately.'
  );
});

// ── the pack itself ──────────────────────────────────────────────────────────
console.log('  ...  packing (npm pack --dry-run --ignore-scripts, ~18 s)');
const real = packDryRun();
console.log(
  `  ...  ${real.entryCount} entries, ${(real.unpackedSize / 1048576).toFixed(1)} MiB unpacked, `
    + `${(real.size / 1048576).toFixed(1)} MiB packed`
);

check('AC2 every packed entry matches an allowed pattern', () => {
  const { unallowed } = offenders(real.paths);
  assert.deepStrictEqual(
    unallowed,
    [],
    `${unallowed.length} entr(ies) match no allowed pattern:\n        ${unallowed.slice(0, 20).join('\n        ')}`
  );
});

check('AC3 nothing developmental ships', () => {
  const { banned } = offenders(real.paths);
  assert.deepStrictEqual(
    banned,
    [],
    `${banned.length} forbidden entr(ies):\n        ${banned.slice(0, 20).join('\n        ')}`
  );
});

check('AC2 every positive `files` entry actually ships something', () => {
  // A removal is caught here: a pattern that contributes nothing is either dead
  // weight or a path that stopped existing. `bundle/` is exempt — it is build
  // output and absent from a clean checkout, which is the normal CI state.
  const dead = [];
  for (const entry of pkg.files) {
    if (entry.startsWith('!') || entry === 'bundle/') continue;
    const prefix = entry.endsWith('/') ? entry : null;
    const hit = prefix
      ? real.paths.some((p) => p.startsWith(prefix))
      : real.paths.includes(entry);
    if (!hit) dead.push(entry);
  }
  assert.deepStrictEqual(dead, [], `\`files\` entries that ship nothing: ${dead.join(', ')}`);
});

check('the files npm always ships are present', () => {
  for (const re of ALWAYS_INCLUDED) {
    assert.ok(real.paths.some((p) => re.test(p)), `no entry matching ${re}`);
  }
});

// ── the mutant: the leaked staging directory (AC3, D3) ───────────────────────
// This is the mutant worth paying a second pack for. It is not hypothetical:
// `scripts/build-plugin.js` leaks this directory on an interrupted build, it is
// git-ignored, and git-ignore does not imply npm-ignore when `files` is in play.
const MUTANT_DIR = path.join(ROOT, 'lib', '.bmad-extension-plugin.build-999999-mutant');
check('MUTANT a leaked staging directory is caught', () => {
  fs.mkdirSync(path.join(MUTANT_DIR, 'skills'), { recursive: true });
  fs.writeFileSync(path.join(MUTANT_DIR, 'skills', 'leaked.md'), '# staged, not shipped\n');
  try {
    const mutant = packDryRun();
    const leaked = mutant.paths.filter((p) => p.includes('.bmad-extension-plugin.build-999999-mutant'));
    assert.deepStrictEqual(
      leaked,
      [],
      'the negated `files` pattern stopped excluding the staging directory, and it would ship: '
        + leaked.join(', ')
    );
    // And the fence that would catch it if the pattern ever goes away.
    const wouldCatch = FORBIDDEN.find((f) => /bmad-extension-plugin\\\.build/.test(f.re.source));
    assert.ok(wouldCatch, 'AC3 no longer carries a forbidden pattern for the staging directory');
    assert.ok(
      wouldCatch.re.test('lib/.bmad-extension-plugin.build-999999-mutant/skills/leaked.md'),
      'the forbidden pattern does not match the real leaked path shape'
    );
  } finally {
    fs.rmSync(MUTANT_DIR, { recursive: true, force: true });
  }
});

// ── AC4/AC8 context: the recorded size ───────────────────────────────────────
console.log(
  `\n  RECORDED  entries=${real.entryCount} packed=${real.size} bytes unpacked=${real.unpackedSize} bytes`
);

console.log(failures === 0 ? '\nAll package-files-allowlist checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
