# Story 39.10 — Re-measure at BMAD v7.2.1 and hand the evidence to Story 36.7

Status: review
Blocked on: 39.9 (merged: the pin and the tag have both moved). 40.9 should be merged before this story begins, so the record names one Skills CLI version across both repositories (proposal §3.6).
Wave: 6 (Epic 39; after 39.9, before 39.5)

**FR:** FR280, FR281, FR282, FR284, FR290, FR302. **NFR:** NFR84, NFR87. **Decisions:** **P5-14** (P5-14.2 what must be re-measured; P5-14.5 the pin freezes at the tag this story measures). **Source:** `_bmad-output/planning-artifacts/sprint-change-proposal-2026-12-13.md` §2.2, §3.3 (rows 3 and the last row), §3.5, §4.3 (Epic 39 entry), §5 (Q6). The trigger is Story 36.7's AC7 STOP; the precedent for a new story in the same epic resolving a prior story's blocking verdict without editing its record is Story 39.8.

## Story

As the **ma-agents release owner**,
I want the checks that the `v7.2.1` re-pin and the new extensions tag touch re-run and recorded as a dated measurement,
so that Story 36.7, which is in `review` and owns the GO-39.5 line, can issue GO-39.5 or STOP on evidence, and nobody has to reason about `setup.py` instead of running it.

## Context

Story 36.7's record is a dated measurement of `v7.2.0`. Its "Not run (2026-12-11)" table lists `v7.2.1` explicitly: *"Released after P5-13; not measured."* A new measurement is new work, so it is a new story, and it is scoped to **only what the re-pin and the tag move touch** (proposal §2.2). The re-pin is low-risk on the bind and the skill set and non-trivial on `setup.py`, which shapes the scope:

| `v7.2.1` change (12 files under `skills/`) | What it touches | Measured by |
|---|---|---|
| `skills/*/bmod-*/bmod.toml` ×5, the `version` line only; no skill added, renamed or removed; `retired.toml` unchanged in `bmod-method` and `bmod-core-tools` | the nine-slot bind table of P5-13.2 does **not** move | `test/customize-contract-v7.test.js` (the 36.4 contract test), **expected green unchanged** |
| `skills/core-tools/bmad/scripts/setup.py`, 239 lines: install staging reworked, `create_junction` and `publish_dir_mode` removed, `build_beside` and `stage` added, `stored_module_answers` added | the whole installer contract (FR284, FR302, NFR84): `--status`, `--list-config-questions`, `--module-answers`; and **Windows**, where junction creation went away | the `setup.py` contract on **both** platforms |
| `skills/method/bmod-method/scripts/tickets.py`, 46 lines: `top_level_containers()` added; `active_initiative` split into `resolve_active_initiative` + `active_initiative` | 40.7 read the container/leaf sets at `v7.2.0`; 37.7 (backlog) reads them from the pinned tree | re-read, recorded; 37.7 is not edited |
| `migrate_v6.py` (78 lines), `knowledge.py` (54 lines) | 36.1 AC9's migration report; the Atlas inputs | re-read, not assumed |
| `references/setup.md`, `help/ticketing-setup.md`, `migration-1.toml`, 2 lines each | text | read |

Also re-measured because the tag moved: `test/instruction-file-coexistence.test.js`, and the **two real `adopt` runs** of 36.5 AC9 at the new pin with Story 39.7's mitigation in place (the adopt flow is the thing 36.7 found taking our managed blocks apart; 39.8 accepted AC6 as INCONCLUSIVE and the deterministic repair of 39.7 AC4 is what carries it).

**One more input to 39.5.** 39.5's AC carries *"`could-not-check` … within 10 s per module (checks run in sequence)"*. 36.7 AC7 found `v7.2.0` made that check **parallel** with a 3.0 s per-source timeout, and `setup.py` changed again at `v7.2.1`. The `--status` timing measured here is what lets 39.5's budget be re-read at the new pin before the gate runs.

**This story issues no verdict.** The PO decided on 2026-12-13 (Q6) that **36.7 issues GO-39.5 or STOP** on its own AC7, on this evidence: a story in `review` updating its AC7 on new evidence is what `review` is for, not a retroactive edit, and it keeps one GO-39.5 in one place instead of two records disagreeing about who issued it. This story states a **recommendation**, not a verdict, and does not write the GO line.

**The freeze (P5-14.5).** The pin freezes at the tag this story measures. Any upstream tag published after this measurement begins is post-GA work: it does not re-open the pin, does not block 39.5, and is handled by a correct-course after `4.0.0` ships.

