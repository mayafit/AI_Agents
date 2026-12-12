# Story 39.9 — Move the target and cut the extensions tag: `bmadRef` to `v7.2.1` and `v4.0.0-beta.2`, the version line, the bundle

Status: backlog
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

Not started.
