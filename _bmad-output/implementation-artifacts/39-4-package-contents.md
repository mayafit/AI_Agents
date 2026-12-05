# Story 39.4 — Package contents: the npm package ships only the installer and the bundle, enforced by a `files` allowlist test; a `4.0.0-beta.N` may publish on dist-tag `beta`

Status: in-progress
Blocked on: 39.1, 39.2, 39.3 — all merged (#187, #189-#193, #194), so this story is unblocked.
Wave: 2 (Epic 39)

**FR:** FR281 (packages built on a commit that is not an upstream GA tag carry a `4.0.0-beta.N` pre-release suffix and **may** publish under npm dist-tag `beta`; `4.0.0` on `latest` requires a gate pass on an upstream GA tag), FR299 (`bundle/` is git-ignored and listed in the npm package's `files`), FR298 (`engines.node` `>=22.20.0`), FR302 (`bmadRef`). **NFR:** NFR86 (one version line: the installer's `package.json` and every `ma-bmad-extensions` record carry the same version), NFR2/NFR50/NFR57/NFR77 re-asserted for the 4.x package. **Decisions:** P5-11.2 (repository and versioning).

## Story

As the **ma-agents release owner**,
I want the published npm package to contain the installer and the bundle and demonstrably nothing else, with a test that fails when something new creeps into the tarball,
so that a customer who downloads the package for an air-gapped transfer gets a predictable artefact, and no development file, credential or stray fixture ships to the registry by accident.

## Context

The epic brief's Story 39.4 is short and exact: "the npm package ships only the installer and the bundle; `bundle/` is in the `files` list; a `files` allowlist test enforces it; a beta `4.0.0-beta.N` carrying the 4.x installer may be published on dist-tag `beta` (the PO decides per beta; nothing is published at `beta.1`)."

This is a **small story with a release-shaped risk**. The 3.x line already learned this lesson: the project's memory of `npm pack --ignore-scripts` and the recurring plugin-bundle drift problem both come from the same root — what is in the tarball is decided by several interacting mechanisms (`files`, `.npmignore`, `.gitignore`, pack scripts) and none of them is obvious from reading one file.

The second half is a **publishing permission, not a publishing act**. FR281 allows a beta on dist-tag `beta`; the epic brief records that the PO decides per beta and that **nothing is published at `beta.1`**. So this story makes publishing possible and correct; it does not publish. The `4.0.0` release on `latest` belongs to 39.5 and waits on 36.7's GO-39.5.

Two facts from elsewhere constrain the tarball:

- `bundle/` is **git-ignored** (F29 "Bundle"). A naive `files`-less package would therefore ship without it, which is the one thing the package exists to carry. `bundle/` must be in `files` explicitly.
- The bundle is large (the runtime for two platforms plus a wheelhouse plus the snapshot). Tarball size is worth recording in the gate record even though no AC fixes a number, because an unexplained jump is the first sign something is being included that should not be.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **`files` allowlist (FR299).** (Re-run at GA: yes.) `package.json` `files` lists the installer entry points, its JavaScript, and `bundle/`. `bundle/` is present in `files` and absent from git. PASS: `package.json` inspection plus `git check-ignore bundle/`.
2. **The allowlist test (epic brief).** (Re-run at GA: yes.) A test runs `npm pack --dry-run` (or equivalent) and compares the **resulting tarball entry set** against an expected allowlist pattern set. A file that matches no allowed pattern fails the test, naming it. The test asserts the set, not a subset, so an addition is caught as surely as a removal. PASS: green on the real tree; a mutant adding a stray file at the package root turns it red.
3. **Nothing developmental ships.** (Re-run at GA: yes.) The tarball contains no `test/`, no `.github/`, no `_bmad-output/`, no `scripts/` that is not required at install time, no `.env`-shaped file, no lockfile-adjacent development artefact, and no `lib/.bmad-extension-plugin.build-*` staging directory. PASS: explicit negative assertions for each, so the test documents what is excluded rather than only what is allowed.
4. **`engines.node` and the version line (FR298, NFR86).** (Re-run at GA: yes.) `package.json` declares `engines.node` `>=22.20.0`. The installer's `version` equals the version every `ma-bmad-extensions` `bmod.toml` record carries, and a test asserts that equality against `bmadRef.extensions`. PASS: the test; a mutant bumping one side turns it red.
5. **`bmadRef` complete (FR302).** (Re-run at GA: yes.) `bmadRef` records `core`, `skillsCli`, `tea`, `cis` and `extensions`, each non-empty at pack time. An empty field fails the pack test, since 39.1 made `extensions` meaningful. PASS: the test.
6. **A beta may publish on dist-tag `beta`, and does not by accident (FR281).** (Re-run at GA: no.) The release procedure for a `4.0.0-beta.N` on dist-tag `beta` is documented and scripted, and the script **requires an explicit dist-tag argument** — it never defaults to `latest`. Nothing is published at `beta.1`. PASS: the documented procedure; a dry run showing the refusal when no dist-tag is given.
7. **Pack is reproducible enough to compare.** (Re-run at GA: yes.) Two `npm pack` runs from the same tree produce the same entry set and the same per-entry sizes; if the tarball bytes differ only by embedded timestamps, the test compares the entry manifest rather than the tarball hash and says so. The tarball's total size is printed and recorded. PASS: two runs compared.
8. **CI (NFR84).** (Re-run at GA: yes.) The pack test runs in the ma-agents chain and in CI; every existing gate stays green.

## Tasks / Subtasks

- [x] T1 Read FR281, FR299, NFR86, Decision P5-11.2, and the 3.x packing setup (`files`, any `.npmignore`, pack scripts) to find every mechanism currently deciding tarball contents
- [x] T2 Set `files` to the allowlist including `bundle/` (AC1)
- [x] T3 The pack allowlist test: full entry-set comparison, with the named negatives (AC2, AC3)
- [x] T4 `engines.node`, version-line equality against `bmadRef.extensions` (AC4), `bmadRef` completeness (AC5)
- [x] T5 Release procedure and script with the mandatory dist-tag (AC6)
- [x] T6 Two-run pack comparison and size recording (AC7)
- [x] T7 CI step (AC8); tracker rows; this file
- [x] T8 Commit, push `feat/39-4-package-contents`, self-review, PR

## Dev Notes

- **D1 Several mechanisms decide tarball contents.** `files`, `.npmignore` and `.gitignore` interact, and npm's precedence rules are not intuitive. Find and remove the redundant ones rather than layering a fourth; the allowlist test is only trustworthy if there is one mechanism it reflects.
- **D2 Pack with `--ignore-scripts` when probing.** The project's established practice for packing this package is `--ignore-scripts`; a pack that runs lifecycle scripts can produce a different tree than the one being asserted.
- **D3 The leaked staging directory is a live hazard.** `scripts/build-plugin.js` leaks `lib/.bmad-extension-plugin.build-<pid>-<ts>/`; it is git-ignored but **git-ignore does not imply npm-ignore** when `files` is in play. AC3 names it explicitly for that reason.
- **D4 This story permits a publish; it does not perform one.** No npm publish happens in this story, and `beta.1` stays unpublished. Make that unambiguous in the PR.
- **D5 Size is evidence, not an AC.** Record the tarball size in the verification record so 39.5 and later betas have a baseline to compare against.

## Testing

- `test/package-files-allowlist.test.js` — AC2 entry-set equality, AC3 named negatives, with a stray-file mutant.
- `test/package-version-line.test.js` — AC4 equality against `bmadRef.extensions`, with a mutant.
- `test/package-bmadref-complete.test.js` — AC5.
- `test/package-pack-stable.test.js` — AC7.

## Out of scope

- Publishing anything (39.5 releases `4.0.0` on `latest`; a beta publish is the PO's call per beta).
- Bundle contents (39.1) and the install behaviour (39.2, 39.3).
- The npm registry credentials and the publish mechanics beyond the documented procedure.

## Verification record

Implemented 2026-12-05 on `feat/39-4-package-contents`.

### The measurements that decided the design

D1 asked which mechanisms decide the tarball. Three were candidates — `files`,
`.npmignore`, `.gitignore` — and the answer was settled by packing, not by
reading npm's precedence rules:

| Experiment | Result |
|---|---|
| pack with `.npmignore` vs without it | **1802 entries both ways.** Every rule in `.npmignore` named a path `files` does not allow in the first place. It was removed; one mechanism now decides the tarball, and the allowlist test reflects it. |
| `bundle/` (git-ignored) listed in `files` | **ships.** `files` wins over the ignore file. This is the single fact FR299 turns on, and it was not taken on trust. |
| a leaked `lib/.bmad-extension-plugin.build-999-123/` | **ships, with `.npmignore` AND without it.** `files` including `lib/` overrides the ignore file in the other direction too. D3's hazard is real on this tree. |
| the same leak with `"!lib/.bmad-extension-plugin.build-*"` in `files` | **excluded**, bundle still intact. |

So the negated `files` pattern is not belt-and-braces; it is the only thing that
stops the staging directory from reaching the registry, and
`test/package-files-allowlist.test.js` re-plants the directory and re-packs to
prove it still works.

### What left the tarball

`scripts/` was a blanket allow shipping five files. Two are required at install
time and stay, by reference rather than by guess:

- `scripts/build-plugin.js` — `lib/bmad.js:122` does `require('../scripts/build-plugin')` for its `OUT_DIR`.
- `scripts/build-wheelhouse.py` — `lib/bundle.js:667` runs it for `bundle build`.

Removed: `build-atlas.js` and `build-bmad-cache.js` (named only in comments),
`validate_customize.py` (a dev/CI mirror; the copy that ships is
`tools/validate_customize.py` inside the extensions bundle), `examples/`, root
`mil498/` (seven files duplicating the **shipped** `lib/mil498-templates/`,
which carries an `SDD.md` the root copy lacks), and three developmental docs
plus `docs/technical-notes/` and `docs/validation/`. `docs/` itself stays: an
air-gapped customer has the tarball and nothing else, and
`docs/on-prem-runtime.md` is the offline-runtime recipe.

Nothing was deleted from the repository. These files stopped being *shipped*,
which is why `test/release-gate-epic-31.test.js`'s pinned populations move:
965 → 958 markdown outside the skills roots, 1284 → 1277 scanned markdown,
2057 → 2046 tracked-and-shipped, remainder 448 → 444.

### Recorded figures (AC7, D5)

Baseline for the next beta to compare against, from a clean checkout with **no
bundle on disk**:

| Item | Value |
|---|---|
| entries | 1783 (was 1800 before this story) |
| packed | 8,215,203 bytes (7.83 MiB) |
| unpacked | 31,209,850 bytes (29.76 MiB) |
| two runs | entry set, per-entry sizes, entry count and unpacked size all identical; packed size identical too (8,215,203 both runs) |

AC7 permits the tarball bytes to differ between runs and asks the test to say so
if they do. On this tree and this npm they did not, so the manifest comparison is
currently stricter than it has to be — the test still compares the manifest, and
says why, because the gzip/tar headers carry timestamps and a release machine
may well see them differ.

CI measures the same figures on a tree where `bundle/` is **real** (the Linux
chain builds it before the tests run) and fails the job if a built `bundle/`
contributes zero entries — the only run in which AC1 is not vacuous. Measured
there on this branch:

| Item | Value |
|---|---|
| entries | 3651 |
| of which `bundle/` | 1868 |
| packed | 11,514,301 bytes (10.98 MiB) |

The bundle in that run is `--skip-runtime`, so the two platform interpreters and
the wheelhouse are not in the figure; a release build carries those as well. What
the number establishes is the fact FR299 depends on: a git-ignored `bundle/`
listed in `files` reaches the tarball with its contents, 1868 entries of them.

### Proved end to end, not only asserted

A real tarball was packed (`npm pack --ignore-scripts`, 1783 files, 8,215,224
bytes), installed into an empty project (`npm install <tgz>`, 108 packages), and
run:

- `ma-agents --help` → `ma-agents v4.0.0-beta.1`
- `ma-agents list` → the skill catalogue renders, so `skills/` and `lib/` arrived intact
- `ma-agents install code-review claude-code --force` → installed, `.claude/CLAUDE.md` updated, the verify-manifest hook deployed, `project-context.md` generated
- `ma-agents v7 status` → reports the three `bmadRef` pins and "nothing installed by this installer", exit 0
- `ma-agents v7 --help` → prints the v7 usage

The file most at risk from removing `.npmignore` was checked by name:
`lib/knowledge-atlas/dist/atlas.cjs`, the Epic 29 committed engine bundle. It
shipped **only** because `.npmignore` un-ignored it from a blanket `dist/` rule,
so its survival was the question that decided whether that file could go. It is
in the tarball (781,459 bytes) and `require.resolve('ma-agents/lib/knowledge-atlas/dist/atlas.cjs')`
succeeds from the consuming project's `node_modules` — which is how a consumer
loads it. The `dist/` rule was itself the reason the un-ignore existed; with
`files` as the only mechanism, neither is needed.

This is the gate the epic brief describes as "after which `npx ma-agents`
works". It works from the tarball, with the trimmed allowlist.

AC6 was proved by running it rather than by describing it:
`node scripts/publish-npm.js --dry-run` (no `--tag`) exits **1** with
`publish refused: refusing to publish without an explicit --tag…` and never
reaches the npm invocation. The same refusal runs in CI.

### Deviation from AC5 as written

AC5 asks that `core`, `skillsCli`, `tea`, `cis` and `extensions` each be
**non-empty**. `bmadRef.cis` is deliberately `""` and has been since 39.1: F29
"Bundle" says a repository whose tag carries no bmod record is **omitted and the
omission recorded in the manifest**, and `test/bmad-ref-record.test.js` — shipped,
reviewed and merged with 39.1 — encodes exactly that with `isTagOrEmpty` for
`tea`, `cis` and `extensions`. Requiring `cis` non-empty would mean either
pinning a tag that carries nothing or failing the pack on a state F29 declares
correct.

Implemented instead: all five keys **present**; `core`, `skillsCli` and
`extensions` non-empty — the three without which no bundle can be built; `tea`
and `cis` either a tag or the explicit empty string F29 reads as an omission.
The failure AC5 actually guards against — a blanked `extensions`, which only
became possible when 39.1 gave it meaning — still fails, and a mutant proves it
for each of the three.

### Not done

Nothing is published. `4.0.0-beta.1` stays unpublished; FR281 makes the beta the
PO's call, and `4.0.0` on `latest` is Story 39.5's, behind 36.7's GO-39.5 and the
upstream GA tag.

### Test results

| File | Result |
|---|---|
| `test/package-files-allowlist.test.js` | 9 checks, green (incl. the staging-directory mutant, which re-packs) |
| `test/package-version-line.test.js` | 5 checks, green |
| `test/package-bmadref-complete.test.js` | 6 checks, green |
| `test/package-publish-tag.test.js` | 8 checks, green (not in the story's file list; AC6 deserved a standing fence, not only a one-time dry run) |
| `test/package-pack-stable.test.js` | 4 checks, green |
| `test/release-gate-epic-31.test.js` | 43 passed, 0 failed, after the four counter bumps |
| `test/knowledge-atlas-packaging.test.js`, `test/plugin-manifests.test.js`, `test/project-layout-artifact-routing.test.js` | green — the other readers of `files` |
| `test/migration-validation.test.js` | 3 failures, **pre-existing**: identical on clean `main` (skill-folder count drift) |
| `test/release-gate-epic-36.test.js` | fails locally for want of a built `bundle/`; it is a CI-only gate and passes there |

The five new files add ~75 s to the chain: four `npm pack --dry-run` runs at
~18 s each. That is the price of measuring the real thing instead of modelling
it, and it is paid once per chain run rather than per assertion.