## Acceptance Criteria

1. **The target is named and the freeze point is recorded.** The record states, at the start of the measurement and with its date and time, `v7.2.1` = `5b9138e610fb5f9d16e302b4be3f5f031f440864` re-verified by `git ls-remote --tags`; the `bmadRef.extensions` tag `v4.0.0-beta.2` and its SHA; the bundle manifest figures of 39.9; and the Skills CLI version, naming whether 40.9 has merged. It lists any upstream tag newer than `v7.2.1` found at that moment and records it as post-GA work (P5-14.5), without measuring it. PASS: the dated header and the `ls-remote` output.
2. **What is re-run is named in advance, and what is not re-run is listed with its reason.** Before any run, the record lists the checks of AC3–AC8 as the plan, and ends with a "Not re-run" table in the form of 36.7's, each row naming the check and why the re-pin and the tag move do not touch it. PASS: the plan precedes the results, and every 36.7 AC7 line is either re-measured here or has a "Not re-run" row.
3. **The 36.4 contract test is run at `v7.2.1`.** `test/customize-contract-v7.test.js` is run against the `v7.2.1` tree, expected green with no fixture change because the bind table does not move (P5-14.2). A failure or a changed fixture is recorded as a finding, not adjusted away. PASS: the run, and the absence of a fixture diff.
4. **The `setup.py` contract is re-measured on both platforms, Windows included.** On linux-x64 and win-x64, against the rebuilt bundle, the record gives: `--status` states and, online, the `newer-available` / `current` result for each module (expected `current` at `v7.2.1`, with no `next: npx skills update` advice, which is what Decision A fixes); `--status` offline (`--network none`) with the `could-not-check` result **and its per-module time**, so that 39.5's timing budget can be re-read; `--list-config-questions`; and `--module-answers`, including `stored_module_answers` behaviour. The Windows run states explicitly what the install does where upstream removed `create_junction` and `publish_dir_mode`. PASS: the outputs and times per platform, each compared with 36.7 AC7's `v7.2.0` result.
5. **`tickets.py`, `migrate_v6.py` and `knowledge.py` are re-read.** The record states, from the `v7.2.1` source, what `top_level_containers()` returns (`program-*`, `initiative-*`, `epic-*`) and that `active_initiative`'s behaviour is preserved by the split; whether 36.1 AC9's migration report and the Atlas inputs read by `knowledge.py` still hold; and any consequence for 37.7 and 37.8, **without editing either**. PASS: the readings, with file and line references.
6. **The instruction-file coexistence test is run.** `test/instruction-file-coexistence.test.js` passes at the new pin. PASS: the run.
7. **Two real `adopt` runs at the new pin, with 39.7's mitigation in place.** The runs of 36.5 AC9 are repeated twice at `v7.2.1`, on the committed mitigated fixture, and the record states for each whether both managed blocks (`ma-agents` and `ma-standards`) in both `AGENTS.md` and `CLAUDE.md` are byte-identical afterwards (SHA-256 before and after), and, if not, whether 39.7's AC4 deterministic repair restores them exactly once. The run conditions (model, tool and tool version, session) are recorded, including the version string 39.7's record said it lacked. The result is reported as it falls; the INCONCLUSIVE status of 39.7's AC6 is **not** reopened or rounded here, and these two runs are not offered as a PASS of it. PASS: the hashes and the conditions.
8. **A recommendation is stated, and no verdict is issued.** The record ends with a recommendation, **GO-39.5** or **STOP**, with the evidence for each of 36.7's five blocking items (items 1, 3 and 5 as the proposal frames them; items 2 and 4 as already settled) in a table, and says in terms that it is a recommendation and that **Story 36.7 issues the line**. It does not contain the GO-39.5 line itself. PASS: the final section and the table.
9. **The record is a dated measurement in the 37.6 form and edits nothing that is done.** It lives under `_bmad-output/implementation-artifacts/epic-runs/epic-39/` (the path is stated in this story's verification record). `36-7-ga-re-gate.md`, `epic-runs/epic-36/36-7-ga-regate.md`, every `done` story and every closed epic's delivered stories are unedited; the 36.7 tracker row stays `review`. PASS: the empty diff over those files.
10. **Gate state for 39.5 is stated completely.** The record lists 39.5's preconditions as they stand at the end of the measurement (BMAD GA upstream; 36.7's GO-39.5; 39.7 `done` by acceptance; 39.1–39.4 and 39.6 merged; Epics 37 and 38 released; 39.9 merged) and marks which are open. PASS: the list.

