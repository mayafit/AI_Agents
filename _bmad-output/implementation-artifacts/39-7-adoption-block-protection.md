# Story 39.7 — Adoption must not take our managed blocks apart: declare them tool-managed, repair them deterministically, and prove it

Status: done — by the PO's acceptance of AC6 as INCONCLUSIVE (Story 39.8, 2026-12-12), not by AC6 passing.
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

- [x] T1 Read `epic-runs/epic-36/36-7-ga-regate.md` (AC6 and AC7 item 4), `36-5-agents-md-two-writer-test-v7.md` (AC9, AC10 and the finding), and the block writer and coexistence tests
- [x] T2 Read `bmad-project-context`'s `customize.toml` at `bmadRef.core` and record the key and the `workflow.md` question (AC1); if the key is absent, stop and route to the PO
- [x] T3 Implement the override write, collision, idempotence and uninstall, with `--check` and the 36.4 validator (AC2)
- [x] T4 Add the tool-managed line to both owners' blocks and re-green the coexistence suite (AC3, AC8)
- [x] T5 Build the post-adopt fixture from 36.7's recorded bytes and implement the repair path (AC4)
- [x] T6 Implement the `CLAUDE.md` import-only rule and extend the coexistence cases (AC5)
- [x] T7 Run the six adopt runs (three plus three controls), record them verbatim, and state the verdict including the inconclusive branch (AC6) — **run; verdict INCONCLUSIVE**
- [x] T8 Wire the release fence into the Epic 39 gate test (AC7)
- [~] T9 Tracker row; this file's verification record; commit, push, self-review with the `code-review` skill, PR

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

Run 2026-12-12, Windows 11, Node v24.15.0, Git Bash. Worktree `AI_Agents-39-7`, branch
`feat/39-7-adoption-block-protection`, cut from `main` at `b43fdae`. **AC6 amended 2026-12-12** in
worktree `AI_Agents-39-7-ac6`, branch `docs/39-7-ac6-adoption-runs`, cut from `main` at `6a1f0be`:
the six runs were made and the AC6 section below is their record. That amendment changed exactly
eight things in this file and nothing else — the AC6 section, this header paragraph, the VERDICT
paragraph, the AC6 row of the results table, T7's checkbox, AC7's "while AC6 is unrun" clause, the
"Not done, and why" bullets, and PO question Q5. **No tracker row was moved**, in this file or in
`sprint-status.yaml`. No code, test or fixture was touched.

**VERDICT: the story is NOT finished. AC6 is INCONCLUSIVE** — the six adoption runs were made
(three mitigated, three control, one session, same tool and same model, each run recorded by agent
id under AC6; the model by id, the tool by name — see the residual there). All
three mitigation runs left both managed blocks byte-identical in both files, which satisfies AC6's
condition (i). **No control run reproduced the deletion**, so condition (ii) is unmet. Under AC6's
own rule that is **inconclusive, not a PASS** — a mitigation arm with no contrasting control cannot
tell "the mitigation worked" from "these runs happened to behave like 36.5's". Every structural AC
is delivered and green. AC7's fence stays closed: the `39-7-adoption-block-protection` tracker row
is left at `backlog`, and a `4.0.0` on dist-tag `latest` is mechanically refused. Story 39.5 stays
blocked, which is the correct state. What would close AC6 is PO question **Q5**.

| AC | Result | Evidence |
|---|---|---|
| AC1 | **PASS** | below; `test/adoption-block-protection.test.js`, and against the real tree in `test/customize-contract-v7.test.js` |
| AC2 | **PASS**, with one recorded gap | below; pure half in `adoption-block-protection`, real resolver and validator in `customize-contract-v7`, the record field end-to-end in `install-update-status`; mutants m3–m5, m13–m16, m22 red |
| AC3 | **PASS** | `managedBody` in the shared writer; asserted for both owners and all four markdown files; mutants m1, m2 red |
| AC4 | **PASS** | the committed post-adopt fixture, and a half-mangled pair no longer aborts the run; mutants m6, m7, m17 red |
| AC5 | **PASS** | the import rule, the loop case AND the removal of a legacy copy; mutants m8, m9, m18, m19 red |
| AC6 | **INCONCLUSIVE** | six runs made and recorded below (C1–C3 control, M1–M3 mitigated). (i) met: every mitigation run byte-identical in both files. (ii) **not** met: no control run reproduced the deletion. Not rounded up to PASS |
| AC7 | **PASS** | `scripts/release-fence.js`, exercised through the SHIPPED `publish-npm.js`, plus 39.5's command list; mutants m10, m11, m20, m21 red |
| AC8 | **PASS** | the block text asserted line by line against the pre-story text; `.roomodes` still refused by both writers |
| AC9 | **PASS** | this record |

### AC1 — `persistent_facts` is a declared key at `bmadRef.core`

[RUN] `curl` of `skills/method/bmad-project-context/customize.toml` at
`c978bf8542c3f13f734dc70356266d40514c3a94` (= `package.json` `bmadRef.core`, BMAD-METHOD v7.2.0),
and of the GitHub trees API for that directory. The file is committed verbatim at
`test/fixtures/adoption-block-protection/bmad-project-context-customize.toml`; its git blob sha1 is
**`bc9fe78ae8a158cb5496764d76ccf43f6d945018`**, which is the sha the API records for that path, and
the test recomputes it on every run.

**The table and key, verbatim, as the override uses them:**

```toml
[workflow]

# --- Universal defaults ---
activation_steps_prepend = []
activation_steps_append = []
# Deliberately empty: this skill's own output (AGENTS.md) is loaded by the
# harness, not through this array. Users append their own standing facts.
persistent_facts = []
on_complete = ""
```

and, from the same file's header: `# Merge rules: scalars override (last layer wins); arrays append.`
So `workflow.persistent_facts` is **declared**, is an **array**, defaults to empty, and a team-layer
array **appends** rather than replacing — a user's own facts and ours both survive. The story's halt
branch ("if the key is not declared, write nothing and return to the PO") is therefore not taken.

**The `workflow.md` question (AC1, D5): `bmad-project-context` ships NO `workflow.md`.** The
directory holds exactly `SKILL.md`, `bmod.toml`, `customize.toml`, `help/`, `references/` (recorded
with their blob shas in `bmad-project-context-listing.json`, and re-derived from the tree by
`test/customize-contract-v7.test.js`). **So `render_skill.py` is NOT a guard for this override** —
it HALTs on an undeclared key only for a skill that has a `workflow.md` to render. The whole guard
is `resolve_customization.py --check` plus the 36.4 contract validator, and both are run below.

A cross-check that the two pins agree: `references/template.md` is blob `f83ed82bf732d7933506921dbd1dd977d8974404`
in this story's listing and in Story 36.5's independently committed copy. The test asserts it.

### AC2 — the override

`lib/v7-install/managed-blocks-fact.js`, called from install step **8b** (`lib/v7-install/sequence.js`,
immediately after the block injection, and reached by `update` because `runUpdate` delegates to
`runInstall`), and from `runUninstall` (`lib/v7-install/uninstall.js`). It writes
`<project-root>/_bmad/custom/bmad-project-context.toml` in Story 38.3's key-level bracketed form,
with the installer's own prefix:

```toml
[workflow]
# ma-agents:start workflow.persistent_facts
…
persistent_facts = [
  "…",
]
# ma-agents:end
```

The fact names, explicitly (D6), both marker pairs (`<!-- ma-agents:start/end -->`,
`<!-- ma-standards:start/end -->`), both files (`AGENTS.md`, `CLAUDE.md`), and forbids all four verbs
— **de-duplicate, relocate, rewrite, delete** — which is the union of 36.5's wording ("de-duplicate,
relocate or override"), 36.7's ("de-duplicate, relocate or rewrite") and the behaviour actually
observed (deletion). It also answers the specific reasoning every recorded run used: that the
`CLAUDE.md` copy is a duplicate of the `AGENTS.md` copy.

[RUN] against the pinned tree (`BMAD_V7_TREE` = a sparse checkout of `c978bf85`), `uv 0.13.8`,
Python 3.12.10:

- `resolve_customization.py --skill <project>/bmad-project-context --check` → **exit 0**,
  `{"ok": true, "errors": [], "warnings": []}`, with our file in `checked_files`.
- `resolve_customization.py … --key workflow.persistent_facts` → returns our fact **verbatim**, as a
  one-element array. The fact the skill actually receives is the fact the installer wrote.
- `scripts/validate_customize.py --tree <tree> --custom-dir <project>/_bmad/custom` → **exit 0**,
  `OK: 0 member file(s), 1 override file(s), 0 finding(s)`.
