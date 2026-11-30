# Story 39.1 — Bundle completion: `ma-bmad-extensions` at the tag, uv and Python 3.11 for both platforms, a wheelhouse derived from the PEP 723 headers, and a manifest `install` verifies first

Status: backlog
Blocked on: Epic 37 released (tag `v4.0.0-beta.1`, 2026-11-15) and Epic 38 released (38.6). Needs 36.1's GO-39 line (AC2, AC5, AC7, AC11, AC13).
Wave: 0 (Epic 39; parallel with 39.6)

**FR:** FR299 (bundle contents and `bundle/manifest.json` with a SHA-256, source and version per item, the Skills CLI with its runtime dependencies included; `install` verifies the manifest before any other step; `bundle build` is deterministic — the same `bmadRef` produces a byte-identical bundle and manifest), FR282 (the offline runtime: uv, a Python 3.11 interpreter and a wheelhouse for linux-x64 and win-x64 covering every PEP 723 dependency the bundled scripts declare, **derived from the headers, not from a fixed list**), FR283 (the `skills` npm package at `bmadRef.skillsCli` with the tree `npm install --omit=dev --ignore-scripts` produces), FR302 (`bmadRef` records `core`, `skillsCli`, `tea`, `cis`, `extensions`), FR297 (the bundled extension source). **NFR:** NFR2, NFR50, NFR57, NFR77 re-asserted for the 4.x bundle; NFR84 (the per-module gates run against this bundle's tree). **Decisions:** P5-11.2 (repository and versioning; one extension tag per bundle), P5-11.6 (offline Python runtime).

## Story

As the **ma-agents release owner**,
I want `bundle build` to assemble a complete, self-describing, byte-reproducible bundle — the upstream snapshot, the extension tag, the Skills CLI tree, uv, Python 3.11 and a wheelhouse derived from the actual PEP 723 headers — and `install` to verify that manifest before it writes anything,
so that an air-gapped customer install cannot start from a bundle that is incomplete, tampered with, or built from dependencies nobody declared.

## Context

The epic brief (`epics.md`, "## Epic 39", Story 39.1) sets this story's four additions to the existing builder: `ma-bmad-extensions` at `bmadRef.extensions` (moved from `""` to `v4.0.0-beta.1`, the tag Story 37.6 cut), uv and python-build-standalone 3.11 for **linux-x64 and win-x64**, the wheelhouse derived from every PEP 723 header of the snapshot **and** of the extension scripts (`--extra-skills`), and a check that the bundled Skills CLI tree's resolved dependency ranges still match what the `skills` package declares at `bmadRef.skillsCli` — "a resolved set that drifts from the manifest fails the build".

F29 "Bundle" (`prd/capabilities/ma-agents-v7-line.md:218-243`) is the authority on contents: the BMAD-METHOD `skills/` at `bmadRef.core` (records `core-tools`, `method`, `toolsmith`, `founder`); the `tea` and `cis` repositories at their tags, **a repository whose tag carries no bmod record is omitted and the omission recorded in the manifest**; `ma-bmad-extensions` at `bmadRef.extensions`, files unchanged; the Skills CLI under `skills-cli/`; uv and python-build-standalone 3.11 for the two platforms; and the wheelhouse. It also fixes that `bundle/` is git-ignored and listed in the npm package's `files` (39.4 enforces the `files` allowlist).

The work is **not greenfield**. Story 36.2 produced the offline runtime and `docs/on-prem-runtime.md`; Story 36.3 produced the Skills CLI tree plumbing; `scripts/build-wheelhouse.py` already exists in ma-agents `main` and is the script the extension repository's `offline` CI job fetches at a pinned SHA (37.6's gate record names blob SHA-256 `82ea1bfd…`). This story completes that builder and puts a manifest in front of it; it does not invent a new one.