## Tasks / Subtasks

- [x] T1 Read Decision P5-14, proposal §2.2 and §3.3, `epic-runs/epic-36/36-7-ga-regate.md` (AC3 figures, AC7 and the "Not run" table), `epic-runs/epic-37/37-6-release-gate.md` (the record form), and 39.7 / 39.8
- [x] T2 Re-verify the target and the freeze point; write the plan (AC1, AC2)
- [x] T3 Contract and coexistence tests (AC3, AC6)
- [x] T4 `setup.py` contract on linux-x64 and win-x64 (AC4)
- [x] T5 Re-read `tickets.py`, `migrate_v6.py`, `knowledge.py` (AC5)
- [x] T6 Two real adopt runs (AC7)
- [x] T7 Recommendation and 39.5 precondition list; the record file (AC8–AC10)
- [x] T8 Tracker row; this file; PR; notify 36.7's owner that the evidence is ready

## Dev Notes

- **D1 Measure, do not reason.** `setup.py` changed by 239 lines in the area that drives the installer contract, and the Windows install path changed upstream. Run it; do not infer behaviour from the diff.
- **D2 A recommendation is not a verdict.** Write "recommend GO-39.5" or "recommend STOP"; never the line 36.7 will write. A second issuer of GO-39.5 would leave two records disagreeing about who decided.
- **D3 Scope is the re-pin.** Re-measure what it touches (§2.2). 36.7 checks that the re-pin and the tag do not touch go in the "Not re-run" table with a reason, not into the plan.
- **D4 The adopt runs carry the 39.7 caveat.** Report them as measurements. A clean result is evidence about the mitigation at `v7.2.1`; it does not convert AC6's INCONCLUSIVE to PASS.
- **D5 Safeguard terminations.** Story 39.7's first control attempt was terminated by Anthropic's model safeguards before doing any work and was deliberately not reworded and retried. If a run is terminated, record that and do not reword to get around it.
- **D6 Timing is an input to 39.5.** Record the `could-not-check` time per module on both platforms with the conditions; 39.5's "10 s per module, checks run in sequence" wording is re-read from it by 39.5's own change.

## Testing

- `test/customize-contract-v7.test.js` and `test/instruction-file-coexistence.test.js` at the new pin (AC3, AC6).
- The `setup.py` invocations of AC4 on both platforms, against the rebuilt bundle.
- The two adopt runs (AC7), with before/after hashes.

## Out of scope

- Moving the pin or the tag (40.8, 39.9); the Skills CLI drift (40.9).
- Issuing GO-39.5 or STOP: that is Story 36.7's, on its own AC7.
- The release gate: `--network none` end-to-end, multi-tool smoke, a real 3.18.x upgrade, `4.0.0` on `latest` (39.5).
- Re-measuring 36.7 checks the re-pin does not touch; re-running 39.7's six AC6 runs.
- Editing 36.7's record, 37.7, 37.8 or any `done` story; an upstream tag later than the one measured (P5-14.5).

## Verification record

