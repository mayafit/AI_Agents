# Story 39.7 — Adoption must not take our managed blocks apart: declare them tool-managed, repair them deterministically, and prove it

Status: backlog
Blocked on: none (37.2 and 39.2 are `done` and cannot absorb this; see Context). Blocks 39.5.
Wave: 3 (Epic 39; precedes 39.5, which moves to Wave 4)

**FR:** FR301 (block ownership: the installer owns the `ma-agents` block, `ma-standards-apply` owns the `ma-standards` block), FR298 (the install sequence writes it), FR302 (`status` reports it), FR303 (every file we write passes the contract validator). **NFR:** NFR84 (the gate set), NFR2 (no silent loss of a user's file). **Decisions:** P5-11.10 (installer sequence and ownership), P5-13.4 (`resolve_customization.py --check` as the validation of a file we write). **Source:** `epic-runs/epic-36/36-7-ga-regate.md` AC6 and AC7 blocking item 4 (2026-12-11); the mitigation this delivers is the one Story 36.5 proposed in its AC9 finding, mitigation (b), now required for **both** `AGENTS.md` and `CLAUDE.md`.

## Story

As the **ma-agents release owner**,
I want our two managed instruction blocks declared tool-managed to the adoption flow, carried as such in their own bytes, and restored deterministically when something removes them anyway, with the protection proved by controlled runs rather than by one lucky run,
so that `4.0.0` can go to dist-tag `latest` without the default BMAD adoption proposal deleting the installer's own block from the files it just wrote.

## Context

Story 36.5 ran upstream's `bmad-project-context` skill in `adopt` intent twice against a scratch project holding the `ma-agents` and `ma-standards` blocks. `AGENTS.md` survived in both runs; `CLAUDE.md` did not — both runs deleted both blocks from it and reduced the file to `@AGENTS.md`. 36.5 recorded that as a UX defect with two proposed mitigations:

- **(a)** do not write a block into `CLAUDE.md` when it holds an `@AGENTS.md` import and `AGENTS.md` already holds the same block;
- **(b)** a `persistent_facts` line on `bmad-project-context` naming both blocks as tool-managed — retain in place; never de-duplicate, relocate, rewrite or override them — checked by the 36.4 classifier. (36.5 writes "relocate or override"; 36.7 writes "relocate, rewrite or" — the fact this story writes names all of them, so neither reading is lost.)

36.5 named Stories 37.2 and 39.2 as the owners of that design input. Both are `done`.

Story 36.7 re-ran the two adopt runs at BMAD GA (`v7.2.0`, `c978bf85…`) and the result got worse: **both GA runs deleted our blocks from `AGENTS.md` as well**, leaving no `ma-agents` or `ma-standards` marker pair in the file, and reduced `CLAUDE.md` to `@AGENTS.md` (sha256 `336cc4fb…`) exactly as in 36.5.

**The GA skill text is not the cause.** 36.7 ran a third, control run on a byte-identical clone of run 1's project using the **pin's** `SKILL.md` and references (`e734d3a`). It removed both marker pairs too. So the regression must not be attributed to `v7.2.0`; it is not a v7.2.0 regression, and nothing in this story may say that it is.

**What the re-gate could not determine.** With the GA skill ruled out, two causes remain and the three runs cannot tell them apart:

1. run-to-run model variance;
2. the scratch fixture — 36.7 rebuilt it to 36.5's description, but its bytes differ (`AGENTS.md` `79105ceb…` at 36.7 against 36.5's `f5d85454…`).

Either way, 36.7's conclusion stands: **the 36.5 `AGENTS.md` PASS was not a stable property.** That is why this story may not be satisfied by "run adopt once and check the block survived": a single surviving run is exactly the observation 36.5 already made and 36.7 overturned. The protection has to be structural, and the evidence has to be controlled (AC6).

36.7's verdict is **STOP**, and this is its blocking item 4: a `4.0.0` on dist-tag `latest` must not ship while the default adopt proposal deletes the installer's own block. 37.2 and 39.2 are done, so under the no-retroactive-edit rule the delta gets this new story.