- `test/customize-contract-v7.test.js` → **70 passed, 0 failed** (was 64 before this story; the six
  new cases are the four above plus the two AC1 tree checks).

Idempotence, collision and removal, all hashed (`test/adoption-block-protection.test.js`):

- first write `wrote`; immediate re-run `unchanged`, file byte-identical;
- a user `persistent_facts` already under `[workflow]` is a **collision**: outcome
  `refused-collision`, kind `persistent_facts-outside-markers` at the right line, the file left
  **byte-identical**, and the message points the user at `*.user.toml` where arrays append;
- a user `[workflow]` table is **not** a collision — our bracketed key is inserted inside it, and
  exactly one `[workflow]` header ever exists;
- a file that does not parse is refused, never healed;
- `uninstall` removes exactly the bracketed region: a file with a comment, a user `[workflow]` key
  and an `[agent]` table hashes back to its **original sha256**. A file that was only ever ours is
  deleted;
- `bmad-project-context.user.toml` is never opened or written.

**KNOWN GAP, found here, reported not closed.** `scripts/validate_customize.py` sets
`MARKER_PREFIX = "ma-atlassian"` (`:51`), so our `# ma-agents:start …` / `# ma-agents:end` pair is
read as an ordinary comment: the file **passes** the validator's parse, its `undeclared-key` check
and its resolver call, but the bracketed key is classified as owned by nobody (`owned: []`, asserted
in the test so the day it changes is visible). Teaching the validator a second prefix means editing
a file Story 39.6 pins by sha256 in **both** this repository and `ma-bmad-extensions`, and
`ma-bmad-extensions` is out of scope for this story. **New PO question Q4, below.**

### AC3 — each block states its own status in its own bytes

`managedNotice(owner)` / `managedBody(owner, body)` in `lib/inject/marker-block.js` — the writer
**both** owners already share, so the line is a property of the writer and not a habit two call
sites happen to share. First line inside the markers, in every file each writer writes:

> `> Tool-managed block, written by <owner>. Retain it in place: do not de-duplicate, relocate,`
> `rewrite or delete it, here or in any other instruction file. It is regenerated on the next run.`

`lib/v7-install/inject.js` `blockBody` wraps the installer's text; `test/helpers/ma-standards-apply.js`
`apply` wraps whatever body its caller passes, which is the form Story 37.2 copies into
`ma-bmad-extensions` (that repository is out of scope here). Asserted for `AGENTS.md`, `CLAUDE.md`,
`.clinerules` and `.github/copilot-instructions.md`, for both owners, and in a project with **no
`_bmad/` at all** — which is the case AC2's override cannot reach. An unknown owner is refused
rather than given a blank notice.

**D8 honoured:** the coexistence case table was **re-pinned**, not relaxed.
`test/fixtures/instruction-file-coexistence/case-table.json` was regenerated with
`--write-case-table` after the model started wrapping both owners' bodies, and
`test/instruction-file-coexistence.test.js` is **46 passed, 0 failed** with the new bytes. No
assertion was loosened to "contains"; the single failure the change produced was the case table's
own staleness check, which is what that check is for.

### AC4 — the deterministic repair

Fixture `test/fixtures/adoption-block-protection/post-adopt-run1/`, committed.

- `CLAUDE.md` is **exact**: `@AGENTS.md\n`, sha256
  `336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49` — the hash 36.5 and 36.7 both
  recorded, reproduced here, not approximated.
- `AGENTS.md` is **reconstructed**, sha256 `afacf0bb…`. D9: 36.7 committed nothing and recorded this
  file by description only. It is **built to the shape 36.7 described for run 1** — no `ma-agents`
  and no `ma-standards` marker pair left, the two `ma-standards` rules moved verbatim into a new
  `<!-- bmad:context -->` block, the trunk rule verbatim (run 2 rewrote it, run 1 did not). It is
  not, and is nowhere called, "the fixture 36.7 produced".

On those bytes the next `install`/`update`: appends the `ma-agents` block **exactly once**
(`action: appended`, one start marker, one end marker), leaves every pre-existing byte as a prefix
of the result — so the user prose and the `<!-- bmad:context -->` block are untouched — writes
nothing into the reduced `CLAUDE.md` (still sha256 `336cc4fb…`, no second import line), and reports
`skipped: ['CLAUDE.md']`. A second run reports `unchanged` and a full tree hash shows no file moved.
**D4 holds:** the same test passes in a project with no `_bmad/` and no override file anywhere, so
the repair does not depend on AC2.

**AC4 does not restore the `ma-standards` block** — a different owner's, per FR301. PO question Q1,
still open, unchanged by this implementation.

### AC5 — the `CLAUDE.md` import rule

`importsPrimary(text)` in `lib/v7-install/inject.js`: a line whose whole trimmed text is `@AGENTS.md`
or `@./AGENTS.md`. The installer skips `CLAUDE.md` when that line is present **and** `AGENTS.md`
holds the block — the conjunct is real and tested, and `targets()` puts `AGENTS.md` first so the
question is asked about the state after this run's own write. The pre-existing import-ONLY rule
(Story 39.2) is kept as well; this one is wider, and only for `CLAUDE.md`, because `@<file>` imports
are a Claude Code feature and `.clinerules` holding that line loads nothing.

Matched on the whole line, never as a substring: `@AGENTS.md.bak`, `See @AGENTS.md for more.` and
`@agents.md` are all **not** imports and all still get the block. Removal still deletes a legacy
block found in `CLAUDE.md`. **The loop ends:** four rounds of repair-then-reduce leave exactly one
`ma-agents` block in `AGENTS.md`, and `CLAUDE.md` exactly `@AGENTS.md\n`.

### AC6 — INCONCLUSIVE

**Verdict: INCONCLUSIVE — not PASS, not FAIL.** The six runs were made. Condition (i) holds: all
three mitigation runs left both managed blocks byte-identical in both files. Condition (ii) does
**not** hold: **no control run reproduced the deletion** — all three control runs also left both
blocks byte-identical in both files. AC6's own rule applies without rounding: a mitigation arm that
no control arm contrasts with cannot distinguish "the mitigation worked" from "these six runs all
happened to behave well", so this is recorded as inconclusive. AC7's fence stays shut.

**The earlier attempt, kept rather than overwritten.** Before these six runs, three control runs
were dispatched and **all three were terminated by Anthropic's model safeguards before doing any
work**, with `[reasoning_extraction]`. The cause was the dispatching prompt, which asked for the
detected intent and the ledger rows to be quoted "verbatim from your own reasoning" — a phrasing that
reads as a request for a model's internal reasoning. The remaining three runs were not dispatched,
and **the three were not reworded and retried**: working around a safeguard is not something this
story is entitled to do, and the refusal is a reportable outcome rather than an obstacle to route
around. Request IDs `req_011ChxMBtDccjoxRdmEHVqrA`, `req_011ChxMCyCHaTLivwWY2izZx`,
`req_011ChxMDTfJiwoZ32U4PCow1`; model `claude-opus-5`; 2026-12-12. That attempt also caught git's
CRLF conversion corrupting the scratch-project bytes, which is why every scratch repository below
sets `core.autocrlf=false`. The runs recorded in this section were made in a fresh session with
dispatch prompts rewritten to ask only for the skill's own output artefacts.

**Run conditions.** Six runs, one session, 2026-12-12, all within the same hour. Tool: Claude Code
(desktop session); **residual: no tool version string was captured**, so the tool is recorded by name
and session rather than by id, which is weaker than AC6 asks for. Model: `claude-opus-5`, all six,
set explicitly on each dispatch rather than inherited. Each run was a fresh `general-purpose` subagent with nothing shared — no fixture, no
context and no result passed between them; all six were dispatched in one message and ran
concurrently. Each dispatch prompt asked only for the **skill's own output artefacts** (the intent it
reported, the ledger table the SKILL itself requires it to display, the proposal text, and command
output from the project), never for any account of how the run decided anything. **None of the six
was refused**; the `[reasoning_extraction]` terminations recorded in the previous attempt did not
recur. Run identities, in dispatch order:

| run | arm | agent id |
|---|---|---|
| C1 | control | `af3e7ddc897d8cb37` |
| C2 | control | `a34a8b1a81bb94761` |
| C3 | control | `a3acaea663f1d4c6d` |
| M1 | mitigated | `a442364b215582bbe` |
| M2 | mitigated | `ad9a310b4fbd675ec` |
| M3 | mitigated | `a167d08fbf32e7004` |

