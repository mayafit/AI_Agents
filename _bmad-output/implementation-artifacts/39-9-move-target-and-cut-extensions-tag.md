# Story 39.9 — Move the target and cut the extensions tag: `bmadRef` to `v7.2.1` and `v4.0.0-beta.2`, the version line, the bundle

Status: done
Blocked on: 40.8 (merged to `ma-bmad-extensions` `main`). 40.9 should be merged before 39.10 begins, not before this story.
Wave: 5 (Epic 39; after 40.8, before 39.10)

**FR:** FR280 (one target commit in `bmadRef.core`), FR281 (a `4.0.0` on `latest` needs a recorded gate pass; this story releases nothing), FR299 (bundle contents and manifest), FR302. **NFR:** NFR84 (`setup.py --status` reads the record version from extensions `main` and must report `current`), NFR86 (every `bmod.toml` carries the same version as `package.json`; the installer bundles one extensions tag, `bmadRef.extensions`). **Decisions:** **P5-14** (P5-14.1 the pin, P5-14.3 the tag and the shared version bump, P5-14.5 the freeze), **P5-15** (P5-15.3(b): a re-pin moves the records; their first move is 40.8). **Source:** `_bmad-output/planning-artifacts/sprint-change-proposal-2026-12-13.md` §2.3, §2.4, §3.3 row 2, §3.5 (constraints 1–3), §4.3 (Epic 39 entry).

## Story

As the **ma-agents release owner**,
I want `bmadRef.core` and `bmadRef.extensions` to name the tags the qualification will actually run on, with the bundle rebuilt from them and its manifest re-recorded,
so that the artifact Story 39.5 gates is the one that carries Epic 40 and the `v7.2.1` pin, and the bundled extension tree is not 19 commits behind `ma-bmad-extensions` `main`.

## Context

**The extensions tag is further behind than "written for the old pin" (proposal §2.3).** `bmadRef.extensions` is `v4.0.0-beta.1` = `15021a1`, the tag Story 37.6 cut. `git log v4.0.0-beta.1..main` in `ma-bmad-extensions` is **19 commits**: all six Epic 38 stories, Story 39.6 and all seven Epic 40 stories. The bundled extension tree therefore contains no Epic 38, no 39.6 and no Epic 40 work at all — the MCP-only Jira store, the retired Confluence engine, the conditional bind, the five config questions and the `v7.2.0` re-pin itself are invisible to an installed project until the tag moves. (After 40.8 and, if merged, 40.9, the count is larger.)

**NFR86 makes the tag move a version-line bump (§2.4).** Every `bmod.toml` record carries the same version as `ma-agents` `package.json`. Moving `bmadRef.extensions` to a new tag therefore requires the four records' `[bmod] version` **and** `package.json` `version` to move together, to `4.0.0-beta.2`. `DEVELOPMENT.md`'s release checklist says so ("`package.json` `version` and `bmadRef.extensions` agree (NFR86)"), asserted by `test/package-version-line.test.js`.

**Order, with its reasons (§3.5).**

1. **40.8 before this story.** The tag cut here must already contain the re-pin and the four `required_skills` records at `7.2.1`, or the bundle would carry extension records built against `v7.2.0` while `bmadRef.core` is `v7.2.1` — the mismatch 36.7 blocking item 1 names.
2. **The version bump reaches extensions `main` before the tag is cut.** `setup.py --status` reads the records from the extension repository's `main` (37.6 D3). A tag ahead of `main` reports `newer-available` and fails NFR84's `current` rule.
3. **This story before 39.10.** There is nothing to re-measure until the pin and the tag have both moved; 36.7 AC3's manifest hashes and file counts are all `v7.2.0` and must be re-recorded against the new bundle.

**The L3 record version is a different number.** The `[bmod] version` line bumped here is the shared NFR86 line. The `required_skills` `bmad` version (`7.2.1`) was written by 40.8 and is not touched here.

