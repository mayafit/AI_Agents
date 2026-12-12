# Story 37.7 — The Atlas reads the GA container tree: `program-*`, nested `initiative-*` and standalone `epic-*`

Status: backlog
Blocked on: 40.6 (done — the extension repository is pinned to `v7.2.0` and reads the grouped layout)
Wave: 5 (Epic 37, after the 37.6 gate; parallel with 37.8)

**FR:** FR305 (`ma-knowledge-atlas` over the initiative store), FR288 (`bmod-ma-knowledge` installs and activates alone), FR303 (what we write passes the contract validator). **Decisions:** P5-11.1 (package map), P5-13.1 (the pin is `v7.2.0`, `c978bf85…`). **Source:** `epic-runs/epic-36/36-7-ga-regate.md` — the `skills/core-tools/bmad/references/` section ("containers are now `program-*`, `initiative-*` or standalone `epic-*`, nested as `program-*/tickets/initiative-*`", tagged **37.4**) and AC7's "Done; the delta needs a new story" list.

## Story

As a **team using the Atlas on a BMAD v7.2.0 project**,
I want `ma-knowledge-atlas` to render the containers GA actually ships — programs, the initiatives nested inside them, and standalone epics — not only top-level `initiative-*/`,
so that a project organised the way GA's own `initiative.md` describes does not come out of the Atlas half empty.

## Context

Story 37.4 shipped `bmod-ma-knowledge`, whose `ma-knowledge-atlas` reads `initiative-*/` envelopes, `tickets/**/tickets.toml` entries and each `*-plan.md` `status`, and writes the Atlas into `atlas_output` (FR305).

The 36.7 GA measurement read `skills/core-tools/bmad/references/initiative.md` at `v7.2.0` and recorded that upstream's container model has widened: containers are now **`program-*`**, **`initiative-*`** or **standalone `epic-*`**, nested as **`program-*/tickets/initiative-*`**. The re-gate tagged this **37.4** and then recorded, in AC7, that 37.4 is `done` and the delta therefore needs a new story. This is that story.

Two related facts from the same measurement bound the work:

- The installed path of `tickets.py` is **unchanged** (`_bmad/method/scripts/tickets.py`), even though the script moved inside the upstream tree to `bmod-method/scripts/`. The Atlas's activation check for that path does not change.
- `program` as a container type is already live in the Jira store: Story 40.7 added `program = ""` to `[tickets.types]` in `config/jira-onprem-ticketing.toml`, and 40.6's exemption for it was removed. The Atlas is the remaining consumer that does not know the type.

What the re-gate did **not** do is measure a real `program-*` tree against the Atlas: it read the reference document and tagged the gap. So the first task of this story is to read the GA sources — `initiative.md` at `c978bf85…` and the container and leaf type lists in the pinned `tickets.py` — and write the type set down before implementing, the way Story 40.7 did.

## Acceptance Criteria

Each AC states **Re-run at a future Epic 37 gate**: `yes` means a later gate re-asserts it.