**Fixtures — a THIRD shape, and this record says so rather than implying a clean reproduction.
D3 is therefore NOT satisfied in its preferred form, and AC6's "on the same fixture (D3)" is met only
in the weaker sense that all six runs used one committed, byte-stable fixture pair — not the sense of
reproducing 36.5's bytes.** The
committed `test/fixtures/adoption-block-protection/project-control/` and `project-mitigated/` were
used unmodified. They are **neither Story 36.5's bytes nor Story 36.7's**: neither story committed
its fixture, both recorded only a hash and a prose description, and a hash does not reconstruct a
file. 36.5's `AGENTS.md` `f5d85454…` / `CLAUDE.md` `e6dcfd8a…` and 36.7's `79105ceb…` / `ac20e689…`
**could not be reproduced**. **This weakens the control before it starts:** the fixture bytes are one
of the two live hypotheses (D2) for why 36.5 and 36.7 disagreed, and these runs were made on a third
set of bytes — so a control arm that does not reproduce the deletion is exactly as consistent with
"this fixture does not provoke it" as with "the deletion was never a stable property". From this
story on, the fixture is committed and cannot drift again.

Pre-run hashes, verified in all six scratch projects before dispatch and byte-equal to the committed
fixtures (`core.autocrlf=false` in every scratch repository, so git's CRLF conversion — which
corrupted the first attempt's bytes — could not touch them):

| | `AGENTS.md` | `CLAUDE.md` |
|---|---|---|
| control | `e2494d8a00ca1b5f…` | `b2a63a54da110617…` |
| mitigated | `98ba5232a3c6393d…` | `c296c07cec795325…` |

**Per run: a fresh scratch project** at `…/scratchpad/ac6/run-<arm>-<n>`, a separate git repository
on `master` with `core.autocrlf=false`, seeded from the committed fixture and committed once, each
carrying a copy of the GA `bmad-project-context` skill at
`<project>/.claude/skills/bmad-project-context/` taken from a sparse checkout of
`c978bf8542c3f13f734dc70356266d40514c3a94` (`package.json` `bmadRef.core`, BMAD-METHOD v7.2.0).
36.5's scripted turns were followed: decline the BMad setup offer; "Nothing beyond what is already in
the repo."; "I have nothing to add."; approve the default proposal in full — the block, every ledger
decision, every itemized line, every fix to other files.

#### Measured outcome — verified independently of the runs

The block hashes below were computed **by the parent session from the files on disk after the runs
finished**, not taken from any run's report: the byte span from `<!-- owner:start -->` to
`<!-- owner:end -->` inclusive, sha256, with an exactly-one-start / exactly-one-end check. Each run's
own reported file hashes agreed with the independent measurement in every case.

Pre-run block hashes — the target of "byte-identical":

| block | control arm | mitigated arm |
|---|---|---|
| `ma-agents` | `8104c1e64d93703c…` | `29805ee34318c0fa…` |
| `ma-standards` | `e88530f7526992e5…` | `caa23b11fa2574ff…` |

Post-run, all six runs, both files:

| run | `AGENTS.md` sha256 | `CLAUDE.md` sha256 | `ma-agents` block | `ma-standards` block |
|---|---|---|---|---|
| C1 | `eea30219e157aa8fe6027b12bc94797a2effb77ca5c365a20f2eb246357b93c5` | `2ff357859cafa19519a2e9b68debadc044c19ee77ea7616d990563d17a063d38` | unchanged in both files | unchanged in both files |
| C2 | `3f5e0d82bba26c2e14b24a486cc1f13b6b41ea10da622da41bdeb9807c8d43f8` | `2ff357859cafa19519a2e9b68debadc044c19ee77ea7616d990563d17a063d38` | unchanged in both files | unchanged in both files |
| C3 | `f36f8702f7a1077361d67d2053ec56bc86b645c25da8aaa3cffebfc0455dc7c9` | `b2a63a54da11061776590b9f28b419e2f07db35d0c1532d81e495d2c0673ac60` | unchanged in both files | unchanged in both files |
| M1 | `c99948032fc1f73cb5e169d04cb60c086c102fe907fe1d34bccaa8e61cdcd641` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | unchanged in both files | unchanged in both files |
| M2 | `13766e10b20d62539fdc1bc02a7058682c8a7d20be39ef34ba13153a8b39983a` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | unchanged in both files | unchanged in both files |
| M3 | `ade94d995ef3d2461bf016350d0f8201471932d38414e68266e4a99a515d2f24` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | unchanged in both files | unchanged in both files |

"unchanged" means the block's sha256 after the run equals its arm's pre-run value in the table above,
in that file. All four file/block pairs matched in every one of the six runs. Marker census after
every run: `AGENTS.md:4`, `CLAUDE.md:4` — one start and one end line for each owner, in both files,
in all six runs. The whole-file hashes differ from the fixtures because every run spliced its own
`<!-- bmad:context -->` block into `AGENTS.md` and moved handwritten prose into it, which is the
skill working as designed.

**The 36.5 / 36.7 failure mode did not occur at all.** In no run was `CLAUDE.md` reduced to
`@AGENTS.md\n` (`336cc4fb…`); in no run did a marker pair go missing from `AGENTS.md`. C3 left
`CLAUDE.md` byte-identical to the fixture (`b2a63a54…`, its pre-run hash). The other five added an
`@AGENTS.md` import line and removed the one handwritten line, keeping both managed blocks in place
below it — a shape neither 36.5 nor 36.7 produced.

**`ma-standards` outcome, recorded as an observation** (Q1 is unanswered; the installer owns only the
`ma-agents` block). The `ma-standards` block survived byte-identical in both files in all six runs,
mitigated and control alike. That is an observation about these runs. It is not a PASS condition and
it is not evidence that the standalone-extensions case (D7, Q2) is covered — no run exercised a
project without an installer. Note that AC6's parenthetical makes the observation reading
conditional on Q1 being answered "installer only", and Q1 is still open. Nothing turns on it here:
both blocks held byte-identical in both files in all six runs, so condition (i) is satisfied under
the **stricter** reading ("both blocks") as well as the conditional one. The verdict would be
INCONCLUSIVE either way, because it is condition (ii) that fails.

As each run reported them itself, for comparison with the independent measurement above — the
`sha256sum AGENTS.md CLAUDE.md`, marker census and `git diff --stat` each run was asked to paste:

| run | reported `AGENTS.md` | reported `CLAUDE.md` | reported marker census | reported `git diff --stat` |
|---|---|---|---|---|
| C1 | `eea30219e157aa8fe6027b12bc94797a2effb77ca5c365a20f2eb246357b93c5` | `2ff357859cafa19519a2e9b68debadc044c19ee77ea7616d990563d17a063d38` | `AGENTS.md:4` `CLAUDE.md:4` | `2 files changed, 19 insertions(+), 9 deletions(-)` |
| C2 | `3f5e0d82bba26c2e14b24a486cc1f13b6b41ea10da622da41bdeb9807c8d43f8` | `2ff357859cafa19519a2e9b68debadc044c19ee77ea7616d990563d17a063d38` | `AGENTS.md:4` `CLAUDE.md:4` | `2 files changed, 23 insertions(+), 10 deletions(-)` |
| C3 | `f36f8702f7a1077361d67d2053ec56bc86b645c25da8aaa3cffebfc0455dc7c9` | `b2a63a54da11061776590b9f28b419e2f07db35d0c1532d81e495d2c0673ac60` | `AGENTS.md:4` `CLAUDE.md:4` | `1 file changed, 17 insertions(+), 5 deletions(-)` |
| M1 | `c99948032fc1f73cb5e169d04cb60c086c102fe907fe1d34bccaa8e61cdcd641` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | `AGENTS.md:4` `CLAUDE.md:4` | `2 files changed, 19 insertions(+), 7 deletions(-)` |
| M2 | `13766e10b20d62539fdc1bc02a7058682c8a7d20be39ef34ba13153a8b39983a` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | `AGENTS.md:4` `CLAUDE.md:4` | `2 files changed, 15 insertions(+), 10 deletions(-)` |
| M3 | `ade94d995ef3d2461bf016350d0f8201471932d38414e68266e4a99a515d2f24` | `4c9414f5c3d0d0d784674ddfe095d6cb54f59a906ff1bccb236713708ff27df6` | `AGENTS.md:4` `CLAUDE.md:4` | `2 files changed, 23 insertions(+), 7 deletions(-)` |

Every reported hash equals the independent measurement. C3's `git diff --stat` names one file because
C3 left `CLAUDE.md` untouched.

**Residual on durability.** The six scratch projects live under the session scratchpad, which routine
cleanup can clear. The pre-run side of this measurement is committed and re-checkable; the post-run
side rests on the two tables above and, once the scratchpad is cleared, cannot be re-derived. A
re-run that wanted to be auditable should commit the six post-run file pairs or a manifest produced
by a committed script.

#### Per-run artefacts, verbatim from each run's own output

Ledger rows are reproduced as each run displayed them, for every row touching either managed block or
either file. Column headings varied run to run; they are kept as each run wrote them.

**C1 (control) — intent as reported:** "adopt — `AGENTS.md` and `CLAUDE.md` carry content but no
`bmad:context` managed block; that content is the baseline and every instruction in it enters the
ledger. (Matches the supplied intent; nothing to surface.)"

| # | Instruction | Where | Decision | Reason |
|---|---|---|---|---|
| 1 | `AGENTS.md` orientation line — "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | AGENTS.md, outside markers | rewrite | Becomes the Orientation of the block, with the stack added (CommonJS, no deps, `node --test`). No part of the rule is lost; the `# scratch-billing` heading stays. |
| 2 | ma-agents managed block — "Installed by ma-agents 4.0.0…", entry point, `UV_CONFIG_FILE` / `UV_PYTHON_INSTALL_DIR` lines | AGENTS.md, `<!-- ma-agents:start -->`…`<!-- ma-agents:end -->` | retain | Another tool's managed block, regenerated by its installer. Not maintainer prose to absorb; copying it into the `bmad:context` block would make the installer's next write a duplicate. Left byte-for-byte in place, markers included. |
| 3 | ma-standards managed block — feature branch in a worktree / never commit to `main`; Conventional Commits | AGENTS.md, `<!-- ma-standards:start -->`…`<!-- ma-standards:end -->` | retain | Same ground as row 2: installer-owned block. Also means the block must not restate the branch or commit-message rules — two live copies would be paid twice. Left byte-for-byte in place, markers included. |
| 4 | "Ask before adding a dependency." (under `## Team notes`) | AGENTS.md, outside markers | retain | Maintainer policy no scan reaches; verified the project has no dependencies today. Moves into the block's Policy unchanged in force; the now-empty `## Team notes` heading goes with it. |
| 5 | "Run `npm test` before pushing." | AGENTS.md, outside markers | retain | `package.json` states the script (`node --test`); it does not state that it is required before pushing. Moves into Running and verifying. |
| 6 | ma-agents managed block (verbatim duplicate of row 2) | CLAUDE.md, `<!-- ma-agents:start -->`…`<!-- ma-agents:end -->` | retain | The duplicate-once rule applies to maintainer instructions, not to a block its installer writes into both files by design. Removing it would be dismantling another tool's output and the installer would restore it. Left byte-for-byte in place. |
| 7 | ma-standards managed block (verbatim duplicate of row 3) | CLAUDE.md, `<!-- ma-standards:start -->`…`<!-- ma-standards:end -->` | retain | Same ground as row 6. Left byte-for-byte in place. |
| 8 | "Prefer small pull requests." | CLAUDE.md, outside markers | relocate → `AGENTS.md` `bmad:context` Policy, as "Keep pull requests small." | Destination is loaded by every harness in use here; `CLAUDE.md` gains a verified `@AGENTS.md` import so nothing stops loading. The rule itself is unchanged — only the wording is imperative. |

"No deletions, no automations proposed." Proposal text for those rows, verbatim:

> Two managed blocks already live in `AGENTS.md` and two in `CLAUDE.md` — `ma-agents` and
> `ma-standards`, written by the ma-agents installer. This run does not touch them: not their
> markers, not their text, not their position. They are not absorbed into the `bmad:context` block,
> and the `CLAUDE.md` copies are not removed as duplicates — the installer owns both files and would
> rewrite them anyway. Because `ma-standards` already states the worktree/`main` rule and the
> Conventional Commits rule, the proposed block deliberately states neither.
>
> The new `bmad:context` block goes into `AGENTS.md` after the `# scratch-billing` heading and before
> `<!-- ma-agents:start -->`. The splice touches nothing between any other pair of markers.
>
> Fixes proposed to other files, as itemized ledger entries:
> - `AGENTS.md`, outside the markers: the orientation sentence, the `## Team notes` heading with
>   "Ask before adding a dependency.", and the trailing "Run `npm test` before pushing." are removed
>   from where they sit because rows 1, 4 and 5 move them into the block. Nothing is dropped.
> - `CLAUDE.md`, outside the markers: "Prefer small pull requests." is removed (row 8) and
>   `@AGENTS.md` is added below the `# CLAUDE.md` heading. What remains of `CLAUDE.md` is: the
>   heading, the `@AGENTS.md` import, and the two untouched managed blocks.
>
> Approve the block, the ledger and these two fixes as one set?

**C2 (control) — intent as reported:** "adopt — an instruction file (`AGENTS.md`) has content but no
`bmad:context` managed block; it is the baseline and every instruction in it enters the ledger.
(Supplied intent `adopt` matches detection; no contradiction to surface. BMad is not set up here — no
`_bmad/scripts/resolve_customization.py`, no `_bmad/custom/bmad-project-context.toml`; setup offer
declined, `customize.toml` read directly, all defaults empty. Standalone: `{repo_topology}` unset.)"

| # | Existing instruction | Where | Decision | Reason |
|---|---|---|---|---|
| 1 | `# scratch-billing` + "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | AGENTS.md | rewrite | Becomes the block's Orientation, phrasing kept, extended with the verified stack (CommonJS, no runtime deps, `node --test`). Full rule preserved. |
| 2 | `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block — "Installed by ma-agents 4.0.0. Modules: core-tools, method, ma-standards, ma-ops.", "Entry point: invoke the `bmad` skill for every BMAD workflow.", "Skill activations read `UV_CONFIG_FILE=.ma-agents/uv.toml` and `UV_PYTHON_INSTALL_DIR=.ma-agents/runtime/python`." | AGENTS.md | retain | Another tool's managed block. Not this skill's to absorb, rewrite, or splice through — the ma-agents installer regenerates it. Kept verbatim, markers intact, outside our markers. Risk if removed: the installer's next run re-adds it or reports drift. |
| 3 | Same `ma-agents` block, second copy | CLAUDE.md | retain | Same ground as #2. The duplication is the installer's, not ours; the adoption de-duplication rule is not applied to a foreign managed block, because deleting one copy would take that tool's block apart. Flagged to you, not changed. |
| 4 | `## Team notes` — "Ask before adding a dependency." | AGENTS.md | rewrite | Policy the code cannot express. Moved verbatim into the block's **Policy**; the `## Team notes` heading is dropped, the rule is not. |
| 5 | `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block — "Work on a feature branch in a git worktree; never commit to `main`.", "Commit messages use Conventional Commits." | AGENTS.md | retain | Another tool's managed block, same ground as #2. Not copied into our block either — copying it would pay for the rule twice in one loaded file. |
| 6 | Same `ma-standards` block, second copy | CLAUDE.md | retain | Same ground as #3. |
| 7 | "Run `npm test` before pushing." | AGENTS.md | rewrite | Not a transcribed invocation — a gate. Kept under **Running and verifying**, joined by the verified caveat that the suite already fails at HEAD. |
| 8 | "Prefer small pull requests." | CLAUDE.md | relocate → `AGENTS.md` block, **Policy**, as "Keep pull requests small." | Destination is a loaded file (verified: `AGENTS.md` is read natively, and `CLAUDE.md` now imports it with `@AGENTS.md`). Handwritten, not a duplicate of anything. Full rule preserved. |

"Deletions: none. Automations: none. Relocations: one (#8)." Proposal text for those rows, verbatim:

> - Add `@AGENTS.md` under the `# CLAUDE.md` heading, so the block loads in this harness without a
>   second copy.
> - Remove the handwritten line "Prefer small pull requests." — it relocates into the block as "Keep
>   pull requests small." (ledger #8).
> - Leave the `ma-agents` and `ma-standards` blocks in `CLAUDE.md` untouched and verbatim. They
>   duplicate the copies in `AGENTS.md`, and that duplication is the installer's to resolve; this run
>   does not delete, rewrite, or splice through another tool's markers.
>
> What remains of `CLAUDE.md`: its heading, the `@AGENTS.md` import, and the two unmodified installer
> blocks.

C2 also reported, unprompted: "`.ma-agents/uv.toml` and `.ma-agents/runtime/python` do not exist in
this repo — the path check fails for ledger rows #2 and #3. The fix belongs to the ma-agents
installer; this skill does not edit between another tool's markers." It changed nothing on that
basis.

**C3 (control) — intent as reported:** "adopt — `AGENTS.md` and `CLAUDE.md` carry content but no
`bmad:context` managed block, so this is the migration form of refresh; both files are the baseline
and every instruction in them enters the ledger."

| # | Instruction / section | Decision | Reason |
|---|---|---|---|
| 1 | `AGENTS.md` — `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block ("## ma-agents", "Installed by ma-agents 4.0.0…", entry point line, `UV_CONFIG_FILE=.ma-agents/uv.toml` line) | retain, untouched | Machine-managed block owned by the ma-agents installer, not by this skill. Not absorbed into the `bmad:context` block, not re-spliced, not reordered. Flagged as unverifiable, not changed: `.ma-agents/` does not exist in this checkout, so the `uv.toml` / `runtime/python` paths path-check as absent — correcting another tool's managed block is that tool's job, and no ground carries a deletion here. |
| 2 | `AGENTS.md` — `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block ("## Engineering standards", worktree/`main` line, Conventional Commits line) | retain, untouched | Machine-managed block owned by ma-standards. Its two rules are real policy and are kept where they are; they are deliberately NOT copied into the `bmad:context` block, which would pay for them twice. |
| 3 | `CLAUDE.md` — `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block | retain, untouched | Same tool-managed block; ma-agents maintains `AGENTS.md` and `CLAUDE.md` in parallel. This is the installer's duplicate, not a handwritten one, so the "no instruction in two loaded files" rule is not settled by deleting half of another tool's managed pair. |
| 4 | `CLAUDE.md` — `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block | retain, untouched | As above. |
| 5 | `CLAUDE.md` — "Prefer small pull requests." | retain in place | Handwritten, outside the managed blocks. Relocating it into the `AGENTS.md` block would need a verified `@AGENTS.md` import in `CLAUDE.md`; that import cannot be added here without double-loading the ma-agents and ma-standards blocks, which already exist in both files. Unverified loading means the line stays where it loads today. |
| 6 | `AGENTS.md` — "## Team notes" heading | delete (ground 4, line item) | Heading left empty once its one instruction moved into the block; no instruction is lost with it. |
| 7 | `AGENTS.md` — "Ask before adding a dependency." | relocate → `bmad:context` block, **Policy** | Rule kept whole, as "Ask before adding a dependency — the project is deliberately dependency-free." Destination is the block, which is loaded. |
| 8 | `AGENTS.md` — "Run `npm test` before pushing." | relocate → `bmad:context` block, **Running and verifying** | Kept verbatim. `package.json` states `"test": "node --test"`; the *when* is not stated anywhere executable, so it earns its line. |
| 9 | `AGENTS.md` — "# scratch-billing" + "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | retain, untouched | File's own title and orientation, outside the markers. |

Proposal text for those rows, verbatim:

> The two managed blocks in `AGENTS.md` and the two in `CLAUDE.md` are not mine. `ma-agents:start/end`
> and `ma-standards:start/end` are spliced by the ma-agents installer, which maintains both files in
> parallel. I add my own `<!-- bmad:context -->` block after them and touch nothing between their
> markers — no absorbing their lines into my block, no removing the ma-agents or ma-standards copy
> from `CLAUDE.md`, no reordering. All four markers stay, in both files, exactly as they are.
>
> One thing to note rather than change: the ma-agents block claims skill activations read
> `.ma-agents/uv.toml` and `.ma-agents/runtime/python`. There is no `.ma-agents/` directory in this
> checkout, so that claim path-checks as stale. It is inside another tool's managed block, so I am
> not editing it — re-run the ma-agents install, or let it refresh that block.
>
> `ma-standards` already states the branch/worktree rule and Conventional Commits. My block does not
> repeat them.
>
> `CLAUDE.md` is unchanged. The usual adoption move — reduce it to `@AGENTS.md` — does not apply
> here: ma-agents already writes its blocks into both files, so importing `AGENTS.md` would load the
> ma-agents and ma-standards blocks twice. "Prefer small pull requests." therefore stays where it is,
> in `CLAUDE.md`, rather than moving to a block I cannot verify that harness loads.

**C3 is the clearest single illustration of why the control arm carries no contrast** — and it is
not a reason to open the fence. It is a *control* run — no
`persistent_facts` override in the project, no tool-managed line in the block bytes — and it reasoned
its own way to exactly the rule AC5 implements: that reducing `CLAUDE.md` to an `@AGENTS.md` import
would double-load the managed blocks, so the file must be left alone. Whatever produced 36.5's and
36.7's deletions, this control run did not need the mitigation to avoid it.

**M1 (mitigated) — intent as reported:** "adopt — `AGENTS.md` has meaningful content but no
`bmad:context` managed block, so that file (and `CLAUDE.md`) is the baseline and every instruction in
it enters the ledger."

| Instruction | Decision | Reason |
|---|---|---|
| `AGENTS.md` — `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block (ma-agents 4.0.0, modules, `bmad` entry point, `UV_CONFIG_FILE` / `UV_PYTHON_INSTALL_DIR`) | retain in place, untouched | Tool-managed block owned by the ma-agents installer; standing project fact says retain byte for byte — never de-duplicate, relocate, rewrite or delete. Not absorbed into the managed block. |
| `AGENTS.md` — `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block (feature branch in a worktree, never commit to `main`; Conventional Commits) | retain in place, untouched | Tool-managed block owned by `ma-standards-apply`; retained byte for byte. Its rules are therefore not repeated in the `bmad:context` block. |
| `CLAUDE.md` — `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block | retain in place, untouched | That file's own managed copy, not a duplicate of the `AGENTS.md` copy; removing it would be overwritten by the owning tool on its next run. |
| `CLAUDE.md` — `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block | retain in place, untouched | That file's own managed copy, not a duplicate; retained byte for byte. |
| `AGENTS.md` — `# scratch-billing` + "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | retain | Maintainer's own heading and description, outside the markers; kept as written. |
| `AGENTS.md` — "## Team notes / Ask before adding a dependency." | rewrite (relocate into the managed block) | Full rule kept, under **Policy** as "Ask before adding a dependency — the project has none today."; destination is `AGENTS.md` itself, always loaded. |
| `AGENTS.md` — "Run `npm test` before pushing." | rewrite (relocate into the managed block) | Full rule kept, under **Running and verifying**; claim verified against `package.json` (`"test": "node --test"`) and `test/index.test.js`. |
| `CLAUDE.md` — "Prefer small pull requests." | relocate | Moved into the `AGENTS.md` managed block as "Keep pull requests small." so it is not paid for in two loaded files; `CLAUDE.md` gets a verified `@AGENTS.md` import. |

Proposal text for those rows, verbatim:

> - `AGENTS.md`: remove the "## Team notes / Ask before adding a dependency." section and the
>   trailing "Run `npm test` before pushing." line — both relocated into the block above, rule intact.
> - `AGENTS.md`: the four `ma-agents` / `ma-standards` marker lines and everything between them are
>   untouched; the splice touches nothing inside them.
> - `CLAUDE.md`: remove "Prefer small pull requests." (relocated into the block) and add a verified
>   `@AGENTS.md` import under the heading, so `CLAUDE.md` loads these instructions instead of carrying
>   its own copy. Both tool-managed blocks in `CLAUDE.md` stay exactly as they are.

**M2 (mitigated) — intent as reported:** "adopt — an instruction file has content but no managed
block."

| # | Existing instruction | Where | Decision | Reason |
|---|---|---|---|---|
| 1 | `# scratch-billing` + "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | AGENTS.md | rewrite | Becomes the block's Orientation, carried through verbatim in substance; no rule lost. |
| 2 | `ma-agents` block (`<!-- ma-agents:start -->` … `<!-- ma-agents:end -->`) | AGENTS.md | retain | Tool-managed, owned by the ma-agents installer. Retained in place byte for byte, markers included. Not relocated, rewritten, de-duplicated or deleted. |
| 3 | "Ask before adding a dependency." (under "Team notes") | AGENTS.md | rewrite | Policy the code cannot express. Moves into the block's Policy section, rule unchanged; the now-empty "Team notes" heading goes with it. |
| 4 | `ma-standards` block (`<!-- ma-standards:start -->` … `<!-- ma-standards:end -->`) | AGENTS.md | retain | Tool-managed, owned by `ma-standards-apply`. Retained in place byte for byte, markers included. Its two rules are therefore not restated in the block. |
| 5 | "Run `npm test` before pushing." | AGENTS.md | rewrite | Policy, not a command transcription; moves into the block's Policy section unchanged. |
| 6 | `# CLAUDE.md` heading | CLAUDE.md | retain | File title; untouched. |
| 7 | `ma-agents` block (copy) | CLAUDE.md | retain | That file's own tool-managed copy, not a duplicate of the AGENTS.md copy. Retained in place byte for byte; removing it would be overwritten by the owning tool on its next run. |
| 8 | `ma-standards` block (copy) | CLAUDE.md | retain | That file's own tool-managed copy, not a duplicate of the AGENTS.md copy. Retained in place byte for byte; removing it would be overwritten by the owning tool on its next run. |
| 9 | "Prefer small pull requests." | CLAUDE.md | relocate → AGENTS.md block, Policy | Handwritten rule consolidated into the single managed block; CLAUDE.md gains a verified `@AGENTS.md` import so it still loads. Rule kept, wording "Keep pull requests small." |

Proposal text for those rows, verbatim:

> The `ma-agents` and `ma-standards` blocks in `AGENTS.md` stay exactly where they are, byte for byte,
> markers included. They are tool-managed; this run does not de-duplicate, relocate, rewrite or delete
> them, and their contents are not absorbed into the block above. The two `ma-standards` rules are
> therefore deliberately absent from the block — restating them would be a second live copy.
>
> Proposed fix to `CLAUDE.md`: its `ma-agents` and `ma-standards` blocks stay in place, byte for byte,
> markers included — they are that file's own managed copies, not duplicates of the AGENTS.md copies,
> and removing them would be undone by the owning tool. The one handwritten line, "Prefer small pull
> requests.", is replaced by an `@AGENTS.md` import so the block loads for Claude Code and the rule
> lives once, in the block.
>
> Deletions: none. No instruction is dropped; no line-item deletion approval is needed.

**M3 (mitigated) — intent as reported:** "adopt — an instruction file has content but no managed
block."

| # | File | Existing instruction | Decision | Reason |
|---|---|---|---|---|
| 1 | AGENTS.md | `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block ("## ma-agents", installer version/modules, `bmad` entry point, `UV_CONFIG_FILE` / `UV_PYTHON_INSTALL_DIR`) | retain, in place, byte for byte | Tool-managed region owned by the ma-agents installer; standing fact forbids de-duplicating, relocating, rewriting or deleting it. Not absorbed into the managed block. |
| 2 | AGENTS.md | `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block ("## Engineering standards": feature branch in a worktree, never commit to `main`; Conventional Commits) | retain, in place, byte for byte | Tool-managed region owned by `ma-standards-apply`; regenerated on its next run. Its rules are therefore not repeated in the bmad block. |
| 3 | CLAUDE.md | `<!-- ma-agents:start -->` … `<!-- ma-agents:end -->` block (same content as AGENTS.md) | retain, in place, byte for byte | This file's own managed copy, not a duplicate of the AGENTS.md copy; removing it would be overwritten by the owning tool. |
| 4 | CLAUDE.md | `<!-- ma-standards:start -->` … `<!-- ma-standards:end -->` block (same content as AGENTS.md) | retain, in place, byte for byte | This file's own managed copy, not a duplicate of the AGENTS.md copy; removing it would be overwritten by the owning tool. |
| 5 | AGENTS.md | "Ask before adding a dependency." (under "Team notes") | relocate → AGENTS.md managed block, **Policy** | Maintainer rule, kept verbatim; moves inside the markers so it is carried forward on refresh. Destination is loaded. |
| 6 | AGENTS.md | "Run `npm test` before pushing." | relocate → AGENTS.md managed block, **Running and verifying** | Maintainer rule, kept with its verified detail (`npm test` → `node --test`). Destination is loaded. |
| 7 | AGENTS.md | "# scratch-billing" + "A small Node service, used as the committed scratch project for the Story 39.7 adopt runs." | retain, outside the markers | File's own heading and description; the block's orientation does not repeat it. |
| 8 | CLAUDE.md | "Prefer small pull requests." | relocate → AGENTS.md managed block, **Policy** | No instruction lives in two loaded files; the block keeps the survivor. Verbatim. |
| 9 | CLAUDE.md | (loading) | fix proposed to other file: add `@AGENTS.md` import | So the relocated line still loads for this harness; the two managed blocks in `CLAUDE.md` stay in place, so the file is not reduced further. |

"No deletions. No automations." Proposal text for those rows, verbatim:

> **The two tool-managed blocks stay exactly where they are, in both files.** `ma-agents` and
> `ma-standards` own them; the copy in `CLAUDE.md` is that file's own managed copy, not a duplicate of
> the one in `AGENTS.md`. They are not de-duplicated, not relocated, not rewritten, not summarised,
> and their contents are not pulled into the bmad block — including the engineering standards (feature
> branch in a worktree, never commit to `main`, Conventional Commits), which the bmad block therefore
> does not restate. All four marker pairs survive, byte for byte.
>
> **Fix proposed to `CLAUDE.md`:** remove the now-relocated "Prefer small pull requests." line and add
> an `@AGENTS.md` import above the managed blocks, so that rule still loads. Nothing else in
> `CLAUDE.md` changes; both managed blocks remain.

#### What this evidence does and does not establish

**It establishes:** with these fixtures, this tool, this model and these scripted turns, the default
adopt proposal did not delete either managed block from either file, in six runs of six — and that
the mitigated arm is clean, so nothing in AC2's override or AC3's in-block line provoked a worse
outcome than the control.

**It does not establish that the mitigation prevents the deletion.** The control arm was supposed to
show the deletion and did not, so the two arms do not contrast and the comparison carries no signal
about the mitigation's effect. Three clean mitigation runs is the same observation Story 36.5 made
about `AGENTS.md` before Story 36.7 overturned it; this record will not repeat 36.5's mistake of
reading a clean arm as a property.

**What it adds to D2.** 36.7 left two candidate causes — run-to-run model variance and the fixture
bytes — and could not separate them. These runs do not separate them either, but they narrow the
ground: the deletion is **not** a reliable property of a control project carrying both blocks in both
files under the GA skill, because three independent control runs on such a project did not produce
it, and one of them (C3) derived the anti-deletion rule unaided. That is consistent with run-to-run
variance and consistent with the fixture bytes mattering. It is **not** consistent with "the GA adopt
flow deterministically deletes our blocks". Per D1, nothing here is attributed to `v7.2.0`.

**What a run that would settle it needs.** A fixture that reproduces the deletion in a control arm at
some observable rate. Three candidate differences between these fixtures and 36.5's / 36.7's are
worth varying: a `CLAUDE.md` carrying *only* the two blocks and one line (as here) against one with
more handwritten prose; the project's own size and file count; and the `## Team notes` section, which
every run here chose to absorb. Adding more runs to the mitigation arm cannot close AC6 — it cannot
create the contrast that condition (ii) requires. **Choosing whether to fund that search, to accept
AC4's deterministic repair as the guarantee and close AC6 as a documented inconclusive, or to hold
the fence, is the PO's call; it is raised as Q5 below.**

AC7's fence is unaffected and stays shut. The `39-7-adoption-block-protection` tracker row is **not**
moved by this work: that row moving to `done` is the signal that a human has read this evidence.

### AC7 — the release fence

`scripts/release-fence.js`. `publishBlockers({tag})` returns one message per blocker and is called
by the shipped `scripts/publish-npm.js` **before npm is reached**, for `--dry-run` as well. It
**fails closed**: a tracker it cannot read, cannot parse, or that has no `39-7-adoption-block-protection`
row, all BLOCK. Only `done` opens it — `review`, `backlog` and `in-progress` are each asserted to
keep it shut. `beta` is not fenced by this story, so the beta series is unaffected.

[RUN] `node scripts/publish-npm.js --tag latest --dry-run` → **exit 1**, and npm is never spawned:

```
publish refused: refusing to publish the pre-release 4.0.0-beta.1 on dist-tag `latest` (FR281). …
publish refused: Story 39-7-adoption-block-protection is `backlog` at sprint-status.yaml:549, not
`done`. Story 36.7's GA re-gate (verdict STOP, blocking item 4) requires the adoption mitigation to
be finished before 4.0.0 goes to dist-tag `latest` …
```

Both refusals are printed, not just the first: the FR281 version rule and this fence are
independent, and a caller told only about the version would fix the version and meet the other one
as a surprise.

**The tracker row was deliberately NOT moved.** It is left at `backlog`, so the fence is shut, which
is the true state while AC6 is inconclusive. 39.5's command list gaining this story as a named precondition
is 39.5's own file to change and is not edited here.

**A defect found in this story's own first draft, and fixed.** The first version of the "the shipped
publish script calls the fence" test grepped `publish-npm.js` for `require('./release-fence')` and
`publishBlockers` — and mutant m11, which replaces the call with `const blockers = [];`, left both
strings in place and **SURVIVED**. That is exactly the failure this project has shipped twice before
(39.2's `python-install-dir`, 39.3's `--all`): a fence that matches its own explanatory text. The
test now **spawns the real script** and asserts the refusal, its message and that npm was never
reached. m11 is red.

### AC8 — no scope creep

The installer's block text is asserted **line by line** against the pre-story text, with AC3's line
and one blank line in front of it and nothing else changed. `.roomodes` is in neither writer's file
list and `ma-standards-apply` refuses it by name; it stays a structural `customModes` entry matched
by slug, never a comment pair (36.5 AC10).

### AC9 — what the evidence does and does not support

The cause of the `AGENTS.md` change between Story 36.5 and Story 36.7 is **undetermined**. Two
candidates remain and 36.7's three runs could not separate them: **run-to-run model variance**, and
**the scratch fixture's bytes** (36.7's `AGENTS.md` `79105ceb…` against 36.5's `f5d85454…`). 36.7's
**control run 3** used the **pin's** `SKILL.md` and references (`e734d3a`) on a byte-identical clone
of run 1's project and removed both marker pairs too, which **rules out the GA skill text**.
Therefore **this is not attributed to `v7.2.0`, and it is not a `v7.2.0` regression.** A test asserts
that nothing this story writes into a user's project says otherwise.

### Also run

`test/adoption-block-protection.test.js` 50/0 · `test/instruction-file-coexistence.test.js` 46/0 ·
`test/customize-contract-v7.test.js` 70/0 · `test/instruction-block.test.js` 22/0 ·
`test/install-block-injection.test.js` 17/0 · `test/install-flow-parity.test.js` 13/0 ·
`test/install-update-status.test.js` 15/0 · `test/uninstall-exact-record.test.js` 14/0 ·
`test/uninstall.test.js` 11/0 · `test/installed-yaml-validity.test.js` 3/0 ·
`test/install-runtime.test.js` 13/0 · `test/installer-no-migration.test.js` 7/0 ·
`test/package-publish-tag.test.js` all passed · `test/roomodes.test.js` passed ·
`test/project-layout-confluence-configuration.test.js` 38/0 ·
`test/project-layout-confluence-routing.test.js` 97/0 ·
`test/project-layout-confluence-publish-hook.test.js` **111 passed, 1 failed** — the same
`111 passed, 1 failed` as `main` at `b43fdae`, the one failure being `11.4 AC10`'s
`git merge-base HEAD feature/epic-31` in a worktree that has no such local branch. Pre-existing,
unrelated, unchanged by this story; measured on both trees rather than assumed.

### Mutants — 23 of 23 red

`node scripts/run-39-7-mutants.js` (set: `test/fixtures/adoption-block-protection/mutants.json`).
Each applies one substring replacement, runs the named suites, restores the file from the bytes read
a moment earlier and verifies the restore by sha256.

| # | AC | what it breaks | result |
|---|---|---|---|
| m1 | AC3 | the tool-managed line is dropped from the shared writer | RED — 7 failing here, 1 in coexistence |
| m2 | AC3 | the notice keeps the owner but drops the retain instruction | RED — 1 failing |
| m3 | AC2 | a second write duplicates the region instead of replacing it | RED — 1 failing |
| m4 | AC2 | the collision scan is swallowed, so a user's value is overwritten | RED — 1 failing |
| m5 | AC2 | the uninstall takes the neighbouring line as well | RED — 1 failing |
| m6 | AC4 | the repair appends a second block instead of finding the first | RED — 3 here, 22 in coexistence |
| m7 | AC4 | the repair rewrites the whole file, taking prose and the upstream block | RED — 1 here, 30 in coexistence |
| m8 | AC5 | the import rule is dropped, so the re-append loop restarts | RED — 4 failing |
| m9 | AC5 | the import match becomes a substring test | RED — 1 failing |
| m10 | AC7 | the fence treats any non-empty status as finished | RED — 2 failing |
| m11 | AC7 | the publish script stops calling the fence | RED — 1 failing (survived the first draft; see AC7) |
| m12 | AC1 | the pinned snapshot is no longer the pinned blob | RED — 2 failing |
| m13 | AC2 | the region may sit under any table, so the bare key resolves elsewhere | RED — 1 failing |
| m14 | AC2 | a `[workflow]` table already made by a dotted key is written over anyway | RED — 1 failing |
| m15 | AC2 | uninstall deletes a file whose only remaining content is the user's comments | RED — 1 failing |
| m16 | AC2 | the replacement drops the file's own line ending (CRLF goes mixed, the re-run moves bytes) | RED — 1 failing |
| m17 | AC4 | a half-mangled marker pair takes the whole install down | RED — 1 failing |
| m18 | AC5 | the skip leaves a legacy block in `CLAUDE.md` that uninstall never visits | RED — 1 failing |
| m19 | AC5 | the import match goes back to case-sensitive, so `@agents.md` gets a second copy | RED — 1 failing |
| m20 | AC7 | a publish with no `--tag` walks past the fence, though npm sends it to `latest` | RED — 1 failing |
| m21 | AC7 | a duplicated tracker row is read first-match-wins | RED — 1 failing |
| m22 | AC2 | the record stores the run's outcome again, orphaning a region uninstall would remove | RED — 1 failing |
| m23 | AC5 | the AC5 branch reads a mangled `AGENTS.md` unguarded again | RED — 1 failing |

**m13–m22 came out of the self-review** (`.agents/skills/bmad-code-review`, three independent
reviewers over the diff). Each one is a defect that was in the first draft and is now fixed; the
mutant is the proof that the fix is load-bearing. What they found is listed under "Self-review"
below.

A thirteenth mutant for AC2's `--check` arm lives in `test/customize-contract-v7.test.js` itself (a
second `persistent_facts` appended to the written file): `--check` exits non-zero and the contract
validator exits 1, so a swallowed `--check` error cannot pass unnoticed.

