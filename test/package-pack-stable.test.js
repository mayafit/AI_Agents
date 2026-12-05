'use strict';

/**
 * Story 39.4 AC7 — pack is reproducible enough to compare.
 *
 * What is compared, and why it is not the tarball hash: npm writes the gzip
 * member header and the tar entry headers with the current mtime of each file
 * and, in some npm versions, the pack time. Two packs of an unchanged tree can
 * therefore differ byte-for-byte while containing precisely the same files at
 * precisely the same sizes. AC7 allows exactly this and asks that the test say
 * so, so the comparison is over the ENTRY MANIFEST — every entry path with its
 * unpacked size — which is the property a release owner actually needs: "the
 * tarball I am about to publish holds what the one I inspected held".
 *
 * The total size is printed on every run. No AC fixes a number, because the
 * bundle makes it move; an unexplained jump is the first sign something is
 * being included that should not be (Dev Note D5), and a release gate reads it
 * from this line.
 */

const assert = require('assert');
const { packDryRun } = require('./helpers/npm-pack');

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

console.log('Story 39.4 — pack reproducibility');
console.log('  ...  packing twice (npm pack --dry-run --ignore-scripts, ~18 s each)');

const first = packDryRun();
const second = packDryRun();

function manifest(result) {
  return result.files.map((f) => `${f.path}\t${f.size}`);
}

check('AC7 two packs produce the same entry set', () => {
  const a = new Set(first.paths);
  const b = new Set(second.paths);
  const onlyA = first.paths.filter((p) => !b.has(p));
  const onlyB = second.paths.filter((p) => !a.has(p));
  assert.deepStrictEqual(
    { onlyInFirst: onlyA, onlyInSecond: onlyB },
    { onlyInFirst: [], onlyInSecond: [] }
  );
});

check('AC7 two packs produce the same per-entry sizes', () => {
  const a = manifest(first);
  const b = manifest(second);
  const differing = a.filter((line, i) => line !== b[i]);
  assert.deepStrictEqual(
    differing,
    [],
    `${differing.length} entr(ies) differ in size between runs: ${differing.slice(0, 10).join(' | ')}`
  );
});

check('AC7 the entry count and unpacked size agree between runs', () => {
  assert.strictEqual(first.entryCount, second.entryCount, 'entryCount moved between runs');
  assert.strictEqual(first.unpackedSize, second.unpackedSize, 'unpackedSize moved between runs');
});

check('AC7 the comparison is over the manifest, not the tarball bytes', () => {
  // Stated as an assertion rather than a comment so that a later change which
  // tightens this to a byte hash has to confront the reason it was not one.
  // The packed size MAY differ between runs; if it ever stops differing that is
  // welcome, but it is not something this test requires.
  assert.ok(
    typeof first.size === 'number' && typeof second.size === 'number',
    'npm pack did not report a packed size'
  );
});

console.log(
  `\n  RECORDED  entries=${first.entryCount} `
    + `packed=${first.size} bytes (${(first.size / 1048576).toFixed(2)} MiB) `
    + `unpacked=${first.unpackedSize} bytes (${(first.unpackedSize / 1048576).toFixed(2)} MiB)`
    + `\n  RECORDED  packed size run 1 vs run 2: ${first.size} vs ${second.size}`
    + `${first.size === second.size ? ' (identical)' : ' (differ — timestamps; the manifest is what is asserted)'}`
);

console.log(failures === 0 ? '\nAll package-pack-stable checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