1. **The GA container model is read from the pinned source, not from this story.** (Re-run: yes.) The container and leaf type sets are read from `references/initiative.md` and from the pinned `tickets.py` at `bmadRef.core` (`c978bf85…`) and recorded verbatim in the verification record, with the nesting forms. PASS: the record quotes them; the discovery test below reads the sets from the pinned tree rather than hard-coding them, so an upstream change turns it red instead of passing silently.
2. **`program-*` containers are discovered and rendered.** (Re-run: yes.) The Atlas discovers a top-level `program-*/` envelope and renders it as a container with its own page, its status and its children. PASS: a CI fixture with one program, asserted by rendered output and not only by the manifest.
3. **Initiatives nested under a program are rendered, and attributed to it.** (Re-run: yes.) An initiative at `program-*/tickets/initiative-*` is discovered, rendered, and linked both ways with its program; it is not rendered as if it were top-level, and it is not dropped. PASS: the fixture carries one nested initiative and one top-level initiative, and both appear exactly once, with the nested one's parent link asserted.
4. **Standalone `epic-*` containers are rendered.** (Re-run: yes.) An `epic-*` container that is not inside an initiative is discovered and rendered with its stories and statuses. PASS: the fixture carries one, asserted in the rendered output.
5. **Nothing already rendered regresses.** (Re-run: yes.) The 37.4 behaviour over top-level `initiative-*/`, `tickets/**/tickets.toml` entries and each `*-plan.md` `status` is unchanged, and the Atlas still reads no v6 key. PASS: the 37.4 fixture renders byte-identically apart from any addition this story makes, and the no-v6-key check stays green.
6. **An unknown container type is reported, never silently skipped.** (Re-run: yes.) A container whose type is not in the set read in AC1 is surfaced in the Atlas's own gap/orphan view and named in the run's output, rather than omitted. PASS: a fixture with an unknown container type; a mutant that drops it silently turns the test red.
7. **The activation check is unchanged.** (Re-run: no.) `ma-knowledge-atlas` still checks for `_bmad/method/scripts/tickets.py` at activation and reports its absence; the path does not move with the GA layout. PASS: the existing activation test, re-run at the `v7.2.0` pin.
8. **Determinism and the offline packaging hold.** (Re-run: yes.) Output over the extended fixture is byte-deterministic across two runs on the same input, Windows and CRLF included, and the Atlas still renders with no network (Epic 29's sealed packaging). PASS: the determinism test over the new fixture, and the offline render.

## Tasks / Subtasks

- [ ] T1 Read `initiative.md` and `tickets.py` at `c978bf85…`; record the container and leaf type sets and the nesting forms (AC1)
- [ ] T2 Extend the CI fixture initiative: one program, one initiative nested under it, one top-level initiative, one standalone epic, one unknown container type (AC2–AC4, AC6)
- [ ] T3 Teach the scan the container set, reading it from the pinned tree rather than a literal list (AC1, AC2)
- [ ] T4 Parent/child attribution and cross-links for the nested case (AC3)
- [ ] T5 Gap/orphan reporting for an unknown container type, with a mutant (AC6)
- [ ] T6 Re-run the 37.4 fixture, the no-v6-key check and the activation check at the `v7.2.0` pin (AC5, AC7)
- [ ] T7 Determinism over the extended fixture, and the offline render (AC8)
- [ ] T8 Tracker row; this file's verification record; commit, push, self-review with the `code-review` skill, PR in `ma-bmad-extensions`, then the `ma-agents` tracker/epics follow-up

## Dev Notes

- **D1 Read the source before implementing.** 40.7 verified all three of its GA deltas against the real upstream tree at `c978bf85…` before writing code, and all three held. Do the same here: the re-gate read a reference document, not the Atlas's behaviour against a program tree.
- **D2 The type set is data, not a literal.** Hard-coding `program|initiative|epic` repeats the failure this story is fixing — 37.4 hard-coded `initiative-*`. Read the sets from the pinned tree (40.7's pattern: read `LEAF_TYPES` / `CONTAINER_TYPES` out of the pinned `tickets.py` rather than matching prose) so the next upstream widening turns a test red.
- **D3 The installed script path did not move.** `tickets.py` moved to `bmod-method/scripts/` in the upstream tree but still installs to `_bmad/method/scripts/tickets.py` (36.7). Do not "fix" the activation check.
- **D4 `program` is already real elsewhere.** 40.7 put `program` into the Jira store's `[tickets.types]`. If this story's reading of the type set disagrees with 40.7's, that disagreement is a finding for the PO, not something to reconcile quietly.
- **D5 Nesting depth is an open question of upstream's, not ours.** `program-*/tickets/initiative-*` is the form 36.7 recorded. Whether deeper nesting is legal was not measured. Render what the recorded forms describe, and let AC6 catch anything else rather than guessing a general recursion.
- **D6 The engine is a committed bundle.** The Atlas engine ships as a committed build; a change under `src/` needs the rebuild and the rebuilt artifact committed, or the drift guard bites.

## Testing

In `ma-bmad-extensions` (with the `ma-agents` side limited to the tracker and epics):

- The type-set discovery test, reading from the pinned tree (AC1).
- The extended CI fixture rendered: program, nested initiative, top-level initiative, standalone epic (AC2–AC4).
- The 37.4 fixture, unchanged, and the no-v6-key check (AC5).
- The unknown-container-type case with its silent-skip mutant (AC6).
- The activation check at the `v7.2.0` pin (AC7).
- Determinism across two runs, Windows/CRLF, and the offline render (AC8).

## Out of scope

- Any edit to the 37.4 story file or its record (it is `done`; this story is the delta).
- The GA retired-name sweep (Story 37.8).
- The Jira store's container types (40.7, done).
- New Atlas views or visual changes beyond rendering the new containers.
- Migration of an existing v6 or pre-GA tree to the GA container layout.

## Verification record

Not started.
