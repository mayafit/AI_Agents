# Story 39.5 — Release gate on the GA tag: `--network none` end to end on clean linux-x64 and win-x64, multi-tool smoke, upgrade of a real 3.18.x project, `4.0.0` on dist-tag `latest`

Status: backlog
Blocked on: **36.7's GO-39.5, which is itself blocked on BMAD-METHOD reaching GA upstream — an external dependency outside this project's control.** Also needs 39.1–39.4 and 39.6 merged, and Epics 37 and 38 released.
No longer blocked on: **Story 39.7 (adoption must not take our managed blocks apart)** — added 2026-12-12 from 36.7's AC7 blocking item 4, and cleared the same day: 39.7 is `done` by the PO's acceptance of its AC6 as INCONCLUSIVE (Story 39.8), not by AC6 passing. **This unblocks 39.5 on the 39.7 axis only** — the two blockers above stand.
Wave: 4 (Epic 39; closes the epic and the 4.0.0 line — moved from Wave 3 behind Story 39.7)

**FR:** FR281 (**the on-prem release of 4.x — `4.0.0` on dist-tag `latest` — requires a gate pass on an upstream GA tag**; until then ma-agents 3.x is the on-prem release), FR282 (the offline install proof), FR283, FR284, FR294, FR297, FR298, FR299, FR301, FR302, FR304. **NFR:** NFR84 (every per-module gate), NFR87 (the upgrade test), and NFR2/NFR50/NFR57/NFR77 for the shipped package. **Decisions:** P5-11.2, P5-11.6, P5-11.10.

## Story

As the **ma-agents release owner**,
I want a single recorded verdict that the 4.x line installs, upgrades and runs with no network on both supported platforms at an upstream GA commit,
so that I can move the on-prem release from 3.x to 4.x on evidence rather than on confidence, and so that a failure is recorded as a failure instead of quietly becoming a release.

## Context

The epic brief's Story 39.5: "Release gate on the GA tag — `--network none` end-to-end on clean linux-x64 and win-x64 machines, with `setup.py --status` reporting `could-not-check` for every module within 10 s per module (checks run in sequence), multi-tool smoke, upgrade of a real 3.18.x project copy, `4.0.0` on dist-tag `latest` (closing the `4.0.0-beta.N` series), CHANGELOG, retrospective."

FR281 is the governing rule and it is categorical: the GA release **requires a gate pass on an upstream GA tag**. This story therefore cannot run until two things are true that no amount of work here can make true:

1. **BMAD-METHOD reaches GA upstream.** As of this writing upstream `main` is v7 with GA expected but not delivered. This is an external dependency.
2. **Story 36.7 (the GA re-gate) passes and issues its GO-39.5 line.** 36.7 re-runs Epic 36's qualification against the GA commit after `bmadRef.core` moves.
3. **Story 39.7 is `done` — SATISFIED 2026-12-12, and it is the only one of these three preconditions that is.** (Satisfied, not waived: see AC1, which still forbids waiving any of the three.) Story 36.7's verdict was a **STOP**, and its blocking item 4 is that a `4.0.0` must not go to dist-tag `latest` while the default `adopt` proposal deletes the installer's own block from `AGENTS.md` and `CLAUDE.md`. Story 39.7 delivers the mitigation and makes the fence mechanical: `scripts/release-fence.js`, called by `scripts/publish-npm.js`, **refuses a `latest` publish while the `39-7-adoption-block-protection` tracker row is not `done`**, and fails closed on a tracker it cannot read. That row is now `done` — **by the PO's acceptance of 39.7's AC6 as INCONCLUSIVE (Story 39.8, 2026-12-12), not by that AC6 passing.** Story 39.7's AC1–AC5 and AC7 each say "Re-run at the 39.5 gate: yes" and this gate re-asserts them. **39.7's AC6 is not re-asserted as a PASS** (every "AC6" in this paragraph and in T1b is Story 39.7's AC6, not this story's): its verdict is and stays INCONCLUSIVE (3 of 3 mitigation runs byte-identical, 0 of 3 control runs reproduced the deletion, so the behavioural half of the mitigation was never demonstrated), this gate carries it as the accepted-inconclusive that 39.8 recorded, and the six runs are **not** repeated here — that was considered and declined in 39.8's Consequence 3, because nothing about the fixture situation changes before GA. **Items 1 and 2 above are untouched by this**: 39.5 is unblocked on the 39.7 axis only, and still cannot start.