Worktree `D:\Code\AI_Agents-39-10`, branch `feat/39-10-remeasure`, cut from `main` at `a5e3090`
(the merge of Story 39.9, PR #216). Measurement opened **2026-12-13 19:30:53 UTC**.

**The record of AC9 lives at
`_bmad-output/implementation-artifacts/epic-runs/epic-39/39-10-remeasure-at-v7-2-1.md`.**
That path is stated here because AC9 requires it.

**No verdict is issued by this story (D2, PO Q6).** The record states a **recommendation** —
**GO-39.5** — and says in terms that **Story 36.7 issues the line** on its own AC7. The GO-39.5
line itself is not written in either file.

**Nine ACs PASS; AC7 passes on everything it asks for except the tool version string, which could
not be obtained and is recorded as unmet rather than waived.**

| AC | Result | Evidence (in the record) |
|---|---|---|
| AC1 | **PASS** | `ls-remote` re-verified at 19:30:53 UTC: `v7.2.1` tag object `1ef2d16b…` → `5b9138e610fb5f9d16e302b4be3f5f031f440864`; extensions `v4.0.0-beta.2` → `82ee46b…`; Skills CLI `1.10.1` (npm latest), **40.9 merged**, so one CLI version across both repositories; all three 39.9 bundle figures reproduced by rebuilding (1987 / 6057 / 6949 files; manifests `17d0e141…`, `6e262526…`, `19bf91d2…`); `bmodMethod` version `7.2.1`. **No upstream tag newer than `v7.2.1` exists at that moment**, so P5-14.5 has nothing to record as post-GA work |
| AC2 | **PASS** | The plan (AC3–AC8) is written before the results; the "Not re-run (2026-12-13)" table follows them in 36.7's form, with every 36.7 AC7 line either re-measured or given a reason |
| AC3 | **PASS** | `test/customize-contract-v7.test.js` against the `v7.2.1` tree: **70 passed, 0 failed**. **No fixture diff** — `git status --porcelain` empty after the run |
| AC4 | **PASS** | `setup.py` run on **linux-x64** and **win-x64**. Online `--status`: **`current`** for both modules on both platforms, `"current": true`, **`"next": null`** (36.7 at `v7.2.0`: `newer-available 7.2.1`, `next: npx skills update`). Offline: all `could-not-check`, exit 0, with the per-module times and the parallel-check finding. `--list-config-questions`: the same two questions, output compared (36.7 left it unchecked). `--module-answers`: **`stored_module_answers` is a behaviour change** — a re-run with the same values is now accepted, a changed value still rejected. **Windows**: an existing `_bmad` is updated in place, a `_bmad/custom` junction **survives** `setup.py` with its target intact, so removing `create_junction` is not a regression |
| AC5 | **PASS** | `top_level_containers()` returns `program-*` / `initiative-*` / `epic-*` (`tickets.py:73`, `:1455-1463`); `active_initiative`'s set-value path is identical after the split, with an additive sole-container fallback and a new `active_initiative_source` key; `migrate_v6.py` report **run**, identical to 36.1 AC9 (9 leftovers, 4 stale keys, nothing written); `knowledge.py` moved to `[core.knowledge_sources.<id>]` but **nothing in either of our repositories declares knowledge sources in either shape**, so the Atlas inputs are unaffected. 37.7 and 37.8 are **not edited**; the consequence for them (none required) is recorded |
| AC6 | **PASS** | `test/instruction-file-coexistence.test.js` at the new pin: **46 passed, 0 failed** |
| AC7 | **PASS except one clause** | Two real `adopt` runs at `v7.2.1` on the **committed** mitigated fixture; **neither terminated**, no prompt reworded (D5). Both left all four managed blocks byte-identical in both files (`ma-agents` `29805ee3…`, `ma-standards` `caa23b11…`), markers 4/4, measured by the parent session from disk. 39.7's AC4 repair was not needed. **The skill tree is byte-identical between `v7.2.0` and `v7.2.1` (`cfc5095e…`).** Per **D4** this is evidence about the mitigation at the new pin and is **not** offered as converting 39.7 AC6's INCONCLUSIVE to a PASS. **Not delivered:** AC7's "including the version string 39.7's record said it lacked" — no version is exposed to this session, so that clause is **unmet**, not waived |
| AC8 | **PASS** | The record ends with **"This story recommends GO-39.5"**, a five-row table of 36.7's blocking items with the evidence, four stated counterweights, and the sentence that this is a recommendation and that Story 36.7 issues the line. The GO-39.5 line itself is absent |
| AC9 | **PASS** | The record is at `epic-runs/epic-39/39-10-remeasure-at-v7-2-1.md`, in the 37.6 form. `git diff main` over `36-7-ga-re-gate.md`, `epic-runs/epic-36/`, `epic-runs/epic-37/`, `epic-runs/epic-38/`, `epic-runs/epic-40/`, `37-7-*`, `37-8-*` and every `done` 39.x story is **empty**. The `36-7-ga-re-gate` tracker row **stays `review`** |
| AC10 | **PASS** | The 39.5 precondition table: BMAD GA upstream MET; 39.7 `done` by acceptance MET; 39.1–39.4 and 39.6 merged MET; Epics 37 and 38 released MET; 39.9 merged MET; 40.8 and 40.9 merged MET; **36.7's GO-39.5 OPEN — the only one open** |

**Unverified / not measured**, each with its reason, in the record's "Not re-run (2026-12-13)" table.
The two that matter: the AC7 **tool version string** (still not captured), and the offline `--status`
timing, which is a **floor** rather than a worst case because both platforms fail immediately
instead of dropping packets.

**Files this story changed:** the record above; this file (status, tasks, this section); and the
`39-10-remeasure-at-v7-2-1` row of `sprint-status.yaml`. No other tracker row, no `done` story, no
closed epic's story, and neither 36.7 record.
