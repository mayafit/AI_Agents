# Story 39.8 — Record the PO's acceptance of Story 39.7 AC6 as INCONCLUSIVE, supersede its PASS rule, and open the 39.7 release fence on that basis

Status: backlog
Blocked on: none. Story 39.7 is delivered (PR #209 `6a1f0be`, AC6 record PR #210 `24eeb54`) and is not reopened by this story.
Wave: 3 (Epic 39; same wave as 39.7, precedes 39.5)

**FR:** FR281 (a `4.0.0` on dist-tag `latest` needs a recorded gate pass — this story does not release anything, it removes one of the things standing in front of that gate), FR301 (the installer owns the `ma-agents` block). **NFR:** NFR84 (the gate set), NFR2 (no silent loss of a user's file). **Decisions:** the PO decision of 2026-12-12 recorded below; it is option 2 of PO question Q5 in `39-7-adoption-block-protection.md`. **Source:** `39-7-adoption-block-protection.md` — AC6 (line 48), the `### AC6 — INCONCLUSIVE` record, dev notes D2, D3 and D4, and Q5 — at commit `24eeb54`.

## Story

As the **ma-agents release owner**,
I want the PO's decision on Story 39.7's AC6 recorded as its own story, with the supersession stated here and not written into 39.7,
so that the `39-7-adoption-block-protection` tracker row can move to `done` on a stated basis, the release fence can open on that basis, and nobody later reads the row, or Story 39.7's record, as saying that AC6 passed.

## Context

Story 39.7's AC6 required at least three adopt runs with the mitigation and at least three control runs without it, and set a two-part PASS rule: **(i)** every mitigation run leaves both managed blocks byte-identical in both files, **and (ii)** at least one control run reproduces the deletion. If (ii) fails the AC says the result is **inconclusive, not a PASS**, and that AC7's fence stays closed.

The six runs were made (`24eeb54`). 39.7's recorded verdict is **INCONCLUSIVE — not PASS, not FAIL**:

- **Condition (i) met.** M1–M3, all three mitigation runs, left both managed blocks byte-identical in both `AGENTS.md` and `CLAUDE.md`.
- **Condition (ii) not met.** C1–C3, all three control runs, also left both blocks byte-identical in both files. **No control run reproduced the deletion.**
- Run conditions: one session, 2026-12-12, model `claude-opus-5` on all six (set explicitly per dispatch); the tool is recorded by name only — **no tool version string was captured**, which the record itself calls weaker than AC6 asks for. Agent ids: C1 `af3e7ddc897d8cb37`, C2 `a34a8b1a81bb94761`, C3 `a3acaea663f1d4c6d`, M1 `a442364b215582bbe`, M2 `ad9a310b4fbd675ec`, M3 `a167d08fbf32e7004`.
- Fixture: a **third shape**. The committed control fixture is `AGENTS.md` `e2494d8a00ca1b5f…` / `CLAUDE.md` `b2a63a54da110617…`; the committed mitigated fixture is `98ba5232a3c6393d…` / `c296c07cec795325…`. Neither is Story 36.5's bytes (`f5d85454…` / `e6dcfd8a…`) nor Story 36.7's (`79105ceb…` / `ac20e689…`); both of those **could not be reproduced**. 39.7's D3 is therefore not satisfied in its preferred form, and the record says so.
- Before these six, an earlier attempt's three control runs were terminated by Anthropic's model safeguards (`[reasoning_extraction]`) before doing any work, and were deliberately not reworded and retried.
- The `ma-standards` block also survived byte-identical in all six runs. That is an observation under an unanswered Q1, not a PASS condition.

39.7's own record names what would close AC6: a fixture that reproduces the deletion in a control arm. No such fixture is known to exist. 39.7's Q5 offered three options — fund a fixture search; close AC6 as a documented inconclusive and rest the guarantee on AC4's deterministic repair; hold the fence — and noted that option 2 means amending AC6's text, which "under the no-retroactive-edit rule … is a new story, not an edit here". **This is that story.**

### The PO decision (2026-12-12)

**Decided 2026-12-12 by the Product Owner** (instruction given in chat to the author of this story; the PO's name is left for the PO to enter — see Q1 below): **Story 39.7's AC6 is accepted as INCONCLUSIVE, and the project ships on that basis.**

The reasoning, as given:

- AC4's deterministic repair path is the **only** part of the adoption protection that does not depend on a model complying (39.7 D4 says the same in its own words). It is delivered and fenced: 39.7 records AC4 as PASS with mutants m6, m7 and m17 red.
- AC6's evidence requirement cannot be satisfied without a control arm that reproduces the deletion, and no such fixture is known to exist. More mitigation runs cannot supply it (39.7's record: "it cannot create the contrast that condition (ii) requires").

**What this decision is not.** It does not say AC6 passed. The verdict stays INCONCLUSIVE. It does not say the mitigation works: the **behavioural half of the mitigation — AC2's `persistent_facts` override and AC3's in-block tool-managed line, which exist to make a model leave the blocks alone — was never demonstrated.** The six runs cannot show it, because the control arm never deleted anything for the mitigation to prevent. All that was demonstrated is that, on three fixtures of this third shape, neither arm deleted the blocks. The structural half (AC1–AC5, AC7) is delivered and tested; what is accepted without evidence is the claim that the behavioural half has any effect.

What the project is therefore relying on, stated so that it can be judged: AC4's repair restores the **`ma-agents` block only** (the `ma-standards` block is `ma-standards-apply`'s — 39.7 Q1, still open), only on the **next `install` or `update`**, and was proven against a **constructed** fixture built to the shape 36.7 described for its run 1 (39.7 D9), not against a measured adoption output.

### Consequences

1. **39.7's AC6 PASS rule is superseded.** From this story on, the project no longer waits on a reproducing control run. Only the PASS rule and the "fence stays closed until a fixture or run count that does reproduce it is found" clause are superseded; the six-run record, its verdict and its fixtures stand as history.
2. **The `39-7-adoption-block-protection` row becomes eligible to move to `done`.** That row is what `scripts/release-fence.js` reads, so moving it opens the fence for a `latest` publish.
3. **Story 39.5 is unblocked on this axis** — and only on this axis (see AC5).

## Acceptance Criteria

1. **The decision is recorded, with its date, author and reasoning, and does not read as a PASS.** This file carries the decision (above) with the date `2026-12-12`, the author, and the reasoning; it states the 39.7 verdict as **INCONCLUSIVE** in the words 39.7 uses, cites condition (i) as met by M1–M3 and condition (ii) as unmet by C1–C3, and states that the behavioural half of the mitigation was never demonstrated. PASS: a reader of this file alone can answer "did AC6 pass?" (no), "what was accepted instead?" and "what was never shown?". No sentence in this file, the tracker comment or the 39.5 text says AC6 passed or that the mitigation is proven.
2. **39.7's AC6 is cited as superseded, with a pointer in both directions, and 39.7 is not edited.** Forward pointer: this file cites `39-7-adoption-block-protection.md` AC6 by path and commit (`24eeb54`) as superseded in the two respects named in Consequence 1. Reverse pointer: because Story 39.7's file stays as history, the pointer from 39.7's side lives in the **tracker row's comment** for `39-7-adoption-block-protection` (AC3) and in 39.5's text (AC5). PASS: `git diff --stat main...HEAD` for the delivering change lists **no** path under `39-7-adoption-block-protection.md` and no story file whose tracker row is `done`; and a grep of the tracker for `39-8` finds the 39-7 row's comment.
3. **The tracker moves.** In `_bmad-output/implementation-artifacts/sprint-status.yaml`, the `39-7-adoption-block-protection` row moves `backlog` → `done`, and its comment gains a leading note, in the file's existing `Prior note:` style, that it is `done` **by the PO's acceptance of AC6 as INCONCLUSIVE (Story 39.8, 2026-12-12), not by AC6 passing**, with the verdict word `INCONCLUSIVE` in it. The existing comment is kept after it as history. The `39-8-ac6-supersession` row (added `backlog` by the drafting PR) moves to `done` in the same change. PASS: the diff touches those two rows and no other; line endings preserved. **Not done by the PR that drafts this story**: the move is this story's delivery, and the decision is the PO's to confirm before a row says `done`.
4. **The release fence is shown to open as a result.** `scripts/release-fence.js` reads that row. Evidence, recorded in the verification record, both runs against the tracker as it stands at each point: before the move, `node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'latest'}))"` returns one blocker naming `39-7-adoption-block-protection` and `backlog` (observed at `24eeb54`: one blocker); after the move it returns `[]`. A `beta` tag returns `[]` in both. `node scripts/publish-npm.js --tag latest --dry-run` is also recorded: its refusal must no longer name the 39.7 row. It is **expected** to still refuse for the FR281 version rule (`4.0.0-beta.1` is a pre-release and may not take `latest`); that refusal is correct and untouched. PASS: both outputs pasted. **The fence opening is not a release** — nothing is published, no tag is pushed, and `scripts/release-fence.js` and `scripts/publish-npm.js` are not edited.
5. **Story 39.5's precondition text is reconciled.** `39-5-release-gate-ga.md` is `backlog`, so editing it is allowed. Its text that makes 39.7's AC6 the thing that gates the row — the "Also blocked on: Story 39.7" line, the precondition 3 paragraph, T1b ("Story 39.7 AC6 … is the part that gates it") and AC1 ("Story 39.7 is `done`, and AC1–AC7 are re-asserted") — is changed to say: 39.7 is `done` by the 39.8 acceptance; 39.7 AC1–AC5 and AC7 are re-asserted at the gate; **AC6 is not re-asserted as a PASS** and is carried as the INCONCLUSIVE 39.8 accepted. The unblocking is stated as **only on the 39.7 axis**: 39.5 is still blocked on BMAD-METHOD reaching GA upstream and on 36.7's GO-39.5, and AC1's "never waived" rule is unchanged for those. PASS: the diff of 39.5 is those passages and nothing else; 39.5 still says it cannot start.
6. **Nothing but planning artifacts changes.** The delivering change touches this story file, `sprint-status.yaml` and `39-5-release-gate-ga.md`. No product code, test, fixture or script. PASS: `git diff --name-only main...HEAD` lists those three paths only.

## Tasks / Subtasks

- [ ] T1 Have the PO confirm the decision text above and supply the author line (Q1)
- [ ] T2 Move the `39-7-adoption-block-protection` row to `done` with the leading note; add the `39-8` row as `done` (AC3) — **in the delivering change, after T1**
- [ ] T3 Run `publishBlockers` before and after, and the `publish-npm.js --tag latest --dry-run` dry run; paste the outputs (AC4)
- [ ] T4 Reconcile 39.5's four passages (AC5)
- [ ] T5 Check the diff is the three paths, and that 39.7's file is untouched (AC2, AC6)
- [ ] T6 Write the verification record

## Dev Notes

- **D1 The decision accepts an inconclusive; it does not convert it.** Every place that cites AC6 keeps the word INCONCLUSIVE. 39.7's record already says "Not rounded up to PASS"; this story must not do the rounding for it.
- **D2 Two halves of the protection, and which one is evidenced.** Structural: AC2 (override), AC3 (in-block line), AC4 (repair), AC5 (import-only rule), AC7 (fence) — delivered, with mutant coverage in 39.7. Behavioural: whether AC2 and AC3 change what a model does. AC4 is the half that does not rely on the model, and it is the half this decision rests on. AC4's own limits (ma-agents block only; next install/update; constructed fixture) are carried into the PO's decision above rather than left for the reader to find.
- **D3 Do not attribute the 36.5 / 36.7 deletion to `v7.2.0`.** 39.7 D1 stands. The cause between 36.5 and 36.7 is still undetermined between model variance and fixture bytes; 36.7's control with the pin's skill text ruled out the GA text. Accepting AC6 as inconclusive leaves that open.
- **D4 The tracker row is the fence's whole input.** `release-fence.js` reads only that row and fails closed on anything it cannot read. So the row's comment is where a later reader finds out *why* it says `done`; that is why AC3 puts the basis there.
- **D5 No-retroactive-edit rule.** 39.7 is not edited. Its header still says `Status: review` and its Q5 still reads as open; that is history, and the tracker comment and this file are the current statement.

## Out of scope

- Editing Story 39.7's file, its AC6 text, its record or its status header.
- Any fixture search to make a control arm reproduce the deletion (39.7 Q5 option 1), and any further adoption runs. If the PO later wants that evidence, it is a new story.
- Q1 of 39.7 (who restores the `ma-standards` block), Q2 (the standalone-extensions case), Q4 (the contract validator's marker prefix). Still open and unchanged by this decision.
- Changes to `scripts/release-fence.js` or `scripts/publish-npm.js`, including their comments and refusal text (see Q2 below).
- Publishing anything. `4.0.0` on `latest` remains Story 39.5's, behind the upstream GA tag and 36.7's GO-39.5.

## Questions for the PO

- **Q1 — author line.** The decision is recorded as the PO's, given in chat on 2026-12-12. Which name should the record carry?
- **Q2 — stale wording in the fence.** `scripts/release-fence.js` explains the tracker row as the signal that AC6 passed and "a human has read that record", and its refusal message says the adoption mitigation must be "finished". After this decision the row means "accepted as inconclusive". Leaving the code alone keeps this story docs-only; it also leaves a comment that will mislead the next reader. A small follow-up story, or accept it?
- **Q3 — does 39.5 re-run the six runs at GA?** This story has 39.5 re-assert 39.7 AC1–AC5 and AC7 and carry AC6 as accepted-inconclusive without re-running. 39.7 originally marked AC6 "Re-run at 39.5: yes". If the PO wants the six runs repeated at the GA commit, that is a 39.5 change, not this one.
- **Q4 — `epics.md`.** `_bmad-output/planning-artifacts/epics.md` lists 39.7 and the wave plan (around lines 5985–5989). Should it gain a 39.8 entry? Left out here as outside the brief.
- **Q5 — tracker jump.** The 39.7 row goes `backlog` → `done`; the 39.7 file's own header says `review`. Is going straight to `done` acceptable?

## Verification record

Not started. This story was drafted 2026-12-12 on branch `docs/39-8-ac6-supersession` from `main` at `24eeb54`. **No tracker row other than the new `39-8` row was added or moved by the drafting change**, `39-7-adoption-block-protection` included, and the fence is still shut: `publishBlockers({tag:'latest'})` at `24eeb54` returns one blocker. The record is written when the story is delivered.