Everything else in Epic 39 — 39.1, 39.2, 39.3, 39.4, 39.6 — can be built, merged and proven against the current pinned commit. Only this story waits. That separation is deliberate in the epic's wave plan and should not be collapsed: building 39.1–39.4 "later, when GA lands" would put the whole installer on the critical path of someone else's release schedule.

This story follows the **gate-record form Story 37.6 established**: a `PASS` / `FAIL` verdict, a "commit qualified" table, an AC-by-AC evidence table, CI run links, and an explicit list of anything left unverified. The record lives at `_bmad-output/implementation-artifacts/epic-runs/epic-39/39-5-release-gate.md`.

The `10 s per module` budget in the brief is a real constraint with a known cause: offline, `setup.py --status` cannot reach the network and must reach `could-not-check` by timeout rather than by answer. The checks run **in sequence**, so a per-module timeout that is too generous multiplies.

## Acceptance Criteria

Each AC states **Re-run at GA**: every AC here *is* the GA re-run, so the column is omitted.

1. **Upstream GA tag, GO-39.5 and Story 39.7 (FR281).** `bmadRef.core` names an upstream **GA tag**, not a commit on `main`. Story 36.7's record carries a PASS and its GO-39.5 line. **Story 39.7 is `done`** — by the 39.8 acceptance of its AC6 as INCONCLUSIVE, not by AC6 passing — and Story 39.7 **AC1–AC5 and AC7** are re-asserted here (each of them says so). **Story 39.7's AC6 is not re-asserted as a PASS and must not be recorded as one**: it is carried as the INCONCLUSIVE that Story 39.8 accepted, and the six adoption runs are not repeated. **Without all three of these preconditions, this gate records a FAIL or does not run — none of them is ever waived**, and that rule is unchanged for the GA tag and GO-39.5; 39.7 is satisfied, not waived. PASS: the records for all three — 36.7, 39.7 and 39.8, plus the tracker row — cited by path and commit, and the `publish-npm.js --tag latest --dry-run` refusal no longer naming `39-7-adoption-block-protection`.
2. **`--network none` end to end on linux-x64.** On a clean machine with no network: install from the package tarball, every selected module installed, every skill activates, `setup.py --status` reports `could-not-check` for every module **within 10 s per module** with checks run in sequence. PASS: the container run log with per-module timings.
3. **`--network none` end to end on win-x64.** The same on a clean Windows machine, including the 36.2 finding that the interpreter installs with `--no-bin --no-registry` and writes nothing outside the runtime folder. PASS: the run log plus a before/after comparison of the user profile.
4. **Multi-tool smoke.** The install is exercised across the supported coding tools' `--agent` targets, as the 3.x multi-tool smoke job does, with a tool that has no Skills CLI target reported and skipped rather than failing. PASS: one run per tool target.
5. **Upgrade of a real 3.18.x project copy (NFR87, FR294).** Not the fixture — a **copy of a real 3.18.x project**. The backup holds every pre-upgrade file; every backlog entry and sprint appears in the migrated store or the archive; the Confluence answers and overrides are present; the two migration scripts run twice with the second run changing nothing; each report lists every input it read. PASS: the "no artefact lost" table.
6. **Every gate of NFR84 at the GA commit.** Every per-module gate in `ma-bmad-extensions` and every ma-agents gate passes at the GA `bmadRef.core`, including the Offline Install Gate and the extension repository's `gates` and `offline` jobs. PASS: the run links.
7. **`4.0.0` on dist-tag `latest`.** The package publishes as `4.0.0` on `latest`, **closing the `4.0.0-beta.N` series**. The 3.x line's status as the on-prem release ends at this point and the documentation says so. PASS: the published version and dist-tag; the registry state recorded.
8. **CHANGELOG.** The CHANGELOG records the 4.0.0 line: what changed from 3.x, the two renames (`bmad-dev-epic` → `ma-ops-dev-epic`, `bmad-knowledge` → `ma-knowledge-atlas`), the retired sprint skills and their `bmad-agent-po` replacements (FR296), the Node floor, and the upgrade instruction. PASS: the file.
9. **Retrospective.** A retrospective for Phase 5 (Epics 36–39) is run and recorded. PASS: the record.
10. **Gate record.** This story's record exists at `epic-runs/epic-39/39-5-release-gate.md` in Story 37.6's form, with the verdict, the commit-qualified table, the AC-by-AC evidence, the CI runs, and an explicit list of anything unverified. PASS: the file.

