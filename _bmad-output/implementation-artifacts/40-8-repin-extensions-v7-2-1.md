# Story 40.8 — Re-pin `ma-bmad-extensions` to BMAD v7.2.1 and write the L3 `required_skills` version

Status: done
Blocked on: none. (Appended to Epic 40 after its gate closed; the 40.5 gate record carries the pointer, see Context.) Runs in parallel with 40.9. 39.9 is blocked on this story.
Wave: 5 (Epic 40; 40.8 ∥ 40.9)

**FR:** FR280, FR281, FR302 (every module declares the `bmad` required skill), **NFR:** NFR84 (each module installs alone and reports `current`), NFR86 (one shared version line; this story does **not** move it). **Decisions:** **P5-14** (re-pin to BMAD v7.2.1 before GA; P5-14.1, P5-14.2, P5-14.4) and **P5-15** (the L3 `required_skills` version is `7.2.1`; P5-15.1, P5-15.3, P5-15.5). **Source:** `_bmad-output/planning-artifacts/sprint-change-proposal-2026-12-13.md` §1.2, §2.2, §3.1, §3.2, §3.5 (constraints 1 and 5), §4.3 (Epic 40 entry). The trigger is Story 36.7's AC7 STOP, blocking items 1, 3 and 5.

## Story

As the **ma-agents release owner**,
I want the extension repository pinned to BMAD `v7.2.1` and all four module records declaring `bmad` `7.2.1`,
so that the bundled core is the commit the user's own `setup.py --status` already points at, and no module of ours is installed beside a core older than the one it was built against.

## Context

Upstream tagged `v7.2.1` = `5b9138e610fb5f9d16e302b4be3f5f031f440864` on 2026-12-07, after P5-13 pinned `v7.2.0` = `c978bf8542c3f13f734dc70356266d40514c3a94`. Online, our own bundled `setup.py --status` reports `core-tools` and `method` as `newer-available 7.2.1` with `"next": "npx skills update"` (36.7 AC7 (a)); following that advice moves an installed core away from the commit the bundle was qualified against. The PO decided on 2026-12-13 to re-pin rather than ship on `7.2.0` and document the gap (P5-14.1). `v7.2.0` is not preserved by any ref, as P5-13.1 declined to preserve `e734d3a`.

Two edits make up this story, and they are coupled:

