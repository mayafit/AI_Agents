# Story 39.4 — Package contents: the npm package ships only the installer and the bundle, enforced by a `files` allowlist test; a `4.0.0-beta.N` may publish on dist-tag `beta`

Status: backlog
Blocked on: 39.1, 39.2, 39.3 (the package has to contain a working installer before its contents can be fixed).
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

- [ ] T1 Read FR281, FR299, NFR86, Decision P5-11.2, and the 3.x packing setup (`files`, any `.npmignore`, pack scripts) to find every mechanism currently deciding tarball contents
- [ ] T2 Set `files` to the allowlist including `bundle/` (AC1)
- [ ] T3 The pack allowlist test: full entry-set comparison, with the named negatives (AC2, AC3)
- [ ] T4 `engines.node`, version-line equality against `bmadRef.extensions` (AC4), `bmadRef` completeness (AC5)
- [ ] T5 Release procedure and script with the mandatory dist-tag (AC6)
- [ ] T6 Two-run pack comparison and size recording (AC7)
- [ ] T7 CI step (AC8); tracker rows; this file
- [ ] T8 Commit, push `feat/39-4-package-contents`, self-review, PR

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

Not started. To be filled on implementation, including the recorded tarball entry count and total size.
