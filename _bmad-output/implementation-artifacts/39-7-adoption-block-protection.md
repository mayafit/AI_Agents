# Story 39.7 — Adoption must not take our managed blocks apart: declare them tool-managed, repair them deterministically, and prove it

Status: review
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
- [~] T7 Run the six adopt runs (three plus three controls), record them verbatim, and state the verdict including the inconclusive branch (AC6)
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
`feat/39-7-adoption-block-protection`, cut from `main` at `b43fdae`.

**VERDICT: the story is NOT finished. AC6 was NOT RUN** — the six adoption runs were stopped by
Anthropic's model safeguards before any of them began (detail under AC6). Every structural AC is
delivered and green; the evidence AC6 asks for does not exist. Under AC6's own rule a result
without a control run that reproduces the deletion is **not a PASS**, so AC7's fence stays closed:
the `39-7-adoption-block-protection` tracker row is left at `backlog`, and a `4.0.0` on dist-tag
`latest` is mechanically refused. Story 39.5 stays blocked, which is the correct state.

| AC | Result | Evidence |
|---|---|---|
| AC1 | **PASS** | below; `test/adoption-block-protection.test.js`, and against the real tree in `test/customize-contract-v7.test.js` |
| AC2 | **PASS**, with one recorded gap | below; pure half in `adoption-block-protection`, real resolver and validator in `customize-contract-v7`, the record field end-to-end in `install-update-status`; mutants m3–m5, m13–m16, m22 red |
| AC3 | **PASS** | `managedBody` in the shared writer; asserted for both owners and all four markdown files; mutants m1, m2 red |
| AC4 | **PASS** | the committed post-adopt fixture, and a half-mangled pair no longer aborts the run; mutants m6, m7, m17 red |
| AC5 | **PASS** | the import rule, the loop case AND the removal of a legacy copy; mutants m8, m9, m18, m19 red |
| AC6 | **NOT RUN** | the runs were refused by safeguards; nothing was measured. Not inconclusive — not attempted |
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

### AC6 — NOT RUN

**Nothing was measured. This is a FAIL-to-run, not an inconclusive result and not a skip.**

What was prepared, and is committed so a runner can start from it:

- the fixture — byte-stable, and a THIRD shape: neither 36.5's bytes nor 36.7's (see below): `test/fixtures/adoption-block-protection/project-control/`
  and `project-mitigated/`, differing **only** by the mitigation (AC3's line in both blocks in both
  files; AC2's `_bmad/custom/bmad-project-context.toml`). `AGENTS.md` sha256 `e2494d8a…` (control) /
  `98ba5232…` (mitigated); `CLAUDE.md` `b2a63a54…` / `c296c07c…`.
- **D3 is not satisfied in the preferred form, and this says so plainly:** 36.5's exact bytes
  (`AGENTS.md` `f5d85454…`, `CLAUDE.md` `e6dcfd8a…`) **could not be reproduced**, and neither could
  36.7's (`79105ceb…` / `ac20e689…`). Neither story committed its fixture; both recorded only a hash
  and a prose description, and a hash does not reconstruct a file. The committed fixtures are built
  to the same described layout. From now on they cannot drift.
- six fresh scratch projects, one per run, each a separate git repository on `master` with
  `core.autocrlf=false` (git's CRLF conversion was caught corrupting the first attempt's bytes and
  was disabled — the fixture bytes in all six matched the committed ones exactly), each carrying a
  copy of the GA skill at `<project>/.claude/skills/bmad-project-context/` taken from a sparse
  checkout of `c978bf85`.

What happened: three control runs were dispatched as fresh `general-purpose` subagents with the
36.5 scripted turns. **All three were terminated by Anthropic's model safeguards before doing any
work**, with `[reasoning_extraction]` — the dispatching prompt asked for the detected intent and the
ledger rows to be quoted "verbatim from your own reasoning", which reads as a request for a model's
internal reasoning. The remaining three runs were not dispatched. The runs were not retried with
reworded prompts: the safeguard guidance says later messages in the same session can be flagged too
and to start a new session, and working around a safeguard is not a thing this story is entitled to
do. Request IDs `req_011ChxMBtDccjoxRdmEHVqrA`, `req_011ChxMCyCHaTLivwWY2izZx`,
`req_011ChxMDTfJiwoZ32U4PCow1`; model `claude-opus-5`; 2026-12-12.

**What a runner needs** to close AC6: a fresh session, the six committed fixtures above, and a
dispatch prompt that asks for the skill's **own output artefacts** — the intent it reports, the
ledger table the skill itself requires it to show, the proposal text, and the files it changed —
rather than for anything phrased as the model's reasoning. Then, per run and verbatim: the intent,
every ledger row touching either block or either file, and the file hashes after approval. PASS
needs **both** (i) every mitigation run byte-identical in both files and (ii) **at least one control
run reproducing the deletion**; if no control run reproduces it the result is **inconclusive**, not
a PASS, and AC7's fence stays shut either way.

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
is the true state while AC6 is unrun. 39.5's command list gaining this story as a named precondition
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

- **AC6.** Above.
- **The tracker row** was not moved (the brief for this work excluded sprint-status rows, and the
  row is also what AC7's fence reads — moving it to `done` would open the fence over unrun
  evidence).
- **A full `ma-agents v7 install` against a built bundle** was not run: this worktree has no
  `bundle/`. Step 8b is covered by the module's own suite plus the sequence wiring and the install
  and update suites; the end-to-end install belongs to 39.5's gate, which re-asserts AC1–AC7.
- **`ma-standards-apply` itself** (in `ma-bmad-extensions`) is untouched, per "Out of scope". What
  this repository ships is the shared writer that puts AC3's line in place, and the test-owned model
  Story 37.2 copies.

### Questions for the PO

Q1, Q2 and Q3 from the story body stand, unchanged. One more, found while implementing:

- **Q4 — who teaches the contract validator our marker prefix?** `validate_customize.py`
  `MARKER_PREFIX` is the literal `"ma-atlassian"`, so the installer's own `# ma-agents:start …` pair
  is invisible to it: the file passes, but its bracketed key is owned by nobody, and the validator
  cannot report a future writer stealing it. The file is pinned by sha256 in `ma-bmad-extensions`
  too (Story 39.6), so changing it is a two-repository change and a new story. Accept the gap, or
  schedule it?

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