1. **The pin.** `BMAD_CORE` in `.github/workflows/ci.yml` (line 18) and the `PIN` constant of `tools/test_pin.py` (line 49) both read `c978bf8542c3f13f734dc70356266d40514c3a94` and move to `5b9138e610fb5f9d16e302b4be3f5f031f440864`. `tools/test_pin.py` also fences the **old** pin `e734d3a` out of the tree, so the story has to decide whether `OLD_PIN` becomes `c978bf85`, and re-read the grouped-layout assertions.
2. **The L3 version.** All four `skills/bmod-*/bmod.toml` records still declare `{ skill = "bmad", version = "6.13.0", … }` — 40.6 repointed the *sources* and left the version. They move to `7.2.1`: the version of the core module (`bmod-core-tools`' own `[bmod] version`) in the pinned tree, which is the field `setup.py` actually compares our minimum against (`unmet_entries` records it as `"minimum"`; `requirement_check` resolves the installed side through `skill_module_version`). **This is a knowing departure from upstream's convention**, not an application of P5-11.2: upstream's `bmod-method` declares a floor, `bmad` `7.0.0`, at both `v7.2.0` and `v7.2.1`. Our constraint is therefore strictly tighter — a project whose `core-tools` is anywhere in `7.0.x`–`7.2.0` satisfies upstream and is refused (`outdated`) by all four of our modules — and **every future re-pin must move all four records again** (P5-15.3). Both consequences are recorded in P5-15 so the choice can be revisited on evidence.

**Why the two edits land together (P5-15.5, proposal §3.5 constraint 5).** The extensions CI installs the modules into a tree checked out at `BMAD_CORE`, and `setup.py` compares the declared number against **that tree's** `bmod-core-tools` version. Records at `7.2.1` over a `c978bf85` (`7.2.0`) tree make every module report `outdated` and turn the whole extensions CI red; a pin moved without the records leaves the records understating it. So the record edit and the `BMAD_CORE` move are **one commit**.

**What `v7.2.1` changes, measured in the proposal (§2.2).** `git diff c978bf85 5b9138e6 -- skills/` is 12 files: the `version` line of five `bmod.toml`; `skills/core-tools/bmad/scripts/setup.py` (239 lines; install staging reworked, `create_junction` and `publish_dir_mode` removed, `build_beside`, `stage` and `stored_module_answers` added); `skills/method/bmod-method/scripts/tickets.py` (46 lines; `top_level_containers()` added, `active_initiative` split); `migrate_v6.py` and `knowledge.py` (78 and 54 lines); and three text files. **No skill was added, renamed or removed and neither `retired.toml` changed**, so the nine-slot bind table of P5-13.2 does not move and the 36.4 contract test is expected to pass with no fixture change. Re-measuring `setup.py` is Story 39.10's job, not this story's.

**Downstream consequence, recorded here and not acted on.** `tickets.py` gained `top_level_containers()` at `v7.2.1`, returning top-level `program-*`, `initiative-*` and `epic-*`. Story **37.7** (backlog) reads its container/leaf type sets from the pinned tree, so its source tree moves to `v7.2.1`, and **37.7 and 37.8 re-base onto `v7.2.1` after this story** (P5-14.4; PO answer Q3). The new extensions tag does not wait for them; they get a later `bmadRef.extensions` move after `4.0.0`. This story edits neither file.

**The 40.5 gate record.** Epic 40's release gate (`epic-runs/epic-40/40-5-release-gate.md`) ran at `v7.2.0` and closed on a PO waiver of AC1 on 2026-12-12. Appending 40.8 and 40.9 means its PASS describes Epic 40 as it stood at `v7.2.0`. The PO's condition for appending is a dated pointer at the end of that record; it is added by the docs change that creates this story, and this story does not touch the record.

## Acceptance Criteria

1. **The pin is `v7.2.1` in every place the extension repository holds it.** `BMAD_CORE` in `.github/workflows/ci.yml` and `PIN` in `tools/test_pin.py` both equal `5b9138e610fb5f9d16e302b4be3f5f031f440864`, and that SHA is `v7.2.1` by `git ls-remote --tags https://github.com/bmad-code-org/BMAD-METHOD v7.2.1` (the peeled `^{}` line, if the tag is annotated). PASS: the two constants and the `ls-remote` output, quoted in the verification record.
2. **No stale pin remains, and the old-pin fence is re-aimed.** `tools/test_pin.py` still fences the previous pin out of the tree: the decision on `OLD_PIN` (it becomes `c978bf85`, or the fence is widened to hold both `c978bf85` and `e734d3a`) is recorded with its reason, and a search of the repository for `c978bf85` finds only that fence and history. A mutant that puts the old SHA back into `ci.yml` goes red. PASS: the grep, and the mutant.
3. **All four records declare `bmad` `7.2.1`, identically.** Each of the four `skills/bmod-*/bmod.toml` has `required_skills = [{ skill = "bmad", version = "7.2.1", source = "github:bmad-code-org/BMAD-METHOD/skills/core-tools" }, …]`, with no other `required_skills` entry changed. PASS: the four records read back, and the diff of each is that one version string.
4. **The record edit and the `BMAD_CORE` move are in the same commit (P5-15.5).** The commit that changes `BMAD_CORE` is the commit that changes the four records' `required_skills` version, and no commit on the PR's branch contains one without the other, so every commit is individually green. PASS: `git log --stat` over the PR branch, with the two edits in one commit; and CI green on that commit **before** any squash, not only on the merge.
5. **The four records cannot drift apart.** `tools/` gains a check that the `bmad` `required_skills` version is identical across all four `bmod.toml` records and fails when it is not, wired into `ci.yml`. A mutant that changes one record goes red. PASS: the check, and the mutant.
6. **The shared record `version` line is NOT touched here.** The `[bmod] version` line of each record is unchanged by this story; the `4.0.0-beta.2` bump belongs to the tag cut (Story 39.9, NFR86, P5-14.3). PASS: the diff of each record touches only the `required_skills` version.
7. **The grouped-layout assertions are re-read, not assumed.** The assertions of `tools/bmad_tree.py` and every tool that reads the grouped layout `skills/<module>/<skill>/` are re-read against the `v7.2.1` tree, and the result is recorded. The 36.4 contract test (`resolve_customization.py --check` validation of the bind output, P5-13.4) is run at `v7.2.1`; the expectation is green with no fixture change, because the bind table does not move (P5-14.2). If a fixture does need to change, the verification record says which and why. PASS: the recorded reading and the contract-test result.
8. **The whole extensions CI is green on `v7.2.1`.** Every job of `.github/workflows/ci.yml` passes with `BMAD_CORE` at `5b9138e6`, the per-module NFR84 install gates included, and no module reports `outdated` against the pinned tree. PASS: the CI run URL and the job list. (`SKILLS_CLI` is deliberately not touched; that is Story 40.9.)
9. **The README states the new pin.** `README.md` of the extension repository names `v7.2.1` (`5b9138e6`) as the pinned core and says that the `required_skills` version tracks the pinned core module's version, so a re-pin moves all four records. PASS: the README text; no `c978bf85` in it.
10. **No `done` story and no downstream story is edited.** `git diff` over `37-7-*.md`, `37-8-*.md`, every `done` story and `epic-runs/epic-40/40-5-release-gate.md` is empty in the delivering change. PASS: the empty diff.

## Tasks / Subtasks

- [ ] T1 Read Decisions P5-14 and P5-15, proposal §2.2, §3.2 and §3.5, `ci.yml:18`, `tools/test_pin.py`, `tools/bmad_tree.py`, and the four `skills/bmod-*/bmod.toml`
- [ ] T2 Confirm `v7.2.1` = `5b9138e6…` by `git ls-remote --tags` (AC1)
- [ ] T3 In **one commit**: move `BMAD_CORE` and `PIN`, re-aim the old-pin fence, and write `7.2.1` into all four records (AC1–AC4)
- [ ] T4 The record-drift check in `tools/`, wired into CI, with its mutant (AC5)
- [ ] T5 Re-read the grouped-layout assertions and run the contract test at `v7.2.1` (AC7)
- [ ] T6 README (AC9)
- [ ] T7 Full CI green on every commit of the branch (AC4, AC8); tracker row; this file; PR

## Dev Notes

- **D1 One commit, and why it is not negotiable.** Writing `bmad = "7.2.1"` while `BMAD_CORE` is still `c978bf85` makes every module report `outdated` against a `7.2.0` tree and turns CI red. Moving `BMAD_CORE` first is harmless to CI but leaves a window where the records understate the pin. Do not split it, and do not rely on a squash to hide a red intermediate commit (AC4).
- **D2 The number is the pinned core module's version, not upstream's floor.** Do not "fix" it to `7.0.0`. The tightness and the re-pin coupling are the PO's knowing choice (P5-15.1, reaffirmed 2026-12-13); the option table of P5-15.4 is there for a later revisit. The bare `required_skills = ["bmad"]` form is considered and rejected.
- **D3 The record `version` line is a different number.** `[bmod] version` is the shared NFR86 line and moves at 39.9; the `required_skills` `version` is the core module's. Do not conflate them in the check of AC5.
- **D4 Do not re-measure the installer here.** `setup.py` changed by 239 lines at `v7.2.1`, on the Windows install path in particular. That is Story 39.10's measurement. This story only has to keep the extensions CI green.
- **D5 `v7.2.2` and later.** The pin freezes at the tag 39.10 measures (P5-14.5). A later upstream tag is post-GA work and does not re-open this story.

## Testing

In `ma-bmad-extensions`:

- `tools/test_pin.py` at the new `PIN`, with the re-aimed old-pin fence and a mutant that restores the old SHA (AC1, AC2).
- The new record-drift check with a one-record mutant (AC3, AC5).
- The existing grouped-layout tools and the 36.4 contract test run at `v7.2.1` (AC7).
- The whole CI workflow (AC8).

## Out of scope

- The shared `version` line, the `v4.0.0-beta.2` tag, `bmadRef` in `ma-agents` and the bundle rebuild (39.9).
- The Skills CLI drift, `SKILLS_CLI` `1.7.6` against `bmadRef.skillsCli` `1.10.1` (40.9).
- Re-measuring `setup.py`, the adopt runs and the platform checks (39.10).
- Any change to the nine-slot bind table, the slot texts, the Jira store or the config questions.
- Stories 37.7 and 37.8, and every `done` story; the PRD and architecture edits of the sprint change proposal.

## Verification record

Delivered 2026-12-13 in `ma-bmad-extensions` PR #21, squash-merged as `a13df3a`. Implemented by a background agent; every figure below was re-verified independently in the parent session before the merge, not taken on report.

| AC | Verdict | Evidence |
|---|---|---|
| 1 the pin moves everywhere | PASS | `git ls-remote --tags … 'v7.2.1*'` gives tag object `1ef2d16b`, peeling to `5b9138e610fb5f9d16e302b4be3f5f031f440864`. `ci.yml` `BMAD_CORE` and `tools/test_pin.py` `PIN` are both that SHA. |
| 2 the fence is re-aimed | PASS | `grep -rn c978bf85 .` over the repository: no match. See the `OLD_PIN` decision below. |
| 3 the four records at `7.2.1` | PASS | One changed line per record, `version = "6.13.0"` → `"7.2.1"` in the `bmad` `required_skills` entry; `test_pin.py` `record-version`. |
| 4 one commit | PASS | `git log --stat` on the branch: a single commit `95d3f52` carrying `ci.yml` and the four records together. CI green on that commit (runs `49039964787`, `49040056247`) **before** the squash. |
| 5 drift check | PASS | New `record-version` and `core-version` checks, 8 added mutants. |
| 6 `[bmod] version` untouched | PASS | Still `4.0.0-beta.1` in all four (Story 39.9 moves that line). A mutant proves the two fields are not conflated. |
| 7 the grouped layout re-read | PASS | `git diff --name-status c978bf85 5b9138e6 -- skills/` is exactly the 12 files P5-14.2 names, all `M`; no `customize.toml` and no `retired.toml` in the delta, so the nine-slot bind table, `bmad_tree.HOME`, `MODULES` and `REMOVED` all still hold and no fixture moved. `validate_customize.py --render` at v7.2.1: `OK: 73 member file(s), 0 finding(s)`. |
| 8 CI green | PASS | `gates` and `offline` on both the push and the PR; both install gates report `current,ahead`, no module `outdated`. |
| 9 README | PASS | Names v7.2.1 / `5b9138e6` and the re-pin coupling; no `c978bf85`. |
| 10 no story edits | PASS | The change is confined to `ma-bmad-extensions`. |

**The `OLD_PIN` decision: the fence holds BOTH superseded SHAs.** `OLD_PIN` became an append-only `OLD_PINS` tuple. Re-aiming a single constant at `c978bf85` would have left `e734d3a` unguarded with nothing noticing — the silent un-fencing this project has hit three times (Story 40.4's stale anchor, 39.7's m8, 39.8's m11). Two consequences were handled rather than exempted: the two dated Story 40.7 provenance rows in `jira-onprem-verbs.md` now read `BMAD v7.2.0` without the SHA (the tag dates the measurement just as well, so **no exemption was needed** and AC2's literal grep holds), and the fence's scope now includes root `README.md`, which was outside it. An exemption naming a vanished path, or a pin that is not fenced, is now itself a failure.

**Mutants, run in the parent session:** `uv run tools/test_pin.py --mutants` → **8 checks, 42 of 42 mutants red** (was 7 checks / 26 mutants; 16 added). Without `--tree` the new `core-version` check reports NOT RUN and exits 1 rather than passing silently; CI supplies the checkout it already fetches, so `REQUIRED_BMAD` is read from the pinned tree's `bmod-core-tools` and cannot drift from `PIN`.

**Carried forward, pre-existing from Story 40.6 and out of scope** (listed in the PR): three `slot-set` mutants are red for the same reason, so `check_slot_set`'s `REMOVED`, `on_complete` and `dupes` branches are never a sole cause; its final `!= 6` branch is unreachable; `"references"` in `FENCED` matches no top-level directory; a SHA prefix of six or fewer hex digits escapes the old-pin fence.