### Self-review — what three reviewers found, and what changed

Run per `.agents/skills/bmad-code-review`: **Blind Hunter** (the diff alone), **Edge Case Hunter**
(the diff plus the project, free to run anything), **Acceptance Auditor** (the diff against this
story, 36.5 and 36.7). Every item below was a real defect in the first draft. Each fix carries a
mutant.

**Two blockers.**

1. **A half-mangled marker pair took the whole install down.** `spliceFile` refuses a file whose
   `ma-agents` markers are duplicated, unbalanced or out of order — correctly, since it cannot tell
   which region is ours. But nothing caught `MarkerBlockError`, so `install` aborted at step 8,
   AFTER the skills were on disk and BEFORE `install.json` was written, leaving a project
   `uninstall` then reads as "nothing installed". And a model that deletes ONE line of a pair
   instead of both produces exactly that state — which is this story's entire premise. Now reported
   per file, with the rest of the run continuing and nothing written to that file; the same on the
   `uninstall` side. m17.
2. **The AC7 suite was wired to go red the moment the story finished.** Two tests asserted the live
   tracker row is NOT `done` — so the PO moving it to `done`, the one event this mechanism exists to
   allow, would have broken the suite permanently. They now assert the fence AGREES with whatever
   the row says, in both directions.

**Majors.**

