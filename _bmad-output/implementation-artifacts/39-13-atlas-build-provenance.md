# Story 39.13 — what gets published is what was reviewed

**Status:** done
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-19
**Raised by:** Alon Mayaffit (PO), after the `4.0.0-beta.4` release
**Blocks:** Story 39.5 AC7 (publishing `4.0.0` to dist-tag `latest`)

## The claim that started this, and why it was wrong

During the `beta.3` and `beta.4` releases I reported that
`npm run build:atlas` "is not reproducible across platforms" — Windows
producing 781,459 bytes against Linux's 766,808 — and that the published
`atlas.cjs` was "the Linux build, not the committed Windows bytes."

**That was wrong, and the correction is the useful part of this story.**
Measured on `main` at `91b204e`:

| | bytes |
|---|---|
| git blob `HEAD:lib/knowledge-atlas/dist/atlas.cjs` | 766,808 |
| the same file in a Windows working tree | 781,459 |
| difference | 14,651 |
| CRLF pairs in the working-tree file | **14,651** |
| bare LF in the working-tree file | 0 |

766,808 + 14,651 = 781,459 exactly. The entire discrepancy is one `\r` per
line. **The build is deterministic** — esbuild plus `normalizeLf` in
`scripts/build-atlas.js` produce identical bytes on both platforms — and the
artefact published at `beta.4` matched the committed blob exactly. No bad bytes
have shipped.

What is real is narrower, and worth fixing before `4.0.0` goes to `latest`.

## The three defects

**D1 — `lib/knowledge-atlas/**` has no `eol=lf` rule.**
`git check-attr text eol` reports `unspecified` for `atlas.cjs`, so on Windows
`core.autocrlf` rewrites it to CRLF on checkout. Every comparable generated or
byte-pinned path in this repo already has a rule — `lib/bmad-extension/**`,
`lib/bmad-extension-plugin/**`, `lib/mil498-templates/**`,
`scripts/build-plugin.js`, `lib/confluence-page-tree.js`. The Atlas bundle was
missed when it was added in #132. Consequence: a committed artefact that reads
as 15 KB different from what git holds, which is exactly what sent me chasing a
nonexistent reproducibility bug across two releases.

**D2 — `scripts/publish-npm.js` does not pass `--ignore-scripts`.**
`scripts/publish-npm.js:115` builds `['publish', '--tag', args.tag]` and
nothing else, so `npm publish` runs `prepare`:

```
"prepare": "node scripts/build-plugin.js && node scripts/build-atlas.js"
```

Both `marketplace.json` and `atlas.cjs` are therefore **rebuilt on the
publisher's machine at publish time**. The bytes that reach the registry are
not the bytes anyone reviewed, approved in a PR, or ran CI against — they are
whatever that machine's toolchain emits in the seconds after the decision to
publish. Today they happen to agree. Nothing enforces that they will.

**D3 — esbuild is pinned to `^0.28.1`, a caret range.**
D2 only matters because of D3: a publisher whose `npm install` resolved a
different 0.28.x — or a future 0.29 — would ship a differently-built bundle
with no signal that anything changed. A caret range is reasonable for a
devDependency that only ever runs in CI; it is not reasonable for one whose
output is a committed, shipped artefact rebuilt during `npm publish`.

## Why this blocks 39.5 AC7

A `beta` reaches people who opted in and can re-install. `latest` is the
default for every `npx ma-agents` on every machine. "The published bytes are
whatever the publisher's laptop produced" is a defensible risk for a beta and
not one to carry into a GA on a default tag — particularly for an on-prem,
air-gapped product whose whole proposition is that the delivered bundle is the
verified one.

## Acceptance criteria

**AC1** `.gitattributes` pins `lib/knowledge-atlas/**` to `text eol=lf`.
`git check-attr text eol -- lib/knowledge-atlas/dist/atlas.cjs` reports `lf`,
and a fresh Windows checkout gives a working-tree file byte-identical to the
blob (766,808 at the current content).

**AC2** `scripts/publish-npm.js` passes `--ignore-scripts` to `npm publish`, so
the tarball carries the committed artefacts rather than freshly built ones.
Asserted by a test over the argv the script constructs, not by reading the
source — argv is what npm acts on.

**AC3** The publish refuses to run when the committed artefacts are stale.
`--ignore-scripts` alone trades one failure for another: it would happily ship
an `atlas.cjs` that someone forgot to rebuild. The script must rebuild into a
temp location, compare against the committed bytes, and refuse with the
offending path named when they differ. This is the AC that makes AC2 safe, and
neither should land without the other.

**AC4** esbuild is pinned exactly (`0.28.1`, no caret) in `devDependencies`,
with a comment saying why: its output is a committed, shipped artefact.

**AC5** A CI job proves the artefact is reproducible rather than asserting it:
build `atlas.cjs` on Linux and on Windows in the same run and compare SHA-256
against the committed blob. All three must match. This is the check that would
have answered the original question in one run instead of two releases of
guesswork.

**AC6** `npm pack` from a Windows checkout and from a Linux checkout produce an
`atlas.cjs` with the same SHA-256. A mutant proves the comparison would catch a
difference — the existing pattern in `test/bundle-survives-npm.test.js`.