**Why Epic 39 and not Epic 37.** The mitigation has to cover **both** blocks in **both** files from a single writer. `ma-standards-apply` (37.2) owns only the `ma-standards` block and ships in `ma-bmad-extensions`, which a project may install without the installer; the installer (Epic 39) is the component that is always present in a 4.x install, already writes project-scoped files (`.ma-agents/`, `uv.toml`, the instruction block), already owns the `ma-agents` block (FR301), and is the thing 39.5 releases. The blocked release is 39.5's. One hand-off remains open and is named as a PO question below: the standalone-extensions case, where the modules are installed by `npx skills add` with no `ma-agents` installer in the project.

## Acceptance Criteria

Each AC states **Re-run at the 39.5 gate**: `yes` means Story 39.5 re-asserts it.

1. **`persistent_facts` is a declared key on `bmad-project-context` at the pinned core — verified, not assumed.** (Re-run at 39.5: yes.) Against the bundled snapshot at `bmadRef.core`, `bmad-project-context`'s `customize.toml` is read and the table and key the override will use are recorded verbatim, together with whether that skill ships a `workflow.md` (which decides whether `render_skill.py` would HALT on a bad key). PASS: a test that reads the key from the snapshot and fails if it is absent or moves. **If the key is not declared, this story writes nothing to that file and returns to the PO with the finding** — an undeclared key is never written (FR303).
2. **The installer writes the override, idempotently and removably.** (Re-run at 39.5: yes.) `install` and `update` write `<project-root>/_bmad/custom/bmad-project-context.toml` with the declared key set to a fact naming, by marker pair and by file, the `ma-agents` and `ma-standards` blocks in **`AGENTS.md` and `CLAUDE.md`** as tool-managed: retain in place; never de-duplicate, relocate, rewrite or delete. The key line is bracketed by the installer's own marker pair, in the key-level form Story 38.3 established. PASS: write; re-run reports `unchanged`; a user value already in that key is a **collision** — the file is left byte-identical and the collision reported; `uninstall` removes exactly the bracketed region and nothing else (hash the rest of the file); the written file passes both `resolve_customization.py --check` (P5-13.4) and the 36.4 contract validator. Mutants: swallowed `--check` error; a second write duplicating the region; an uninstall that takes a neighbouring line.
3. **Each block states its own status in its own bytes.** (Re-run at 39.5: yes.) The first line inside each managed block's markers, in every file the writers write, says the block is tool-managed and must be left in place — so the statement survives in a project with no `_bmad/` and in a file read on its own. PASS: the block-writer tests assert the line for both owners and every target file; a mutant removing it turns them red; the 36.5 coexistence suite (AC1–AC8, AC10) stays green with the line present.
4. **Deterministic repair, on the bytes adoption left behind.** (Re-run at 39.5: yes.) Because a `persistent_facts` fact is an instruction a model may ignore, the guarantee is the repair path. The fixture is **constructed**, not copied: 36.7 committed nothing and recorded the post-adopt `CLAUDE.md` by hash (`@AGENTS.md\n`, sha256 `336cc4fb…`) but the post-adopt `AGENTS.md` only by description — no `ma-agents` or `ma-standards` marker pair left, the `ma-standards` rules moved into a new `<!-- bmad:context -->` block, the trunk rule verbatim in run 1 and rewritten in run 2. The story builds the fixture to **run 1's** shape, commits it, and says so. On it, the next `install` or `update` restores the **`ma-agents`** block exactly once, in the installer's own position, leaves the user prose and the `bmad:context` block untouched, and produces no duplicate block and no second import line; a second run reports `unchanged`. PASS: the committed fixture, by hash, plus mutants for a double-append and for a restore that rewrites user prose. **The `ma-standards` block is a different owner's** (`ma-standards-apply`, FR301): this AC does not restore it, and the gap is PO question Q1.
5. **The `CLAUDE.md` import-only rule (36.5 mitigation (a)) is implemented, so the loop ends.** (Re-run at 39.5: yes.) When `CLAUDE.md` holds an `@AGENTS.md` import and `AGENTS.md` holds the block, the installer does **not** write its block into `CLAUDE.md`; it leaves the import. Removal still deletes a legacy block found there. PASS: the coexistence cases extended for both owners, the three-pass ordering case from 36.5 AC10 re-run on the reduced file, and a mutant that re-appends the block.
6. **Controlled adopt evidence — a count, with a control, not one run.** (Re-run at 39.5: yes.) *(If Q1 is answered "installer only", read "both blocks" below as "the `ma-agents` block", and record the `ma-standards` outcome per run as an observation rather than a PASS condition.)* At least **three** adopt runs with the mitigation in place and at least **three** control runs without it, in the same session and on the same day, same tool and same model (both recorded by id), on the same fixture (D3), each run fresh with nothing shared, following 36.5's scripted turns, approving the default proposal in full. Recorded per run, verbatim: the intent detected, every ledger line touching either block or either file, and the file hashes after approval. PASS requires **both**: (i) every mitigation run leaves both blocks byte-identical in both files; and (ii) **at least one control run reproduces the deletion**. If no control run reproduces it, the runs prove nothing about the mitigation: the result is recorded as **inconclusive**, not as a PASS, and AC7's fence stays closed until a fixture or a run count that does reproduce it is found.
7. **The release fence is mechanical.** (Re-run at 39.5: yes.) `4.0.0` does not go to dist-tag `latest` while this story is unfinished: the Epic 39 release-gate test fails a `latest` publish path while the `39-7` tracker row is not `done`, and 39.5's command list carries this story as a named precondition alongside 36.7's GO-39.5. PASS: the gate test, with a mutant flipping the row.
8. **No scope creep into the block texts.** (Re-run at 39.5: no.) Apart from AC3's line, the block texts are unchanged, and `.roomodes` stays a structural `customModes` entry matched by slug — never an HTML or YAML comment pair (36.5 AC10). PASS: a diff of the texts against the pre-story commit, and the `.roomodes` test.
9. **The record carries the uncertainty, and claims no cause the evidence does not support.** (Re-run at 39.5: no.) The verification record states that the cause of the `AGENTS.md` change between 36.5 and 36.7 is **undetermined** between model variance and the fixture bytes, that 36.7's control run with the pin's skill rules out the GA skill text, and therefore that this is **not** attributed to `v7.2.0`. PASS: the record says it, in those terms.