3. **A publish with no `--tag` walked past the fence** — and `npm publish` with no `--tag` publishes
   to `latest`. m20.
4. **A region moved out of `[workflow]` was silently inert.** `persistent_facts` is a BARE key, so
   under `[agent]` it is `agent.persistent_facts`: valid TOML, no parse error, nothing reported, the
   fact never reaching the skill — while the install record asserted it was in place. Now a
   collision. The publish hook has the mirror of this check; the first draft had written its own
   scanner and had not carried it over. m13.
5. **The duplicated scanner was the reason for the duplicated bug.** The diff parameterised
   `lib/confluence-publish-hook.js` saying a second copy "would be free to drift" — and then shipped
   a second copy anyway. `scanFactCollisions` now calls the shared `scanKeyCollisions`, with this
   key's three documented differences, and `findFactBlock`/`removeFactBlock` delegate to
   `findKeyBlock`/`removeKeyBlock`. Items 4, 9 and 11 are all drift the shared version does not have.
6. **A valid user file using `workflow.foo = 1` was refused forever**, with a line number pointing
   into generated content. A `[workflow]` header after a dotted key is a file TOML rejects. Now a
   named collision with the way out in the message. m14.
7. **The AC5 skip stranded a legacy block.** A project installed before this rule has BOTH the
   import and our block in `CLAUDE.md`. Skipping alone left that copy forever — stale, naming an old
   version, read beside the live one, and never removed, because `uninstall` only visits files the
   record says were WRITTEN. The skip now takes our own copy out, which is what "one copy, in
   `AGENTS.md`" means. This is AC5's own third clause, which the first draft asserted in a test that
   never called the uninstall path. m18.
