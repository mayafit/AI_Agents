# Story 39.8 — Record the PO's acceptance of Story 39.7 AC6 as INCONCLUSIVE, supersede its PASS rule, and open the 39.7 release fence on that basis

Status: done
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

**Decided 2026-12-12 by the Product Owner** (**Alon Mayaffit, PO**; instruction given in chat to the author of this story, worded the same way as the PO waiver recorded in the Epic 40 gate record the same day): **Story 39.7's AC6 is accepted as INCONCLUSIVE, and the project ships on that basis.**

The reasoning, as given:

- AC4's deterministic repair path is the **only** part of the adoption protection that does not depend on a model complying (39.7 D4 says the same in its own words). It is delivered and fenced: 39.7 records AC4 as PASS with mutants m6, m7 and m17 red.
- AC6's evidence requirement cannot be satisfied without a control arm that reproduces the deletion, and no such fixture is known to exist. More mitigation runs cannot supply it (39.7's record: "it cannot create the contrast that condition (ii) requires").

**What this decision is not.** It does not say AC6 passed. The verdict stays INCONCLUSIVE. It does not say the mitigation works: the **behavioural half of the mitigation — AC2's `persistent_facts` override and AC3's in-block tool-managed line, which exist to make a model leave the blocks alone — was never demonstrated.** The six runs cannot show it, because the control arm never deleted anything for the mitigation to prevent. All that was demonstrated is that, on three fixtures of this third shape, neither arm deleted the blocks. The structural half (AC1–AC5, AC7) is delivered and tested; what is accepted without evidence is the claim that the behavioural half has any effect.