## Tasks / Subtasks

- [ ] T1 **Wait on 36.7.** Confirm the upstream GA tag exists and 36.7's record carries PASS + GO-39.5 (AC1). Until then this story does not start.
- [ ] T1b **39.7 — its precondition cleared 2026-12-12; the re-assertion below is still this gate's work.** The `39-7-adoption-block-protection` tracker row is `done`, moved there by Story 39.8 on the PO's acceptance of 39.7's AC6 as INCONCLUSIVE, not by that AC6 passing. Re-assert 39.7 **AC1–AC5 and AC7** as part of this gate; **39.7's AC6 is carried as accepted-inconclusive and is not re-run and not re-asserted as a PASS** (every "AC6" in this task is Story 39.7's). [RUN] `node scripts/publish-npm.js --tag latest --dry-run` no longer refuses on the 39.7 blocker (it still refuses on the FR281 pre-release version rule while the version is a `4.0.0-beta.N`, which is correct and is T9's business, not this one).
- [ ] T2 Move `bmadRef.core` to the GA tag; rebuild the bundle (39.1); re-run every gate (AC6)
- [ ] T3 linux-x64 `--network none` end to end with per-module timings (AC2)
- [ ] T4 win-x64 `--network none` end to end with the profile comparison (AC3)
- [ ] T5 Multi-tool smoke (AC4)
- [ ] T6 Upgrade of a real 3.18.x project copy; the "no artefact lost" table (AC5)
- [ ] T7 CHANGELOG (AC8); retrospective (AC9)
- [ ] T8 Write the gate record (AC10); obtain the release owner's decision
- [ ] T9 Publish `4.0.0` on `latest` (AC7) — **only after the record reads PASS**
- [ ] T10 Tracker rows; close Epic 39 and Phase 5

## Dev Notes

- **D1 This story is blocked on someone else's release.** Nothing in this repository shortens that wait. The useful response is to finish 39.1–39.4 and 39.6 so that when GA lands, this gate is the only work left.
- **D2 A gate that cannot fail is not a gate.** AC1 exists to make the waiver impossible to take quietly. If the pressure to ship arrives before GA does, the correct outcome is a recorded FAIL and a continued 3.x on-prem release, which is exactly what FR281 already says.
- **D3 "A real 3.18.x project copy", not the fixture.** AC5 is deliberately distinct from 39.3's AC7. The fixture proves the mechanism; a real project proves the mechanism against data nobody designed for it.
- **D4 The 10 s budget is a sequential budget.** With checks in sequence, N modules means N × the per-module timeout in the worst case. Measure per module and record the total.
- **D5 Publishing is one-way.** An npm publish cannot be truly undone and `latest` is what every new install resolves to. T9 runs last, after the record, and only on PASS.

## Testing

Everything in this story is an end-to-end run rather than a unit test; the evidence is run logs and the gate record. The per-story test suites of 39.1–39.4 and 39.6 are preconditions, not part of this gate's own work.

## Out of scope

- Any installer behaviour change: a defect found here becomes a new story under the no-retroactive-edit rule, not an edit to 39.1–39.4.
- New platform targets.
- Carving `ma-sprint` (a PO decision deferred until after GA).

## Verification record

Not started, and **cannot start** until the upstream GA tag exists and Story 36.7 issues GO-39.5. The record will be written at `_bmad-output/implementation-artifacts/epic-runs/epic-39/39-5-release-gate.md`.