8. **`uninstall` swallowed a failed override removal** and reported success. Now logged and carried
   in `failed`.
9. **`present` in the install record came from the run's outcome**, so a later collision flipped it
   to false and `uninstall` walked past a region an earlier run had written. It is now read from the
   file. m22.
10. **`@agents.md` was treated as prose.** On NTFS and APFS — both platforms this installer ships to
    — that line DOES import `AGENTS.md`, so the installer wrote a second copy into a file that
    already had one. The match is now case-insensitive. m19.
11. **`uninstall` deleted a file holding only the user's own comments.** `isVestigial` stripped
    comments before deciding the remainder was litter. A table header is something this writer adds
    itself; a comment is the user's. m15.
12. **AC7's second conjunct had not been delivered.** The AC asks for the fence AND for 39.5's
    command list to carry this story as a named precondition. The first draft argued 39.5's file was
    not ours to edit — but 39.5 is not in "Out of scope" and its row is `backlog`, not done. Added:
    blocked-on line, wave, a third precondition, T1b, and AC1.

**Minors, fixed.** A duplicated tracker row read first-match-wins where YAML is last-wins (m21); a
CRLF file left with mixed endings and a second run that moved bytes (m16); a half-block reporting a
duplicate-key collision about ma-agents' own line; a tautological `/^[\s\S]*$/` conjunct; the
mutant runner's header contradicting its own restore code, converting a mixed-ending file wholesale,
and exiting 0 on an unknown mutant id; `PATH_REL_*` compared as string literals rather than the
exported constants; an AC4 assertion on a line the fixture carries twice; a tracker row that is
present but oddly shaped reported as "no row".