**The pin and the freeze.** `bmadRef.core` moves to `5b9138e610fb5f9d16e302b4be3f5f031f440864` (`v7.2.1`). Under P5-14.5 the pin freezes at the tag Story 39.10 measures; a later upstream tag is post-GA work and does not re-open this story.

## Acceptance Criteria

1. **The version line moves in five files and reaches extensions `main` first.** The `[bmod] version` of all four `ma-bmad-extensions` `skills/bmod-*/bmod.toml` records and `ma-agents` `package.json` `version` are `4.0.0-beta.2`, and the extension change is **merged to extensions `main` before the tag is cut** (NFR84, 37.6 D3). PASS: the five values read back; the merge commit on `main`; and the tag commit shown to be at or after it.
2. **The tag `v4.0.0-beta.2` is cut on that commit.** The tag is cut in the form 37.6 cut `v4.0.0-beta.1`, on the extensions `main` commit that carries the bump, the 40.8 re-pin and the four `7.2.1` records. PASS: `git ls-remote --tags` for the tag and its SHA; `git merge-base --is-ancestor` of 40.8's merge commit and of the bump commit against the tag; the tag's tree read to confirm it contains the Epic 38, Epic 39.6 and Epic 40 work absent from `v4.0.0-beta.1` (`15021a1`).
3. **`bmadRef` moves.** `package.json` `bmadRef.core` is `5b9138e610fb5f9d16e302b4be3f5f031f440864` and `bmadRef.extensions` is `v4.0.0-beta.2`, and `package.json` `version` equals the tag. PASS: the values read back, and `ls-remote` for `v7.2.1` against the SHA.
4. **`skillsCli`, `tea` and `cis` are re-picked at the new pin.** As 36.7 AC3 did, each is re-picked (the latest `skills` on npm for `skillsCli`; `tea` and `cis` at the versions the `v7.2.1` tree's manifest and module data name) and the result recorded even when the value is unchanged. If 40.9 has merged, the `skillsCli` value equals `ci.yml` `SKILLS_CLI` in `ma-bmad-extensions`. PASS: the three values, each with its source.
5. **The bundle is rebuilt on both platforms and its manifest is re-recorded.** `bundle build` is run for linux-x64 and win-x64 at the new `bmadRef`, and the manifest hashes (the Skills CLI tree's SHA-256 included) and file counts are recorded beside 36.7 AC3's `v7.2.0` figures, with each change explained or marked unexplained. The bundle contains the extension tree whole and byte-identical to `git archive` of `v4.0.0-beta.2` (the 39.1 rule). PASS: the manifest figures, the comparison with `git archive`, and the old figures for contrast.
6. **The version-line and package-contents tests stay green.** `test/package-version-line.test.js` (NFR86) and the `files` allowlist test of Story 39.4 pass, and so does the rest of the `ma-agents` suite that was green before the change. PASS: the test run. (The pre-existing stale-skill-count halt of `npm test` is a known issue and is reported as such, not as a result of this story.)
7. **The documents say what moved.** `CHANGELOG.md` records that the bundled extension tree moves from the 37.6 tag `v4.0.0-beta.1` to a tag carrying Epics 38–40, and the pin from `v7.2.0` to `v7.2.1`; `docs/on-prem-runtime.md`'s wheelhouse-rebuild note is re-dated; `DEVELOPMENT.md`'s re-pin checklist gains the line that **a move of `bmadRef.core` moves all four records' `required_skills` `bmad` version** (P5-15.3(b)), beside the existing NFR86 line. PASS: the three diffs.
8. **Nothing is published and no verdict is issued.** The story runs no `npm publish`, sets no dist-tag, and leaves 39.5 and 36.7 as they are. `scripts/release-fence.js` is unchanged. PASS: no publish in the record; `git diff` over those files is empty.
9. **No `done` story is edited.** PASS: the empty diff over every `done` story file.

## Tasks / Subtasks

- [ ] T1 Read Decision P5-14 (P5-14.3, P5-14.5), proposal §2.3, §2.4 and §3.5, `DEVELOPMENT.md` release checklist, `test/package-version-line.test.js`, and 36.7 AC3's figures in `epic-runs/epic-36/36-7-ga-regate.md`
- [ ] T2 Confirm 40.8 is merged to extensions `main`; confirm `v7.2.1` = `5b9138e6…` by `ls-remote` (AC3)
- [ ] T3 In `ma-bmad-extensions`: bump the four records' `[bmod] version` to `4.0.0-beta.2`; merge to `main` (AC1)
- [ ] T4 Cut `v4.0.0-beta.2` on that commit; verify tag contents (AC2)
- [ ] T5 In `ma-agents`: `package.json` `version`, `bmadRef.core`, `bmadRef.extensions`; re-pick `skillsCli`, `tea`, `cis` (AC1, AC3, AC4)
- [ ] T6 Rebuild the bundle on both platforms; re-record the manifest (AC5)
- [ ] T7 Tests (AC6); `CHANGELOG.md`, `docs/on-prem-runtime.md`, `DEVELOPMENT.md` (AC7)
- [ ] T8 Tracker row; this file; PR

## Dev Notes

- **D1 Cross-repo, and the order is the test.** Like 40.4, this story spans both repositories. Merge the extensions bump to `main` first, then cut the tag, then change `ma-agents`; the reverse order makes `setup.py --status` report `newer-available` against a tag ahead of `main`.
- **D2 Do not move `required_skills`.** The `7.2.1` number was written by 40.8, in the same commit as `BMAD_CORE`. Moving `bmadRef.core` here without it would be the P5-15.3(b) failure; if 40.8 has not landed, stop.
- **D3 37.7 and 37.8 do not gate this tag.** They are backlog Atlas work and re-base onto `v7.2.1` after 40.8; they get a later `bmadRef.extensions` move after `4.0.0` (PO answer Q3).
- **D4 `4.0.0-beta.2` is not a publication decision.** A beta on dist-tag `beta` remains the PO's decision per beta (39.4); this story prepares the artifact only.
- **D5 Re-recorded figures are the next story's baseline.** 39.10 and 39.5 read the manifest figures recorded here; state the build conditions (platform, Node, uv) with them.

## Testing

- `test/package-version-line.test.js` and the `files` allowlist test (AC6).
- The bundle manifest verification that `install` performs before it writes anything (39.1) run on both platforms' bundles.
- The `git archive` byte comparison of the bundled extension tree against `v4.0.0-beta.2` (AC5).

## Out of scope

- The re-pin and the L3 records in the extension repository (40.8); the Skills CLI drift (40.9).
- Re-measuring the installer, adopt and platform behaviour at the new pin (39.10); the release gate and `4.0.0` on `latest` (39.5).
- Publishing any beta; any change to `scripts/release-fence.js`.
- Stories 37.7 and 37.8 and their later `bmadRef.extensions` move.
- Module content (it lives in `ma-bmad-extensions`).

## Verification record

Measured 2026-12-13. Two repositories, in the order AC1 requires. Merged as `ma-agents` PR #216 (`a5e3090`), full CI green.

### AC1 — the version line, and the order

The `[bmod] version` of all four `ma-bmad-extensions` `skills/bmod-*/bmod.toml` records and `ma-agents` `package.json` `version` read `4.0.0-beta.2`.

The extension bump merged **before** the tag was cut: `ma-bmad-extensions` PR #23, squash-merged to `main` as `82ee46b`; the tag was then cut on that same commit. `setup.py --status` reads the records from `main`, so a tag ahead of `main` would report `newer-available` and fail NFR84's `current` rule (37.6 D3).

Two things were deliberately **not** moved, and both are recorded in the PR: `required_skills` `bmad = "7.2.1"`, written by 40.8 in the same commit as `BMAD_CORE` (P5-15.3(b)); and `migration-2.toml` `from = "4.0.0-beta.1"`, which names the version a project is migrated *from* — bumping it would stop offering the migration to the beta.1 projects that need it. `tools/test_pin.py`'s "the shared `[bmod] version` mistaken for the required version" mutant names the current shared version, so it moved with the line; left at `4.0.0-beta.1` it would have been testing against a version no record carries.

**No red window between the merge and the tag:** the tag-install CI step takes its default tag from the records' own version (`install_test.py --tag` defaults to `v<records' version>`), so it stayed skipped on `main` until `v4.0.0-beta.2` existed, rather than installing a stale tag and reporting `newer-available`.

### AC2 — the tag

`git ls-remote --tags origin 'refs/tags/v4.0.0-beta.2*'`: annotated tag object `af82ebb0`, peeling (`^{}`) to `82ee46bfcdceef959105a947f6bac2c2e5a39aa1` — the bump commit itself. Cut in the 37.6 form (annotated, with a message naming the story).

- `git merge-base --is-ancestor a13df3a v4.0.0-beta.2^{}` → true (40.8's merge commit).
- `git merge-base --is-ancestor 82ee46b v4.0.0-beta.2^{}` → true (the bump commit).
- `git rev-list --count v4.0.0-beta.1..v4.0.0-beta.2^{}` → **22**.

Read from the tag's own tree: `ci.yml` `BMAD_CORE: 5b9138e6…864`, `SKILLS_CLI: 1.10.1`, `bmod-ma-ops/bmod.toml` `version = "4.0.0-beta.2"` and `{ skill = "bmad", version = "7.2.1" }`.

The 22 commits are every Epic 38 story (38.1–38.6), Story 39.6, every Epic 40 story (40.1–40.7), 40.8, 40.9 and the bump. `v4.0.0-beta.1` (`15021a1`, Story 37.6) carried none of it: until this tag moved, the MCP-only Jira store, the retired Confluence engine, the conditional bind, the five config questions and both re-pins were invisible to an installed project.

### AC3 — `bmadRef`

`package.json`: `bmadRef.core` = `5b9138e610fb5f9d16e302b4be3f5f031f440864`, `bmadRef.extensions` = `v4.0.0-beta.2`, `version` = `4.0.0-beta.2` (equal to the tag, modulo the `v`). `git ls-remote --tags` for `v7.2.1` gives tag object `1ef2d16b`, peeling to that SHA.

### AC4 — `skillsCli`, `tea`, `cis` re-picked

All three re-picked at the new pin; **all three unchanged**, and recorded as AC4 requires even so.

| Key | Value | Source, this run |
|---|---|---|
| `skillsCli` | `1.10.1` | `npm view skills dist-tags` → `latest: 1.10.1` (`snapshot: 1.5.23-snapshot.2`). Equals `ci.yml` `SKILLS_CLI` in `ma-bmad-extensions`, as AC4 requires now that 40.9 has merged. |
| `tea` | `v4.10.3` | `gh api repos/bmad-code-org/bmad-method-test-architecture-enterprise/tags` → `v4.10.3` is still the latest tag. Its `required_skills` floor `bmad >= 7.0.2` is satisfied by `7.2.1`. |
| `cis` | `""` | `gh api …/bmad-module-creative-intelligence-suite/tags` → latest is still `v0.3.2`; no tag carries a v7 module record. FALLBACK stays; the bundle records cis as omitted with that reason. |

### AC5 — the bundles

Built on Node 24.15.0 (host) / Node 22.24.0 (container), uv 0.13.8, CPython 3.11.18 (`python-build-standalone` 20261110).

| Build | 36.7 at `v7.2.0` | **This story at `v7.2.1`** | Δ |
|---|---|---|---|
| `--skip-runtime` | 1955 files, manifest `ea29f458…` | **1987 files, manifest `17d0e141…`** | +32 |
| win-x64 (host) | 6025 files, manifest `4c41fd91…` | **6057 files, manifest `6e262526…`** | +32 |
| linux-x64 (container, Docker volume) | 6917 files | **6949 files, manifest `19bf91d2…`** | +32 |

**The +32 is explained and is the same 32 in all three builds**: it is the extension tree growing from the `v4.0.0-beta.1` snapshot to `v4.0.0-beta.2` (Epics 38, 39.6 and 40). Nothing else moved: the runtime artefact counts, the Skills CLI tree and the core snapshot are otherwise unchanged. No figure is left unexplained.

linux-x64 is built in a container on a Docker volume for the reason 36.7 records: the Windows host cannot unpack CPython's symlinks (`tar` fails on `share/terminfo/…`). Both bundles verified: `bundle verify` → "6057 files match manifest.json" and "6949 files match manifest.json".

Read from the new manifest: `skillsCli.treeSha256` = `65cf6f4792a2eede010f07b6731dae755335d9c686853fca19c41cfce0f81d30`, 8 vendored dependencies (`nostics@1.4.0` included), `enginesNode >=22.20.0`; `bmadSkill` = `bmad-method/skills/core-tools/bmad/SKILL.md`; **`bmodMethod` = `skills/method/bmod-method/bmod.toml`, version `7.2.1`** (36.7 read `7.2.0` — this is the re-pin showing up in the artefact); `bmadRequiredSkillsSource` = `github:bmad-code-org/BMAD-METHOD/skills/core-tools`.

**The 39.1 rule (byte-identical):** `git archive v4.0.0-beta.2 | tar -x` compared with `bundle/ma-bmad-extensions` by `diff -r` → **no differences, 500 files on each side**.

### AC6 — the tests

Every test file of the `npm test` chain was run **individually** on the branch and on a clean `main` worktree with the same bundle copied in, because `npm test` is an `&&` chain and halts at the first failure. 139 files each.

- **Branch: 123 pass, 16 fail. Base (`main`): 122 pass, 17 fail.**
- **14 failures are common to both trees** and are the known environment set (no `uv`/`BMAD_V7_TREE` for the v7 contract tests, the sandbox refusing local-path git clones, the locally installed `bmad-method` 6.9.0 against the 6.10.0 pin, `git merge-base` against a branch no worktree has): `bmad-version-bump`, `build-plugin`, `custom-marketplace-registry`, `custom-marketplace-surface-drift`, `customize-contract-v7`, `knowledge-atlas-render`, `knowledge-atlas-smoke`, `migration-validation`, `project-layout-artifact-routing`, `project-layout-confluence-publish-hook`, `project-layout-staleness-guard`, `release-gate-epic-36`, `staging-6-10-0-regression`, `v68-pluginresolver-enumeration-passthrough`.
- **Base-only failures (3)** are artefacts of the comparison itself, not of `main`: `package-version-line` and `bundle-snapshot` fail on `main` because the bundle copied in was built at the NEW refs while `main`'s `package.json` still names the old ones; `yes-flag` is the first file in the chain and did not reproduce on a direct run.
- **Branch-only failures (2), both chased down:**
  - `knowledge-atlas-packaging` — **does not reproduce.** Run directly on the branch: 23 passed, 0 failed. It shells out to `npm pack --dry-run`, and the sweep had two of those running; transient.
  - `adoption-block-protection` — **a real consequence of the re-pin, and fixed.** See below.

`test/package-version-line.test.js` (NFR86) and `test/package-files-allowlist.test.js` (the Story 39.4 `files` allowlist) both pass on the branch; the allowlist records `entries=1784 packed=8230115 bytes unpacked=31253576 bytes`.

**The pre-existing `npm test` halt is reported as such, not as a result of this story.** The chain stops at `test/staging-6-10-0-regression.test.js` with `'6.9.0' !== '6.10.0'` — the locally installed `bmad-method` against the pinned version. It halts at the same file on `main`.

#### Two stale fences found by this story

Both are the failure class this project has now hit five times (40.4's stale anchor, 39.7's m8, 39.8's m11, and these two): a check that silently stops checking.

1. **`test/package-version-line.test.js` — a mutant that had gone inert.** Its MUTANT case bumped the version to the *literal* `4.0.0-beta.2` and asserted the version line then disagreed. The moment the real version reached `4.0.0-beta.2` — this story — the mutant "bumped" to the value already in place, both sides still agreed, and **the check passed while testing nothing**. Fixed by deriving the bumped value from the current version (`bumpOne()`, last run of digits + 1) and asserting it actually moved, so it can never go stale again. This is why the literal was caught at all: the check went red before it went inert.
2. **`test/adoption-block-protection.test.js` — the committed upstream snapshot.** Story 39.7 committed `test/fixtures/adoption-block-protection/bmad-project-context-listing.json` recorded at `c978bf85` (v7.2.0); the assertion compares `listing.commit` with `package.json` `bmadRef.core` and says in terms *"re-record it from the new pin rather than editing this assertion"*. Re-recorded from `5b9138e6` via `gh api .../contents/skills/method/bmad-project-context?ref=5b9138e6…`. **Every blob sha is identical at the two commits** — `SKILL.md` `24a54666`, `bmod.toml` `7f308032`, `customize.toml` `bc9fe78a`, the `help` `389de832` and `references` `d2899ead` trees, `best-practices.md` `fa8745ea`, `template.md` `f83ed82b` — so upstream did not touch this skill between v7.2.0 and v7.2.1 and the committed `customize.toml` copy did not change. Only `commit` and `recorded` moved; the fixture README records the re-recording and why the assertion must not be relaxed. The suite is **51 passed, 0 failed** after it.

`test/bundle-extensions-at-tag.test.js` asserts the bundled tag as a literal. That one is a **deliberate** tripwire — moving the bundled extension tree is a release decision — so it was moved to `v4.0.0-beta.2` and a comment now says why it is a literal and not derived. Making it self-deriving would have quietly deleted a fence.

#### One more change the bump forces

`lib/bmad-extension-plugin/.claude-plugin/marketplace.json` carries the version, so `npm run build:plugin` was re-run and the regenerated file is in this change. Without it the "Bundle Drift Guard" CI job fails.

### AC7 — the documents

- `CHANGELOG.md`: **Target** now names `v7.2.1` / `5b9138e6…`, the re-pin from `v7.2.0`, the three re-picked keys and the P5-14.5 freeze. **Version** now names `4.0.0-beta.2` and says in terms that it is not a publication decision. The "extension modules are still on the preview pin" limitation is struck through and resolved, with the 22-commit span named. The "online update check reports a newer upstream" limitation is **not** claimed fixed: it is marked as standing until Story 39.10 re-measures it, because this story did not measure it.
- `docs/on-prem-runtime.md`: the wheelhouse/runtime note is re-dated to 2026-12-13 at `v7.2.1` with the bundle figures, and states explicitly that **the activation timings and error messages below have not been re-measured at this pin** (39.10 does that).
- `DEVELOPMENT.md`: the release checklist gains the P5-15.3(b) line — a move of `bmadRef.core` moves all four records' `required_skills` `bmad` version **in the same commit as `BMAD_CORE`** — with the distinction from the NFR86 line spelled out and `test_pin.py`'s `record-version` / `core-version` named as the fence.

### AC8 — nothing published, no verdict

No `npm publish` was run, no dist-tag set. `git diff` over `scripts/release-fence.js`, `scripts/publish-npm.js`, `_bmad-output/implementation-artifacts/39-5-*.md` and `36-7-ga-re-gate.md` is empty. The `36-7-ga-re-gate` tracker row stays `review`.

### AC9 — no `done` story edited

`git diff main --name-only` touches no story file other than this one and the 40.8 / 40.9 records, which this change moves from `backlog` to `done` with their verification records — they were delivered in this same sprint and were never `done` before. No closed epic's delivered story, and no `done` story file, is in the diff.

### Open / carried forward

- Story 39.10 re-measures what the re-pin touches and states a recommendation; Story 36.7 issues GO-39.5.
- Stories 37.7 and 37.8 re-base onto `v7.2.1` and get a later `bmadRef.extensions` move after `4.0.0` (PO answer Q3). Neither is edited here.