**The load-bearing sentence: the decision is defensible because the deterministic half of the protection does not depend on a model complying.** The three structural criteria that *are* demonstrated — AC4's repair, AC5's import-only `CLAUDE.md` rule and AC7's fence — are what the project is actually relying on; the behavioural half was never shown to work, and the run count is not the argument. What that reliance looks like, stated so that it can be judged: AC4's repair restores the **`ma-agents` block only** (the `ma-standards` block is `ma-standards-apply`'s — 39.7 Q1, still open), only on the **next `install` or `update`**, and was proven against a **constructed** fixture built to the shape 36.7 described for its run 1 (39.7 D9), not against a measured adoption output.

### Consequences

1. **39.7's AC6 PASS rule is superseded.** From this story on, the project no longer waits on a reproducing control run. Only the PASS rule and the "fence stays closed until a fixture or run count that does reproduce it is found" clause are superseded, and 39.7's "Re-run at the 39.5 gate: yes" for AC6 is declined (below); the six-run record, its verdict and its fixtures stand as history.
2. **The `39-7-adoption-block-protection` row becomes eligible to move to `done`.** That row is what `scripts/release-fence.js` reads, so moving it opens the fence for a `latest` publish.
3. **The six runs are NOT repeated at the 39.5 gate.** 39.7 marked AC6 "Re-run at 39.5: yes". That was considered and declined, not dropped: the same design on the same committed fixtures would reproduce the same inconclusive result, because nothing about the fixture situation changes between now and GA. 39.5 carries AC6 as accepted-inconclusive.
4. **Story 39.5 is unblocked on this axis** — and only on this axis (see AC5).

## Acceptance Criteria

1. **The decision is recorded, with its date, author and reasoning, and does not read as a PASS.** This file carries the decision (above) with the date `2026-12-12`, the author, and the reasoning; it states the 39.7 verdict as **INCONCLUSIVE** in the words 39.7 uses, cites condition (i) as met by M1–M3 and condition (ii) as unmet by C1–C3, and states that the behavioural half of the mitigation was never demonstrated. PASS: a reader of this file alone can answer "did AC6 pass?" (no), "what was accepted instead?" and "what was never shown?". No sentence in this file, the tracker comment or the 39.5 text says AC6 passed or that the mitigation is proven.
2. **39.7's AC6 is cited as superseded, with a pointer in both directions, and 39.7 is not edited.** Forward pointer: this file cites `39-7-adoption-block-protection.md` AC6 by path and commit (`24eeb54`) as superseded in the two respects named in Consequence 1. Reverse pointer: Story 39.7's file stays as history, so its AC6 text, its record and its questions are not edited. The one exception, authorised by the PO's coordinator, is its `Status:` line, set per AC3; the pointer from 39.7's side otherwise lives in the **tracker row's comment** for `39-7-adoption-block-protection` (AC3), in 39.5's text (AC5) and in `epics.md` (AC6). PASS: the delivering change's diff of `39-7-adoption-block-protection.md` is that one line and nothing else, and no other story file whose tracker row is `done` is touched; and a grep of the tracker for `39-8` finds the 39-7 row's comment.
3. **The tracker moves.** In `_bmad-output/implementation-artifacts/sprint-status.yaml`, the `39-7-adoption-block-protection` row moves `backlog` → `done`, and its comment gains a leading note, in the file's existing `Prior note:` style, that it is `done` **by the PO's acceptance of AC6 as INCONCLUSIVE (Story 39.8, 2026-12-12), not by AC6 passing**, with the verdict word `INCONCLUSIVE` in it. The existing comment is kept after it as history. The `39-8-ac6-supersession` row (added `backlog` by the drafting PR) moves to `done` in the same change. `backlog` to `done` in one move is correct: `review` would mean evidence waiting to be read, and here the evidence has been read and a decision taken. **The 39.7 story file's `Status:` line is set to `done` in the same change, with one clause saying done by the 39.8 acceptance and not by AC6 passing**, so the header and the row never disagree. PASS: the diff touches those two rows and no other; line endings preserved. **Not done by the PR that drafts this story**: the move is this story's delivery, and the decision is the PO's to confirm before a row says `done`.
4. **The release fence is shown to open as a result.** `scripts/release-fence.js` reads that row. Evidence, recorded in the verification record, both runs against the tracker as it stands at each point: before the move, `node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'latest'}))"` returns one blocker naming `39-7-adoption-block-protection` and `backlog` (observed at `24eeb54`: one blocker); after the move it returns `[]`. A `beta` tag returns `[]` in both. `node scripts/publish-npm.js --tag latest --dry-run` is also recorded: its refusal must no longer name the 39.7 row. It is **expected** to still refuse for the FR281 version rule (`4.0.0-beta.1` is a pre-release and may not take `latest`); that refusal is correct and untouched. PASS: both outputs pasted. **The fence opening is not a release** — nothing is published, no tag is pushed, and `scripts/release-fence.js` and `scripts/publish-npm.js` are not edited.
5. **Story 39.5's precondition text is reconciled.** `39-5-release-gate-ga.md` is `backlog`, so editing it is allowed. Its text that makes 39.7's AC6 the thing that gates the row — the "Also blocked on: Story 39.7" line, the precondition 3 paragraph, T1b ("Story 39.7 AC6 … is the part that gates it") and AC1 ("Story 39.7 is `done`, and AC1–AC7 are re-asserted") — is changed to say: 39.7 is `done` by the 39.8 acceptance; 39.7 AC1–AC5 and AC7 are re-asserted at the gate; **AC6 is not re-asserted as a PASS** and is carried as the INCONCLUSIVE 39.8 accepted. The unblocking is stated as **only on the 39.7 axis**: 39.5 is still blocked on BMAD-METHOD reaching GA upstream and on 36.7's GO-39.5, and AC1's "never waived" rule is unchanged for those. PASS: the diff of 39.5 is those passages and nothing else; 39.5 still says it cannot start.
6. **The epic's own index shows the supersession.** `_bmad-output/planning-artifacts/epics.md` gains one line for 39.8 beside 39.7's, in the same form as its neighbours, and the Wave 3 line names 39.8. PASS: the diff is those lines.
7. **The fence's words match the decision, and its behaviour is unchanged.** In `scripts/release-fence.js`, the docstring and the refusal text say the row is waiting on **a human having accepted the adoption evidence**, and cite Story 39.8 as what settled it. The refusal no longer tells the operator to produce a control run that reproduces the deletion. Fail-closed behaviour is untouched (unreadable tracker, missing row, duplicate rows, any status other than `done`), and every existing test stays green, including any that assert on the refusal text. PASS: the diff is comments and message strings only, and the full suite for the fence passes before and after. This is a small contained change and does not reopen 39.7.
8. **Nothing else changes.** The delivering change touches this story file, `sprint-status.yaml`, `39-5-release-gate-ga.md`, the `Status:` line of `39-7-adoption-block-protection.md`, `epics.md` and `scripts/release-fence.js` (comments and message text). No test, fixture or other code. PASS: `git diff --name-only main...HEAD` lists those paths only.

## Tasks / Subtasks

- [x] T1 Have the PO confirm the decision text above
- [x] T2 Move the `39-7-adoption-block-protection` row to `done` with the leading note; add the `39-8` row as `done` (AC3) — **in the delivering change, after T1**
- [x] T3 Run `publishBlockers` before and after, and the `publish-npm.js --tag latest --dry-run` dry run; paste the outputs (AC4)
- [x] T4 Reconcile 39.5's four passages (AC5)
- [x] T4b Set 39.7's `Status:` line to `done` with the one-clause basis (AC2, AC3); add the `epics.md` line (AC6 — already delivered by the drafting PR #211)
- [x] T4c Reword the fence's docstring and refusal text; run its tests before and after (AC7)
- [x] T5 Check the diff is the AC8 paths, and that 39.7's diff is its Status line only (AC2, AC8)
- [x] T6 Write the verification record

## Dev Notes

- **D1 The decision accepts an inconclusive; it does not convert it.** Every place that cites AC6 keeps the word INCONCLUSIVE. 39.7's record already says "Not rounded up to PASS"; this story must not do the rounding for it.
- **D2 Two halves of the protection, and which one is evidenced.** Structural: AC2 (override), AC3 (in-block line), AC4 (repair), AC5 (import-only rule), AC7 (fence) — delivered, with mutant coverage in 39.7. Behavioural: whether AC2 and AC3 change what a model does. AC4 is the half that does not rely on the model, and it is the half this decision rests on. AC4's own limits (ma-agents block only; next install/update; constructed fixture) are carried into the PO's decision above rather than left for the reader to find.
- **D3 Do not attribute the 36.5 / 36.7 deletion to `v7.2.0`.** 39.7 D1 stands. The cause between 36.5 and 36.7 is still undetermined between model variance and fixture bytes; 36.7's control with the pin's skill text ruled out the GA text. Accepting AC6 as inconclusive leaves that open.
- **D4 The tracker row is the fence's whole input.** `release-fence.js` reads only that row and fails closed on anything it cannot read. So the row's comment is where a later reader finds out *why* it says `done`; that is why AC3 puts the basis there.
- **D5 No-retroactive-edit rule.** 39.7 is not edited apart from its `Status:` line (AC3). Its Q5 still reads as open; that is history, and the tracker comment and this file are the current statement.

## Out of scope

- Editing Story 39.7's AC6 text, its record or its questions. Only its `Status:` line changes (AC3).
- Any fixture search to make a control arm reproduce the deletion (39.7 Q5 option 1), and any further adoption runs. If the PO later wants that evidence, it is a new story.
- Q1 of 39.7 (who restores the `ma-standards` block), Q2 (the standalone-extensions case), Q4 (the contract validator's marker prefix). Still open and unchanged by this decision.
- Any change to `scripts/release-fence.js` beyond AC7's wording, and any change to `scripts/publish-npm.js`.
- Publishing anything. `4.0.0` on `latest` remains Story 39.5's, behind the upstream GA tag and 36.7's GO-39.5.

## Decisions on the draft's open questions

Answered 2026-12-12 and applied above: author line is "Alon Mayaffit, PO"; the fence's stale wording is fixed in this story (AC7); the six runs are not re-run at 39.5 (Consequence 3); `epics.md` gets a 39.8 line (AC6); `backlog` to `done` in one move is correct, with 39.7's `Status:` line set to match (AC3). No questions remain open on this story. 39.7's own Q1, Q2 and Q4 stay open and are out of scope.

## Verification record

**Drafting.** This story was drafted 2026-12-12 on branch `docs/39-8-ac6-supersession` from `main` at `24eeb54`. **No tracker row other than the new `39-8` row was added or moved by the drafting change**, `39-7-adoption-block-protection` included, and the fence was still shut (the one edit made alongside the draft is the `epics.md` line, AC6): `publishBlockers({tag:'latest'})` at `24eeb54` returned one blocker.

**Delivery.** Delivered 2026-12-12 on branch `feat/39-8-open-the-fence` from `main` at `f30d819`.

### AC-by-AC

| AC | Verdict | Evidence |
| --- | --- | --- |
| AC1 the decision is recorded and does not read as a PASS | **PASS** | The `### The PO decision (2026-12-12)` section above, unchanged by this delivery: date, author (`Alon Mayaffit, PO`), reasoning, condition (i) met by M1–M3, condition (ii) unmet by C1–C3, and the explicit "the behavioural half … was never demonstrated". Checked by reading, not by a grep for one phrasing: `git diff main..HEAD \| grep -c "^+.*AC6"` → 20 added lines mention an AC6. Fourteen carry an explicit qualifier (`INCONCLUSIVE`, `not by AC6 passing`, `did not pass`, `not re-asserted as a PASS`, `superseded`). The other six were each read: three are **this story's own AC6** (the `epics.md` criterion, a different AC6 entirely), one is the drafting note, one is the pasted *before* blocker output quoting the old refusal verbatim as history, and one is the fence docstring's mid-sentence line that the next line qualifies. **No added line in any of the five files asserts that 39.7's AC6 passed or that the mitigation is proven.** |
| AC2 39.7 cited as superseded, both directions, 39.7 not edited | **PASS** | Forward pointer: this file cites `39-7-adoption-block-protection.md` AC6 at `24eeb54`. Reverse: `git diff --numstat main..HEAD -- _bmad-output/implementation-artifacts/39-7-adoption-block-protection.md` → `1  1`, and the full diff of that file is the `Status:` line and nothing else (pasted below). The 39.7-side pointer lives in the tracker row's comment: `grep -n '39-7-adoption-block-protection:' sprint-status.yaml` → one row, line 549, whose comment names `Story 39.8` and the path `_bmad-output/implementation-artifacts/39-8-ac6-supersession.md`. |
| AC3 the tracker moves | **PASS** | `sprint-status.yaml`: `39-7-adoption-block-protection` `backlog` → `done` with a leading note naming the basis (`DONE 2026-12-12 BY ACCEPTANCE, NOT BY AC6 PASSING`, verdict word `INCONCLUSIVE` present), existing comment kept after `Prior note:`; `39-8-ac6-supersession` `backlog` → `done`. `git diff --numstat` → `3  3`. **Three rows, not the two AC3 names**: `39-5-release-gate-ga` is also corrected, on the same authorisation that widened AC8. Its comment read `39-5 is now BLOCKED-ON 39-7 … re-asserts 39-7 AC1-AC7`, and after this story both halves are untrue. The coordinator's words: *"AC3's PASS condition naming two rows is not a reason to leave a third one saying something untrue."* The correction says the 39-7 blocker is cleared **on that axis only**, that 36.7's GO-39.5 and AC1's never-waived rule stand, that the gate re-asserts 39.7 **AC1–AC5 and AC7**, that 39.7's AC6 is carried as the accepted INCONCLUSIVE and not re-asserted as a PASS, and it names the two sentences of its own `Prior note:` that it supersedes. Line endings preserved, checked directly rather than inferred: after the edit the file has 559 CRLF and 0 bare LF, and `file` still reports `with CRLF line terminators`. 39.7's `Status:` line set to `done` with the one-clause basis. |
| AC4 the fence is shown to open | **PASS** | Outputs below. |
| AC5 39.5's precondition text reconciled | **PASS** | `git diff main..HEAD -- …/39-5-release-gate-ga.md` touches exactly four passages: the `Also blocked on:` line, precondition 3, AC1, T1b. Each says 39.7 is `done` by the 39.8 acceptance, re-asserts 39.7 AC1–AC5 and AC7, carries 39.7's AC6 as accepted-inconclusive and **not** as a PASS, and states the unblocking is on the 39.7 axis only. 39.5 still says it cannot start: its `Status: backlog`, precondition items 1 and 2, AC1's never-waived rule, T1 and the `Verification record` ("Not started, and **cannot start**") are untouched, and T1b stays unticked because re-asserting 39.7's ACs is still this gate's own work. Precondition 3 is marked **satisfied, not waived**, and says so in those words, so it cannot be read later as a waiver. |
| AC6 epics.md shows the supersession | **PASS (already delivered)** | `epics.md` line 5986 carries the 39.8 entry and line 5990 reads `Wave 3: 39.7, 39.8` — both landed with the drafting PR #211, as this file's drafting note records. No further edit was needed, so this delivery does not touch `epics.md`. |
| AC7 the fence's words match the decision, behaviour unchanged | **PASS** | `git diff main...HEAD -- scripts/release-fence.js` is the docstring's `WHY A TRACKER ROW` paragraph plus a new `WHAT SETTLED IT` paragraph, and one refusal string. No control-flow line, no change to `publishBlockers`'s return shape, no change to the fail-closed branches. `node test/adoption-block-protection.test.js` → **50 passed, 0 failed** (same count as on `main`). Fail-closed re-run by hand after the move: unreadable tracker, missing row, duplicate contradictory rows and a non-`done` status each still return exactly one blocker. No test asserted the old wording, so no assertion was updated. |
| AC8 nothing else changes | **PASS, against a list widened by one file — see below** | `git diff --name-only main..HEAD` → the five AC8 paths (`39-5-release-gate-ga.md`, `39-7-adoption-block-protection.md`, `39-8-ac6-supersession.md`, `sprint-status.yaml`, `scripts/release-fence.js`) **plus `test/adoption-block-protection.test.js`**. `epics.md` is absent because AC6 already landed in PR #211. No fixture and no other code. |

#### AC8 widened by one named file: `test/adoption-block-protection.test.js`

**Authorised 2026-12-12 by the PO's coordinator, in the same chain that carried the PO decision this story records, and written down here because scope changes that live only in a conversation are how holes get kept.**

AC8 says the delivering change touches no test. That was written before anyone knew that **the row's own move would make a mutant permanently unkillable**. The first attempt at this delivery honoured AC8, reported 22/23 with m11 surviving, and logged it as a follow-up. The coordinator overrode that:

> *"A permanently vacuous mutant on the integration point of the control that guards every `npx ma-agents` publish is the same defect [as Story 40.4's stale mutant anchor and 39.7's own m8], and AC8 was written before we knew the row's own move would create it. Scope that protects a hole is not worth keeping."*

The widening is **one file and two changes**, both inside the AC7 fence's own test section, and it adds no production code:

1. **m11's killer can fail again.** The old case spawned the shipped `publish-npm.js` against the **live** repository root and asserted the fence's refusal only `if (LIVE.status !== DONE)`. Correct while the row could still say `backlog`; permanently vacuous once it said `done`, because a tracker row does not move backwards. Replaced by **`scratchPublishRoot({version, row})`**, which copies `scripts/publish-npm.js`, `scripts/release-fence.js`, `package.json` and a tracker into a temp root with **both** inputs pinned — so a case can exist in which the **fence is the only thing refusing**, which is the only context where m11 is observable. It is still a spawn of the real script, so a mutant that leaves the `require` and the identifier in place still dies; it was **not** weakened into a grep. `node scripts/run-39-7-mutants.js` → **23/23 red**, m11 among them.
2. **The `4.0.0` fall-through is disarmed, by the same change.** Stated explicitly because it was asked for: **no case spawns the script against the live root any more.** The old live-root case would, at Story 39.5's version bump, have found `decide()` no longer refusing and the fence already open, fallen through to a real `npm publish --dry-run`, reached the registry from a unit test and silently stopped asserting its point. The two replacements pin the version (`4.0.0` and `4.0.0-beta.1`) and the row (`backlog` and `done`), so neither the bump nor the row can disarm them. Belt and braces: `spawnPublish` also takes `npm` off the `PATH`, so if a future mutant ever walks past every refusal it fails to find npm instead of reaching the registry.

The second case is new coverage the story earned: with the row `done`, the refusal **must not name the 39.7 row** and the FR281 pre-release rule **must** still speak. That is AC4's property, now a test rather than a pasted output.

### AC4 — the fence opening

Before the move, on this branch at `f30d819`:

```
$ node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'latest'}))"
[
  "Story 39-7-adoption-block-protection is `backlog` at sprint-status.yaml:549, not `done`. Story 36.7's GA re-gate (verdict STOP, blocking item 4) requires the adoption mitigation to be finished before 4.0.0 goes to dist-tag `latest`: the default adopt proposal was observed deleting the installer's own block from AGENTS.md and CLAUDE.md. Finish Story 39.7 — AC6 included, which needs a control run that reproduces the deletion — and move the row."
]
$ node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'beta'}))"
[]
```

After the move:

```
$ node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'latest'}))"
[]
$ node -e "console.log(require('./scripts/release-fence.js').publishBlockers({tag:'beta'}))"
[]
```

The shipped script, after the move:

```
$ node scripts/publish-npm.js --tag latest --dry-run
publish refused: refusing to publish the pre-release 4.0.0-beta.1 on dist-tag `latest` (FR281). A pre-release goes on `beta`; `latest` is for a 4.0.0 released by Story 39.5 on an upstream GA tag.
(exit 1)
```

That refusal **no longer names `39-7-adoption-block-protection`**, which is what AC4 and 39.5's T1b asked for. It still refuses, on the FR281 pre-release version rule, and that refusal is correct and untouched: `4.0.0-beta.1` may not take `latest`, and only Story 39.5 publishes `4.0.0`. **Nothing was published and no tag was pushed.**

### Suites

| Command | Result |
| --- | --- |
| `node test/adoption-block-protection.test.js` | **51 passed, 0 failed** (50 before the m11 fix) |
| `node test/release-gate-epic-31.test.js` | 43 passed, 0 failed — the Epic 31 census did **not** move (this change adds no file) |
| `node scripts/run-39-7-mutants.js` | **23/23 red**, m11 among them |

### The m11 mutant: it survived, and it was fixed rather than filed

Recorded in full because the first attempt at this delivery got it wrong, and the correction is the point.

**What happened.** The row moving to `done` made **m11, "the publish script stops calling the fence"** (`refusals.push(...publishBlockers({ tag: args.tag }))` → `refusals.push()`) survive, taking the harness from 23/23 to 22/23. It had been killed by the last line of `the SHIPPED publish script refuses --tag latest`:

```js
if (LIVE.status !== DONE) assert.match(r.stderr, new RegExp(STORY_ROW));
```

Conditional **by design** — the file's `LIVE` note rightly refuses to write a test that says "the fence is shut", which would go red forever the moment the row moves to `done`. But with the row `done` the fence emits nothing, the `decide()` pre-release rule satisfied the exit-1 and `publish refused:` assertions on its own, and deleting the fence call changed nothing the case could see. And **permanently**: a tracker row does not move backwards.

**What was done about it.** The first attempt honoured AC8, reported the gap and filed it as a follow-up. The PO's coordinator overrode that and widened AC8 by this one named file — see the AC8 row above for the authorisation and the reasoning. The diagnosis was right and the disposition was wrong: a permanently vacuous mutant sitting on the integration point of the control that guards every `npx ma-agents` publish is the same defect as Story 40.4's stale mutant anchor and 39.7's own m8, and a story's scope boundary is not a reason to ship one.

**The fix, and why it holds.** Both inputs that decide what the script prints — `package.json`'s version (the FR281 rule) and the tracker row (the fence) — are now pinned per case by `scratchPublishRoot({version, row})`. That makes a case exist in which the **fence is the only thing refusing** (`version: '4.0.0'`, `row: 'backlog'`): `decide()` returns ok and contributes nothing, so every byte of the refusal comes from the fence and m11 cannot hide behind the version rule. The real script is still spawned, so the mutant that leaves `require('./release-fence')` and the `publishBlockers` identifier in place still dies — the assertion was not weakened into a grep. Confirmed: `node scripts/run-39-7-mutants.js` → **23/23 red**, with `| m11 | AC7 | the publish script stops calling the fence | RED — adoption-block-protection.test.js: exit 1, 1 failing (MUTANT m11) |`.

**The `4.0.0` fall-through is disarmed by the same change** — stated explicitly, as asked. **No case spawns the script against the live repository root any more.** The live-root case was the hazard: at Story 39.5's version bump the FR281 refusal disappears, the fence is already open, and it would have fallen through to a real `npm publish --dry-run` — a unit test reaching the registry and silently no longer asserting its point. Its replacements pin the version and the row, so the bump cannot arm them; and `spawnPublish` takes `npm` off the `PATH` so that a future walk-past fails to find npm rather than reaching the registry.

A second case came with it, covering what this story actually delivered: with the row `done`, the refusal **must not name the 39.7 row**, and the FR281 pre-release rule **must** still speak. AC4's property as a test, not only as a pasted output.

### Findings recorded, not fixed

From the self-review (`bmad-code-review`: Blind Hunter, Edge Case Hunter, Acceptance Auditor). The two that mattered — m11 and the `4.0.0` fall-through — were fixed above, and the stale `39-5-release-gate-ga` row was corrected (see AC3). What remains is one finding that needs no action, because it is an accurate description of where the project now stands:

1. **The fence is now the only mechanical check on a `latest` publish, and it is open.** The two preconditions 39.5 still carries — an upstream GA tag and 36.7's GO-39.5 — have no mechanical check anywhere; `publishBlockers` is called from exactly one place and now returns `[]`. Until Story 39.5, the only thing refusing a `latest` publish is the `-beta.N` suffix in `package.json`. That is the intended shape of the decision — 39.5 owns the GA gate, by record and by release owner, not by script — but it should be a conscious state, not a surprise.