The known offline sharp edge is recorded in the epic brief: **`tiktoken`'s encoding fetch stays a known offline fallback unless `TIKTOKEN_CACHE_DIR` is seeded.** `tiktoken` is pulled in by `bmad-toolsmith`. This story does not make `bmad-toolsmith` work offline; it records the limitation in the manifest and the runtime document so that 39.5's `--network none` gate does not discover it as a surprise.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **`bmadRef.extensions` is set (FR302).** (Re-run at GA: yes.) `package.json` `bmadRef.extensions` moves from `""` to `v4.0.0-beta.1`. `bundle build` clones `ma-bmad-extensions` at exactly that tag and copies its files **unchanged** (byte-identical to `git archive` of the tag). An empty `bmadRef.extensions` is a build error naming the field, not a silently extension-less bundle. PASS: a byte comparison of `bundle/ma-bmad-extensions/` against a fresh `git archive v4.0.0-beta.1`.
2. **Runtime for both platforms (FR282).** (Re-run at GA: yes.) The bundle carries uv and a python-build-standalone 3.11 for **linux-x64 and win-x64**. Each is recorded with its download URL, version and SHA-256, and the SHA-256 is verified at build time against the recorded value; a mismatch fails the build. PASS: `manifest.json` holds four runtime entries (2 platforms × {uv, cpython}) with non-empty `sha256`; a corrupted copy fails verification.
3. **Wheelhouse derived from PEP 723 headers, not a list (FR282).** (Re-run at GA: yes.) `bundle build` enumerates every PEP 723 inline header in the pinned snapshot **and** in the extension tree (`--extra-skills`), resolves the union with its transitive requirements, and builds a wheelhouse per platform. At the initial `bmadRef.core` the set covers `jinja2`, `markupsafe`, `pyyaml`, `tiktoken`, `requests` and their dependencies. **Negative:** adding a script with a PEP 723 header naming a package outside the resolved set changes the resolved set — a fixture asserts the set moved, proving derivation rather than a hardcoded list. PASS: the fixture case plus `wheelhouse-manifest.json` per platform.
4. **Skills CLI tree and a drift check (FR283).** (Re-run at GA: yes.) `bundle/skills-cli/` holds the tree `npm install --omit=dev --ignore-scripts` produces from `skills@<bmadRef.skillsCli>`, recorded with its SHA-256. The build **re-resolves** the dependency ranges the `skills` package declares at that version and fails when the resolved set differs from what the bundled tree contains. PASS: green on the pinned version; a mutant that drops one transitive dependency from the tree fails the build with a message naming the package.
5. **Manifest completeness and shape (FR299).** (Re-run at GA: yes.) `bundle/manifest.json` records **every** item with `sha256`, `source` and `version`. A file present in `bundle/` but absent from the manifest fails the build, and a manifest entry with no file fails it too — the manifest is a bijection with the tree, not a subset. An omitted `tea` or `cis` is recorded as an explicit omission entry with its reason, never as silence. PASS: both mutants red; the omission case present.
6. **`install` verifies the manifest first (FR299).** (Re-run at GA: yes.) `install` verifies every manifest SHA-256 **before step 2 of the install sequence** — before the runtime copy, the Skills CLI copy, any `add`, and before anything is written to the project. On a mismatch it exits non-zero naming the first offending item and leaves the project byte-identical. PASS: a tampered bundle file causes a non-zero exit and an unchanged project tree (byte comparison of the whole project directory).
7. **Deterministic build (FR299).** (Re-run at GA: yes.) Two builds from the same `bmadRef` on the same platform produce a byte-identical `bundle/` and `manifest.json`, including archive member order and timestamps (pinned via `SOURCE_DATE_EPOCH`, matching the determinism approach Story 29.6 already uses for the Atlas). PASS: two runs, `sha256sum` of the manifest equal, and a recursive byte comparison.
8. **`tiktoken` limitation recorded, not hidden.** (Re-run at GA: yes.) The manifest and `docs/on-prem-runtime.md` state that `tiktoken` downloads its encoding at first use unless `TIKTOKEN_CACHE_DIR` points at a seeded cache, and name which bundled skill pulls it in (`bmad-toolsmith`). PASS: the text exists and names the skill; 39.5's gate reads it as a known item rather than a failure.
9. **CI and tests (NFR84).** (Re-run at GA: yes.) A `bundle build` test runs in the ma-agents test chain; the workflow builds a bundle and asserts AC5, AC6 and AC7. Every existing gate stays green.