## Tasks / Subtasks

- [ ] T1 Read `epic-runs/epic-36/36-7-ga-regate.md` (AC6 and AC7 item 4), `36-5-agents-md-two-writer-test-v7.md` (AC9, AC10 and the finding), and the block writer and coexistence tests
- [ ] T2 Read `bmad-project-context`'s `customize.toml` at `bmadRef.core` and record the key and the `workflow.md` question (AC1); if the key is absent, stop and route to the PO
- [ ] T3 Implement the override write, collision, idempotence and uninstall, with `--check` and the 36.4 validator (AC2)
- [ ] T4 Add the tool-managed line to both owners' blocks and re-green the coexistence suite (AC3, AC8)
- [ ] T5 Build the post-adopt fixture from 36.7's recorded bytes and implement the repair path (AC4)
- [ ] T6 Implement the `CLAUDE.md` import-only rule and extend the coexistence cases (AC5)
- [ ] T7 Run the six adopt runs (three plus three controls), record them verbatim, and state the verdict including the inconclusive branch (AC6)
- [ ] T8 Wire the release fence into the Epic 39 gate test (AC7)
- [ ] T9 Tracker row; this file's verification record; commit, push, self-review with the `code-review` skill, PR

## Dev Notes

- **D1 Do not write that `v7.2.0` caused this.** 36.7's control run 3 used the pin's `SKILL.md` and references on a byte-identical clone and deleted the markers too. The GA skill text is ruled out as the cause. Any sentence in code comments, the record or the PR that calls this a v7.2.0 regression is wrong and will be rejected in review.
- **D2 What is undetermined.** Two candidate causes remain, and 36.7 could not separate them: run-to-run model variance, and the scratch fixture, whose `AGENTS.md` is `79105ceb…` at 36.7 against 36.5's `f5d85454…`. AC6's control arm exists precisely because of this: a mitigation arm on its own cannot distinguish "the mitigation worked" from "this run happened to behave like 36.5's".
- **D3 Fixture choice, and what to do when the 36.5 bytes cannot be reproduced.** Prefer 36.5's exact bytes (`AGENTS.md` `f5d85454…`, `CLAUDE.md` `e6dcfd8a…`). 36.5's file is a description, not a stored artifact; if those hashes cannot be reproduced, use 36.7's fixture (`79105ceb…` / `ac20e689…`), say in the record which was used and that the other could not be reproduced, and commit the fixture into the repository so the next re-run is byte-stable. The fixture drifting between runs is one of the two live hypotheses; do not let it drift again.
- **D4 A `persistent_facts` fact is an instruction, not an enforcement.** The skill may still propose a deletion, and a user may still approve it. AC4's repair path is the only part of this story that does not depend on a model complying, and it is the part the gate should lean on. Keep it independent of AC2: the repair must work in a project where the override file was never written or was removed.
- **D5 `bmad-facilitate`-style silent failure applies here too.** Whether `bmad-project-context` ships a `workflow.md` decides whether `render_skill.py` HALTs on a bad override key. AC1 records the answer; if it has none, the override is unguarded by the renderer and `resolve_customization.py --check` plus the 36.4 validator are the whole guard. Say which case holds in the record.
- **D6 Both files, both blocks, one writer.** 36.5's mitigation (b) named `CLAUDE.md`; 36.7 extends it to `AGENTS.md`. The fact text must name both marker pairs and both files explicitly — a generic "our blocks are managed" is not checkable and was not what the finding asked for.
- **D7 The standalone-extensions case is open.** A project that installs `ma-bmad-extensions` through `npx skills add` with no `ma-agents` installer gets the `ma-standards` block from `ma-standards-apply` and no override from anyone. This story does not close that case; it is PO question Q2 below. If the PO assigns the `ma-standards` half to the extension repository, that is another new story under Epic 37 — 37.2 is `done` and is not reopened.
- **D9 The post-adopt `AGENTS.md` is reconstructed.** 36.7 committed nothing and recorded that file by description, not by hash; only `CLAUDE.md` has one (`336cc4fb…`). AC4's fixture is therefore built, committed and labelled with the run it follows. Do not write "the fixture 36.7 produced" in the record — write "built to the shape 36.7 described for run 1".
- **D8 Do not loosen the 36.5 cases to make room.** AC3 adds a line inside the markers, which touches every coexistence assertion that hashes a block. Re-pin the hashes; do not relax an assertion to "contains".