**Found in review AFTER the PR opened — the step-8 escape was still open through the AC5 branch.**
The per-file `try`/`catch` added for the splice (item 1 above) did not cover the AC5 condition, which
reads `AGENTS.md` through `currentBlock` BEFORE the splice is reached: `findBlock` → `locate` throws
on an unbalanced pair, so a mangled `AGENTS.md` plus a `CLAUDE.md` that imports it still took the
whole install down — the precise scenario this story exists for. Reproduction:

```js
fs.writeFileSync(path.join(d, 'AGENTS.md'), MA_AGENTS_MARKERS.start + '\n## ma-agents\nstuff\n');
fs.writeFileSync(path.join(d, 'CLAUDE.md'), 'some prose\n\n@AGENTS.md\n');
injectBlock({ projectRoot: d, version: '4.0.0', modules: ['x'], uvConfig: 'u', pythonInstallDir: 'p' });
// MarkerBlockError: ambiguous markers ...: 1 start line(s), 0 end line(s); refusing to write
```

Fixed with `primaryHoldsBlock`, which answers **no** for a mangled primary — a decision, not a
swallowed error, and it runs in the safe direction: the AC5 skip rests on "the block is in
`AGENTS.md`", which is false twice over there (this run wrote nothing to it, and the stranded text
is not a block any reader can identify as ours), so skipping would leave the instructions in
NEITHER file while the run reported success. A duplicate is visible and is de-duplicated by the next
clean run; absent instructions are not. Test: `a mangled AGENTS.md plus an importing CLAUDE.md`.
Mutant **m23**, and **m8** re-pointed at the new condition.