## Tasks / Subtasks

- [ ] T1 Read F29 "Bundle" and "Install sequence", FR282/FR283/FR299/FR302, Decision P5-11.6, Story 36.2's `docs/on-prem-runtime.md` and 36.3's Skills CLI plumbing, and the current `scripts/build-wheelhouse.py` and bundle builder
- [ ] T2 `bmadRef.extensions` = `v4.0.0-beta.1`; extension clone-at-tag step with a byte check (AC1)
- [ ] T3 Two-platform runtime acquisition with SHA-256 verification (AC2)
- [ ] T4 PEP 723 header enumeration across snapshot + `--extra-skills`, resolve, per-platform wheelhouse (AC3)
- [ ] T5 Skills CLI tree copy + dependency-range drift check (AC4)
- [ ] T6 Manifest writer: bijection with the tree, omission entries, `sha256`/`source`/`version` (AC5)
- [ ] T7 `install` manifest verification as the first step, with the unchanged-project guarantee (AC6)
- [ ] T8 Determinism: `SOURCE_DATE_EPOCH`, stable ordering; two-run test (AC7)
- [ ] T9 `tiktoken` note in the manifest and the runtime document (AC8)
- [ ] T10 Tests + CI step (AC9); update the tracker rows and this file
- [ ] T11 Commit, push `feat/39-1-bundle-completion`, self-review, PR

## Dev Notes

- **D1 The wheelhouse builder already exists and is pinned by another repository.** `ma-bmad-extensions`' `offline` CI job fetches `scripts/build-wheelhouse.py` from ma-agents at a pinned SHA and checks its blob hash (37.6's gate record). Changing that script's interface therefore breaks the extension repository's CI until its `MA_AGENTS_REF` is bumped. Either keep the interface additive, or land the bump in the same cycle and say so in the PR.
- **D2 "Byte-identical bundle" and npm packing are different questions.** Determinism (AC7) is about `bundle build`'s output. Whether `npm pack` then produces a byte-identical tarball is 39.4's business, not this story's.
- **D3 Manifest-first verification constrains the command layout.** AC6 requires verification before the runtime copy, so manifest verification cannot live inside the runtime-copy module. Expect a small `verifyBundle()` the `install` entry point calls before it dispatches.
- **D4 Platform naming.** The runtime entries use the platform names already in use in Story 36.2 (`linux-x64`, `win-x64`), not Node's `process.platform`/`arch` pair, so the manifest reads the same as `wheelhouse-manifest.json`.

## Testing

- `test/bundle-manifest.test.js` — AC5 bijection both ways, omission entries, required fields.
- `test/bundle-determinism.test.js` — AC7 two-run byte identity.
- `test/bundle-install-verify.test.js` — AC6 tampered item, non-zero exit, project unchanged.
- `test/bundle-wheelhouse-derivation.test.js` — AC3 fixture proving derivation from headers.
- `test/bundle-skills-cli-drift.test.js` — AC4 mutant with a dropped transitive dependency.
- Per the project's suite-health note, verify by running these files individually as well as through the chain; the chain halts at the first failure.

## Out of scope

- The install flow itself (39.2), uninstall and the 3.x upgrade (39.3), the npm `files` allowlist (39.4), the GA release gate (39.5).
- New platform targets beyond linux-x64 and win-x64.
- Making `bmad-toolsmith` work offline (AC8 records the limitation; closing it is not this story).

## Verification record

Not started. To be filled on implementation, in the form Story 37.6's record uses (AC-by-AC table with evidence, CI run links, and an explicit list of anything left unverified).