## Questions for the PO

- **Q1 — who restores the `ma-standards` block?** The installer owns the `ma-agents` block (FR301); `ma-standards-apply`, in `ma-bmad-extensions`, owns the other. AC2's override and AC3's line cover both, because they are written once and read by the adopt flow, but AC4's repair path can only restore what its writer owns. Either the extension repository gets a matching repair path — a **new** story under Epic 37, since 37.2 is `done` — or the PO accepts that a removed `ma-standards` block is restored only by the next `ma-standards-apply` run. This story assumes the second until told otherwise, and AC6 records the `ma-standards` outcome either way.
- **Q2 — the standalone-extensions case (D7).** A project that installs the modules by `npx skills add` with no `ma-agents` installer present gets no override from anyone. In scope for a follow-up story, or accepted as a documented limitation of installing without the installer?
- **Q3 — how much evidence is enough?** AC6 asks for three runs plus three controls. More runs buy more confidence and cost real session time; fewer leave the variance hypothesis (D2) alive. Three plus three is this story's proposal, not a measured number.

## Testing

In `ma-agents`:

- The snapshot read of `bmad-project-context`'s `customize.toml` (AC1).
- Override write / re-write `unchanged` / collision / uninstall, each hashed, with `resolve_customization.py --check` and the 36.4 contract validator, plus the three mutants (AC2).
- Block-writer assertions for the tool-managed line, both owners, every target file, with a removal mutant (AC3).
- The committed post-adopt fixture and the repair path, by hash, with the double-append and prose-rewrite mutants (AC4).
- The extended `instruction-file-coexistence` cases for the import-only `CLAUDE.md`, including 36.5 AC10's ordering passes (AC5, AC8).
- The `.roomodes` structural case, unchanged (AC8).
- The Epic 39 release-gate fence with its tracker-row mutant (AC7).
- AC6 is a recorded [RUN] set, not a test: six runs, tool and model by id, hashes and ledger lines quoted.

## Out of scope

- Any edit to the 36.5, 36.7, 37.2 or 39.2 story files or their findings (36.7 AC8).
- Changing upstream's `bmad-project-context` skill, or carrying a patched copy of it.
- The standalone-extensions case and anything inside `ma-bmad-extensions` (D7, and the PO question).
- The block texts themselves beyond AC3's line (Epic 26 owns their content).
- The other 36.7 blocking items: the extensions re-pin (40.6), the bind re-target (40.3), the `required_skills` version decision (L3) and the `v7.2.1` decision.
- The 39.5 gate run itself.

## Verification record

Not started.