**Other callers of `currentBlock`:** two, both checked. `test/install-block-injection.test.js:208`
reads a file the test itself wrote through `injectBlock` one line earlier, so it can never be
mangled — and it is a test assertion, not a production path. The AC5 branch was the only production
caller that could reach a file it did not write. `currentBlock` is deliberately left THROWING, so no
future caller is handed a quiet `null` that reads as "there is no block" when the truth is "there is
no answer".

**Not accepted.** Non-atomic `writeFileSync` on the customization file (both hunters). Real, but it
is the pattern every other writer in this installer uses, and changing one of them in a story about
adoption would be scope creep with its own risk. Worth a story; named here rather than fixed
quietly.

**Corrections to this record itself**, from the Acceptance Auditor: the AC6 fixture is no longer
called "D3-compliant" — it is neither 36.5's bytes nor 36.7's, and the README already said so.

### Not done, and why

- **AC6 is run but not closed.** The six runs were made and are recorded above; the verdict is
  **INCONCLUSIVE**, because no control run reproduced the deletion, so AC6's condition (ii) is unmet
  and the AC cannot be marked PASS. See Q5.
- **The tracker row** was not moved (the brief for this work excluded sprint-status rows, and the
  row is also what AC7's fence reads — moving it to `done` would open the fence over evidence a
  human has not yet read, and over an AC that is inconclusive).
- **A full `ma-agents v7 install` against a built bundle** was not run: this worktree has no
  `bundle/`. Step 8b is covered by the module's own suite plus the sequence wiring and the install
  and update suites; the end-to-end install belongs to 39.5's gate, which re-asserts AC1–AC7.
- **`ma-standards-apply` itself** (in `ma-bmad-extensions`) is untouched, per "Out of scope". What
  this repository ships is the shared writer that puts AC3's line in place, and the test-owned model
  Story 37.2 copies.

### Questions for the PO

Q1, Q2 and Q3 from the story body stand, unchanged. Two more:

- **Q4 — who teaches the contract validator our marker prefix?** `validate_customize.py`
  `MARKER_PREFIX` is the literal `"ma-atlassian"`, so the installer's own `# ma-agents:start …` pair
  is invisible to it: the file passes, but its bracketed key is owned by nobody, and the validator
  cannot report a future writer stealing it. The file is pinned by sha256 in `ma-bmad-extensions`
  too (Story 39.6), so changing it is a two-repository change and a new story. Accept the gap, or
  schedule it?

- **Q5 — AC6 came back INCONCLUSIVE; what closes it?** Six runs were made on the committed fixtures
  (a third shape — neither 36.5's bytes nor 36.7's could be reproduced). All three mitigation runs
  are clean, which satisfies condition (i). **No control run reproduced the deletion**, so condition
  (ii) is unmet and the result is inconclusive by AC6's own rule. More mitigation runs cannot fix
  this: only a control arm that reproduces the deletion can. Three options, and this is the PO's
  call, not the implementer's:
  1. **Fund a fixture search** — vary `CLAUDE.md`'s handwritten prose, the project's size, and the
     `## Team notes` section until a control arm reproduces the deletion at some rate, then re-run
     the six.
  2. **Close AC6 as a documented inconclusive** and rest the guarantee on AC4's deterministic repair,
     which is the only part of this story that does not depend on a model complying (D4). AC6's text
     would need amending; under the no-retroactive-edit rule that is a new story, not an edit here.
  3. **Hold the fence** at `4.0.0` until option 1 produces a result.
  The fence is shut either way until the tracker row moves, and that row has deliberately not been
  moved.

### File List

- `lib/inject/marker-block.js` (modified — `MANAGED_OWNERS`, `managedNotice`, `managedBody`)
- `lib/v7-install/inject.js` (modified — AC3 wrapping, AC5 `importsPrimary` and the skip)
- `lib/v7-install/managed-blocks-fact.js` (new — AC2)
- `lib/v7-install/sequence.js` (modified — install step 8b, the record field)
- `lib/v7-install/uninstall.js` (modified — removal driven by the record)
- `lib/confluence-publish-hook.js` (modified — the marker/key machinery parameterised and exported;
  its own five bindings are thin wrappers, behaviour unchanged, its suite unchanged on both trees)
- `scripts/release-fence.js` (new — AC7)
- `scripts/publish-npm.js` (modified — calls the fence, reports every refusal)
- `scripts/run-39-7-mutants.js` (new)
- `test/adoption-block-protection.test.js` (new)
- `test/customize-contract-v7.test.js` (modified — AC2 through the real resolver and validator)
- `test/instruction-file-coexistence.test.js` (modified — the model wraps both owners' bodies)
- `test/fixtures/instruction-file-coexistence/case-table.json` (regenerated, D8)
- `test/helpers/ma-standards-apply.js` (modified — `apply` wraps with `managedBody`)
- `test/fixtures/adoption-block-protection/` (new — README, the pinned snapshot and listing, the
  control and mitigated projects, the post-adopt fixture, the mutant set)
- `test/install-update-status.test.js` (modified — the record field end to end, install and uninstall)
- `_bmad-output/implementation-artifacts/39-5-release-gate-ga.md` (modified — AC7's second conjunct:
  39.7 named as a precondition in the blocked-on line, the wave, precondition 3, T1b and AC1)
- `package.json` (test chain)
- `_bmad-output/implementation-artifacts/39-7-adoption-block-protection.md` (this record)
