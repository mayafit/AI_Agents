# Story 36.7 — GA Re-Gate: re-run the v7 gate on the BMAD v7 GA tag

Status: review
Blocked on: none (GA `v7.2.0` published; 36-6 done). Verdict STOP 2026-12-11, routed to the PO.
Wave: 3 (after GA and after 36.6 PASS; its GO is the precondition for Story 39.5 — FR281)

**FR:** FR281 (GA qualification gate), FR280 (target moved deliberately to the GA commit; verdict per commit), FR282 (offline runtime re-proved), FR290 (bind target table re-read at GA), FR302 (`bmadRef` updated; `required_skills` source tied to `bmadRef.core`). **NFR:** NFR2, NFR50, NFR57, NFR58; NFR87 (36.1 AC9's 3.x upgrade run repeated on the GA tag). **Decisions:** P5-11.5 (target commit and GA gate), P5-11.6 (offline Python runtime).

## Story

As the **ma-agents release owner**,
I want the Epic 36 gate re-run on the BMAD v7 GA tag, with every difference from the preview commit listed and its effect on Epics 37–39 named,
so that the first on-prem release of the 4.x line (39.5) ships against a qualified GA, and nothing that moved between the preview and GA reaches an air-gapped user untested.

## Context

Epic 36 qualifies `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6`, a preview-alpha commit (`docs/start/install-bmad.md:9` at `e734d3a`: "v7 of BMad, which is in preview alpha"). Several 36.1 answers rest on upstream internals that GA may change: `setup.py --module-answers` (internal contract), Sofia store hooks, the `customize.toml` key set per skill, `bmad-project-context`'s adopt flow, and `render_skill.py`'s dependency set. FR281: until 39.5, the 3.x line is the supported on-prem release, and 4.x packages from 39.4 are pre-releases on dist-tag `next`. This story's GO-39.5 opens 39.5, the on-prem release `4.0.0` on dist-tag `latest`. The target moves through 36.3's record and builder (`package.json` `bmadRef`, `ma-agents bundle build`), never by hand-editing the snapshot.

Expected upstream changes between `e734d3a` and GA, visible on upstream `main` (10 commits ahead of the pin on 2026-11-12):
- `3cf35b6` groups `skills/` into one folder per module (`skills/core-tools/`, `skills/method/`, `skills/founder/`, `skills/toolsmith/`), each record declaring `update_source = "github:bmad-code-org/BMAD-METHOD/skills/<module>"`. On that layout the bundle layout (`bundle/bmad-method/`), every `required_skills` source for `bmad`, `bmad-agent-po` and `bmad-build` (FR302: the folder that holds the skill at `bmadRef.core`) and the local-add path `<bundle>/bmad-method` all change; tea `v4.0.1` already declares `github:bmad-code-org/BMAD-METHOD/skills/core-tools`.
- `a867e16` reworks `bmad-facilitate` (generic engine and template customization); the bind target table rows for `bmad-facilitate` (`external_sources`, `external_handoffs`) are re-read from its GA `customize.toml`.
- `c67a00d` adds PyYAML to `memlog.py`'s PEP 723 header; the wheelhouse set already holds `pyyaml`.

## Acceptance Criteria

1. **GA identified.** The GA tag name, its commit and the `skills/bmod-method/bmod.toml` version at that tag are recorded; the tag is confirmed as GA by upstream's release notes or by `docs/start/install-bmad.md` at the tag no longer saying "preview alpha" (quoted).
2. **Preview → GA delta.** A diff of `e734d3a..<GA commit>` restricted to `skills/bmad/scripts/`, `skills/bmad/references/`, every `skills/bmod-*/` record, every `customize.toml`, every `retired.toml`, `skills/bmad-agent-po/config/` and `scripts/`, `skills/bmad-project-context/`, and `docs/reference/module-files.md` is summarised per path in `epic-runs/epic-36/36-7-ga-regate.md`, each change tagged with the 36.1 AC, 36.2 AC or Epic 37–39 story it touches (or "none").
3. **Target moved deliberately.** `package.json` `bmadRef.core` becomes the GA commit, and `skillsCli`, `tea` and `cis` are re-picked per 36.1 AC1 and AC12 at GA (the Skills CLI's `engines.node` floor re-read; `engines.node` follows it); `ma-agents bundle build` rebuilds the snapshot; every 36.3 AC marked "Re-run at GA: yes" holds, and `test/bundle-snapshot.test.js` and `test/release-gate-epic-36.test.js` pass on the new snapshot. The manifest's `bmad` `required_skills` source and the bundle's local-add path are read from the GA snapshot; when the GA tree uses the `skills/<module>/` layout, the record lists every path that changed (bundle layout, `required_skills` sources, local-add path) and the Epic 37–39 stories that absorb it.
4. **36.1 re-run on GA.** Every AC of Story 36.1 marked **Re-run at GA: yes** (AC2–AC14) is re-run against the GA tag with the commands recorded in `epic-runs/epic-36/36-1-gate-findings.md` (with the GA layout's paths); each result is recorded beside its preview result as **same / changed / broken**. AC10's `customize.toml` key matrix is re-read for every bind target, `bmad-facilitate` included, and any row that is no longer `defined` is listed for 38.3. A broken answer on AC2, AC5 (without FALLBACK), AC7 or AC11 is a STOP.
5. **36.2 re-run on GA.** `scripts/build-wheelhouse.py` is re-run on the GA snapshot (dependency set diff recorded), and every 36.2 AC marked "Re-run at GA: yes" is repeated — the five scripts and controls in the CI job from 36.6 AC4 and on Windows (36.2 AC7). `docs/on-prem-runtime.md` is updated if any command changed.
6. **36.4 / 36.5 re-run on GA.** `test/customize-contract-v7.test.js` and `test/instruction-file-coexistence.test.js` pass against the GA snapshot (an assertion that turns red on a GA change is fixed or the change is recorded as a finding — never weakened to pass); 36.5 AC9's two real `adopt` runs are repeated with the GA skill, tool and model recorded.
7. **FR281 verdict — the GO that unblocks 39.5.** `36-7-ga-regate.md` ends in **GO-39.5** (39.5 may start) or **STOP** with the blocking items; a GO also lists the Epic 37–38 stories that must absorb a GA delta before 39.5 starts (from AC2). A STOP is routed to the PO for a re-plan. The PO updates the tracker. Until 39.5, the CHANGELOG / README statement from 36.6 AC8 that the 3.x line is the supported on-prem release stays.
8. **No silent rebase.** The GA re-gate does not edit the 36.1–36.6 story files or their findings; it writes its own record and cites them.

## Tasks / Subtasks

- [x] T1 Identify GA tag + commit (AC1); delta report (AC2) — PR #198
- [x] T2 `bmadRef` update + `bundle build`; snapshot and gate tests green (AC3)
- [ ] T3 Re-run 36.1 AC2–AC14 on GA; re-read the bind table (AC4) — done except AC8's agent activations and AC9 (b), which were not re-run (recorded); needs a PO waiver or a follow-up
- [x] T4 Re-run 36.2 build + offline proof (AC5)
- [x] T5 Re-run 36.4 / 36.5 tests and the two adopt runs (AC6)
- [x] T6 Verdict file with GO-39.5 / STOP (AC7); hand-off

## Dev Notes

- Run the same scratch recipes 36.1 and 36.2 recorded; any command that must change is itself a finding.
- If GA lands while Epic 37 or 38 is in flight, run this story first and feed AC2's delta into the in-flight stories before their release gates.
- A GA that renames `--module-answers` is not a STOP if FR284's fallback (print "ask `bmad` to run `bmad setup <code>`" and the equivalent `uv run --no-cache <bmad>/scripts/setup.py --project-root . --skill <bmad> --module <code>`) is in place; record which.

## Testing

Re-runs of `test/bundle-snapshot.test.js`, `test/release-gate-epic-36.test.js`, `test/customize-contract-v7.test.js`, `test/instruction-file-coexistence.test.js`, `test/wheelhouse-coverage.test.js`, and the 36.6 CI jobs, all on the GA snapshot.

## Out of scope

- The on-prem release itself (39.5).
- Re-planning Epics 37–39 beyond listing the GA deltas they must absorb (a large delta is routed to the PO for a re-plan).

## Verification record

Full record: `epic-runs/epic-36/36-7-ga-regate.md`.

- **GA tag + commit:** `v7.2.0` = `c978bf8542c3f13f734dc70356266d40514c3a94` (P5-13.1). `v7.2.1` (`5b9138e6`) followed on 2026-12-07 and was not re-targeted.
- **Delta summary:**
  - Grouped layout `skills/<module>/<skill>/`.
  - Five planning skills removed, so 7 of 16 P5-11.4 slots have no target; P5-13.2 gives nine slots on six skills.
  - Two new setup questions.
  - New `resolve_customization.py --check`.
  - `required_skills` sources split into `…/core-tools` and `…/method`.
- **AC3:**
  - `bmadRef`: core `c978bf85…`, skillsCli `1.10.1`, tea `v4.10.3`, cis `""` (FALLBACK), extensions unchanged (40.6).
  - Bundle built: host `--skip-runtime`, win-x64 and linux-x64.
  - `bundle-snapshot` 19/19, `release-gate-epic-36` 17/17. Tests now read paths from the manifest; nothing was loosened.
- **36.1 re-run:**
  - AC2 same (0 `connect()` offline).
  - AC3 same; AC4 same.
  - AC5 **changed** (two new pending questions; works with `--module-answers`).
  - AC6 same.
  - AC7 **changed** online (`newer-available 7.2.1`); offline same.
  - AC8 same (script side).
  - AC9 (a) same; (b) not run.
  - AC10 same plus `--check`.
  - AC11 same.
  - AC12 same (tea re-picked).
  - AC13 same; AC14 same.
- **36.2 re-run:**
  - Wheelhouse set identical.
  - The CI script `offline-runtime-verify.sh` failed (10) at GA on the new setup questions. Fixed to answer them from their declared defaults, then **PASS** under `--network none`.
  - Windows host: five scripts exit 0, controls fail as required. Activation 3.0–3.5 s, against 1.0 s at the pin.
  - v7 install smoke PASS on linux (offline) and Windows; 39.3's 3.x upgrade smoke PASS (36.1 AC9 (b) not re-run, so NFR87 as 36.1 phrased it is not re-proved).
- **36.4 / 36.5:**
  - `customize-contract-v7` was 10 red at GA (removed bind targets); recorded and re-asserted per P5-13, now 64/64.
  - `instruction-file-coexistence` 46/46.
  - Adopt runs ×2 (Claude Code, Opus 5.5 `claude-opus-5-5`, agent sessions): **`AGENTS.md` and `CLAUDE.md` FAIL in both**. Both marker pairs were removed from `AGENTS.md` (36.5: kept).
- **Verdict:** **STOP**, routed to the PO for a re-plan, for the PO to confirm. Not about the platform: the AC4 STOP rule is not met, and the offline proofs pass. 39.5 cannot start until:
  1. Extensions are re-pinned on GA (40.6).
  2. The P5-13.2 bind ships (40.3).
  3. The `required_skills` version (L3) is decided.
  4. The adoption mitigation for both files is delivered. It needs a new story; 37.2 and 39.2 are done.
  5. The `7.2.1` update message is decided (PO).
  A control adopt run with the pin's skill also removed the blocks, so the GA skill text is not the cause.
- **Unverified:**
  - 36.1 AC8 agent activations and AC9 (b).
  - The linux warm-cache control.
  - Windows with the adapter disabled.
  - A human adopt session.
  - `v7.2.1`.

## Dev Agent Record

- Agent: Claude Code, Opus 5.5 (`claude-opus-5-5`), 2026-12-11, worktree `AI_Agents-36-7`, branch `feat/36-7-ga-regate`.
- File list:
  - `package.json`
  - `README.md`
  - `CHANGELOG.md`
  - `docs/on-prem-runtime.md`
  - `.github/scripts/offline-runtime-verify.sh`
  - `lib/v7-install/skills-cli.js` (comment)
  - `test/bundle-snapshot.test.js`
  - `test/release-gate-epic-36.test.js`
  - `test/customize-contract-v7.test.js`
  - `test/instruction-file-coexistence.test.js`
  - `test/fixtures/customize-v7/projects/bind-rows-removed-at-ga/**` (moved from `bind-rows/`)
  - `test/fixtures/customize-v7/projects/neg-malformed-facilitate/**` (moved from `neg-malformed-prd/`)
  - `_bmad-output/implementation-artifacts/epic-runs/epic-36/36-7-ga-regate.md`
  - this file
  - `sprint-status.yaml` (row `36-7-ga-re-gate`)
- Change log: 2026-12-06 AC1, AC2 and the bind table (PR #198). 2026-12-11 AC3 to AC7, status review.