**AC7** The same scrutiny is applied to `marketplace.json`, the other artefact
`prepare` rebuilds. Either it is covered by AC3's staleness check or the story
records why it does not need to be.

## Out of scope

- Changing what `build-atlas.js` emits, or the Atlas engine itself. This story
  is about provenance, not output.
- The `glob@11.1.0` deprecation warning, which is unrelated and upstream.
- Whether `dist/` should be committed at all. It is committed deliberately
  (see the Knowledge Atlas bundle decision for Epic 29); revisiting that is a
  separate conversation, and this story assumes it stays committed.

## Notes for whoever picks this up

`build-atlas.js:103` already refuses to write outside
`lib/knowledge-atlas/dist/`, so AC3's temp-location build needs a way past that
guard — add an explicit output parameter rather than loosening the guard.

Verify D1 against a *fresh* Windows clone, not this working tree: adding the
`.gitattributes` rule does not renormalize files already checked out. Expect to
need `git add --renormalize .` and a commit, and check whether that produces a
diff in the blob (it should not — the blob is already LF).

## What changed

| file | change |
|---|---|
| `.gitattributes` | `lib/knowledge-atlas/** text eol=lf` (AC1) |
| `scripts/build-atlas.js` | `--check`: build in memory, write nothing, exit 1 if the committed bundle differs (AC3) |
| `scripts/build-plugin.js` | `--check` over the tree digest (AC7); `sweepStaleStaging()` |
| `scripts/publish-npm.js` | `--ignore-scripts` (AC2), `artefactBlockers()` (AC3), `publishArgv()` |
| `package.json` | esbuild pinned to `0.28.1` (AC4); `check:artefacts` script |
| `.github/workflows/artefact-provenance.yml` | the ubuntu + windows matrix (AC5) |
| `test/artefact-provenance.test.js` | new, 22 cases, in the chain |

## Verification

### AC1 — the pin, and the measurement that justified it

Before: `git check-attr text eol -- lib/knowledge-atlas/dist/atlas.cjs` reported
`unspecified` on both. A fresh Windows checkout of this worktree gave a
781,459-byte working-tree file against the blob's 766,808. Rebuilding wrote
766,808 LF bytes and git then reported the file *modified* — the spurious diff
that made the build look non-deterministic.

After: `eol: lf`, `git add --renormalize lib/knowledge-atlas` produced **no
blob change** (the blobs were already LF, as the story predicted), and the
working tree now matches the blob byte for byte.

### AC2/AC3 — the two halves, together

```
$ node scripts/publish-npm.js --tag beta --dry-run      # clean tree
publish refused: ... there is no bundle at ...\bundle\manifest.json
```

Only the bundle refusal: the artefact checks passed silently. With one byte
appended to `atlas.cjs`:

```
publish refused: lib/knowledge-atlas/dist/atlas.cjs could not be shown to
match its source (build-atlas.js --check exited 1). [build-atlas] ERROR:
atlas.cjs is not what this source builds — committed 766821 bytes, rebuilt
766808. Run `npm run build:atlas` and commit the result.
```

### AC4

`esbuild` is `0.28.1`, no caret; a test asserts the exact form and that the
lockfile agrees. JSON takes no comments, so the reason lives in that test and
here: esbuild's output is a committed, shipped artefact, and a publisher whose
install resolved a different 0.28.x would ship different bytes with no signal.

### AC6

`npm pack --ignore-scripts`, extract, and compare the packed `atlas.cjs`
against the committed blob by SHA-256. The cross-platform half is the AC5
matrix: the same assertion on both legs pins each to the one committed blob,
so the two tarballs agree by construction rather than by a comparison that
would need the two runs to talk to each other.

### Suites

`artefact-provenance` 22, `build-plugin` 36, `project-layout-artifact-routing`
59, `package-pack-stable`, `package-files-allowlist`, `package-publish-tag`,
`bundle-survives-npm`, `knowledge-atlas-smoke` — all exit 0. Full chain: 141 of
143 pass; the two that fail (`customize-contract-v7`, `release-gate-epic-36`)
need a built `bundle/`, which this worktree has none of, and fail identically
with the change stashed.

## Two things found during implementation

**The toolchain was never installed here at all.** Every one of the eight
`devDependencies` was absent — `node_modules` had been installed `--omit=dev`.
So `prepare` could not have rebuilt anything on this machine; the beta.7
publish failed at `esbuild not found` and was completed by hand with
`--ignore-scripts`. That is what AC3's refusal-on-missing-toolchain is for: "I
could not check" and "I checked and it was fine" are the same outcome only if
the artefacts happen to be current, which is the question being asked.

**`withStagingDir` orphans its staging directory when a run is killed.** Not in
the story, found because this suite failed on two
`lib/.bmad-extension-plugin.build-*` directories left by an earlier run in the
same chain. They are not inert: `project-layout-artifact-routing` treats an
unexpected directory under `lib/` as a routing violation, so every orphan
resurfaces later as some other suite's failure — which it had, repeatedly,
across this epic. `sweepStaleStaging()` removes them at the start of any build
or check, scoped to the one dot-led prefix the script owns.
