# Story 37.8 — GA retired-name sweep: no reference to a skill upstream renamed or removed at `v7.2.0`

Status: backlog
Blocked on: 40.6 (done — the extension repository is pinned to `v7.2.0`), 40.3 (done — the bind table is the nine P5-13.2 slots)
Wave: 5 (Epic 37, after the 37.6 gate; parallel with 37.7)

**FR:** FR287 (owned skill names; no `bmad-*` name of ours), FR295 (the complete skill-to-module assignment), FR296 (no reference to a sprint skill), FR303 (what we write passes the contract validator). **Decisions:** P5-11.5 ("repoint any skill reference that upstream renamed or retired in the same change"), P5-13.1 (the pin is `v7.2.0`), P5-13.2 (nine bind slots on six skills). **Source:** `epic-runs/epic-36/36-7-ga-regate.md` — the `retired.toml` section (tagged **37.5**, AC4, 38.3, 40.3) and AC7's "Done; the delta needs a new story" list.

## Story

As the **maintainer of `ma-bmad-extensions`**,
I want every reference our modules make to an upstream skill checked against the GA `retired.toml` files and repointed or removed, with the check running in CI from the pinned tree,
so that no record, instruction, help file, doc or fixture of ours still names a skill BMAD deleted at GA — and so the next upstream rename is caught by a red test rather than by a user.

## Context

Story 37.5 shipped the cross-module sweep: `tools/sweep.py` plus `test_sweep.py` in CI, asserting that configuration is read only through `resolve_config.py` and `resolve_customization.py`, that no owned skill is named `bmad-*`, that every cross-module reference is declared in `recommended_skills` with a `source` or removed, and that nothing references a sprint skill FR296 excludes.

The 36.7 GA measurement read every `retired.toml` at `v7.2.0` and found the retirement sets have grown substantially:

- `bmod-method` `renamed` **adds** `bmad-quick-dev → bmad-build`, `bmad-dev-auto → bmad-build-auto` and `bmad-checkpoint-preview → bmad-walkthrough`, and **drops** `bmad-create-ux-design → bmad-ux`.
- `bmod-method` `removed` **adds** `bmad-ux`, `bmad-architecture`, `bmad-prfaq`, `bmad-product-brief` and `bmad-prd`, plus `bmad-create-architecture`, `bmad-sprint-status`, `bmad-create-prd`, `bmad-edit-prd`, `bmad-validate-prd`, `bmad-create-story`, `bmad-dev-story`, `bmad-document-project` and `bmad-generate-project-context`.
- `bmod-core-tools` `removed` adds the three research skills and the six review and editorial skills.
- `bmod-toolsmith` is unchanged.
- **No retired entry renames a bind target**: the five bind targets that disappeared are **removed outright, with no successor name.**

The re-gate tagged this **37.5** and then recorded that 37.5 is `done`, so under the no-retroactive-edit rule the delta gets this new story.

Scope note on what is already handled elsewhere: Story 40.6 rewrote `references/bind-targets.toml` to the nine P5-13.2 slots and added `tools/test_pin.py`, which fails on slot drift; 40.3 rewrote the slot texts. **The bind table is not this story's business.** What is left is every *other* place a retired or renamed upstream name can appear in our repositories: `required_skills` and `recommended_skills` in the four records, skill instruction prose, `help/` files, `retired.toml` renames of our own, the docs, and the test fixtures.

The re-gate also recorded, under L1 and L2, that the `required_skills` **sources** moved (`…/skills/core-tools` for `bmad`, `…/skills/method` for `bmad-agent-po` and `bmad-build`) and that the `required_skills` **version** is an open decision (L3) owned by the architect and the PO, before 40.6 writes the records. That decision is **not** taken here: this story's fence is about *names*, and it must not quietly settle a version question. AC6 states what it does when L3 is still open.

## Acceptance Criteria

Each AC states **Re-run at a future Epic 37 gate**: `yes` means a later gate re-asserts it.

1. **The retirement sets are read from the pinned tree, not transcribed.** (Re-run: yes.) The sweep reads `renamed` and `removed` from every `retired.toml` at `bmadRef.core` / `BMAD_CORE` (`c978bf85…`) at test time. PASS: a test that fails when the pinned tree is unreadable rather than passing vacuously, and that picks up a name added upstream without a code change. Transcribing the lists into our source is a fail.
2. **No reference to a removed upstream skill survives.** (Re-run: yes.) No record, `SKILL.md`, help file, `customize.toml`, doc, script or fixture in `ma-bmad-extensions` names a skill in any GA `removed` set. PASS: the sweep over the whole repository, with the exemptions enumerated **by path** and each carrying a one-line reason; a mutant reintroducing `bmad-prd` turns it red.
3. **Every renamed name is repointed to its successor.** (Re-run: yes.) Where upstream's `renamed` gives a successor (`bmad-quick-dev → bmad-build`, `bmad-dev-auto → bmad-build-auto`, `bmad-checkpoint-preview → bmad-walkthrough`), our references use the successor. PASS: the sweep, with a mutant per rename.
4. **The five removed bind targets have no successor and are removed, not repointed.** (Re-run: yes.) `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` and `bmad-prfaq` are gone from our references outside planning history; nothing invents a successor for them, and nothing silently points them at `bmad-facilitate` except where 40.3 already decided it (the bind table, which this story does not touch). PASS: the sweep plus a review line in the record naming each of the five and where its references went.
5. **Our own `retired.toml` renames stay consistent with upstream's.** (Re-run: yes.) `bmad-dev-epic → ma-ops-dev-epic` and `bmad-knowledge → ma-knowledge-atlas` (FR287) are unaffected, and no rename of ours collides with an upstream rename or points at a removed name. PASS: a test comparing the two rename maps for collisions.
6. **The `required_skills` version question is not settled here.** (Re-run: no.) This story changes no `required_skills` version. If L3 is still open when it runs, the record says so and names it as blocking nothing in this story. PASS: the diff shows no version change, and the record carries the sentence.
7. **The sweep's failure mode is loud.** (Re-run: yes.) A retired name reaching the repository fails CI with the name, the file and the line. PASS: the mutant output asserted, including the case where the match sits inside a comment — the comment must be blanked before matching, not matched (the recurring lesson from 39.2's `python-install-dir` check and 39.3's `--all` fence).
8. **`ma-agents` is checked too, and the result recorded.** (Re-run: yes.) The same name set is checked against the `ma-agents` repository's shipped content (skills, docs and the installer's strings — not planning history, which is never rewritten). PASS: either a clean result recorded, or the findings listed with the file and line; anything that needs changing in `ma-agents` is changed in this story's PR.

## Tasks / Subtasks

- [ ] T1 Read every `retired.toml` at `c978bf85…`; record the `renamed` and `removed` sets verbatim (AC1)
- [ ] T2 Extend `tools/sweep.py` with the retired-name check, fed from the pinned tree, with comment blanking (AC1, AC2, AC7)
- [ ] T3 Repoint the three renames; remove the references to removed names; enumerate every exemption by path (AC2, AC3)
- [ ] T4 Handle the five removed bind targets explicitly and record where each reference went (AC4)
- [ ] T5 Collision check between our `retired.toml` renames and upstream's (AC5)
- [ ] T6 Mutants: one per rename, one per removed-name class, one comment-only match (AC3, AC7)
- [ ] T7 Run the same check over `ma-agents` shipped content and fix or record (AC8)
- [ ] T8 Tracker row; this file's verification record; commit, push, self-review with the `code-review` skill, PRs in both repositories

## Dev Notes

- **D1 Names only.** L1 (the `required_skills` source) and L3 (the version) are 40.6's and the architect's. Touching a version here would hide a decision inside a sweep. AC6 is the fence.
- **D2 Removed is not renamed.** Five bind targets vanished with no successor. Resist mapping them onto `bmad-facilitate` outside the bind table: 40.3 made that decision for the nine slots only, and a doc sentence that quietly re-points a sixth reference is a spec change nobody reviewed.
- **D3 Blank comments before matching.** 39.2's `python-install-dir` check and 39.3's `--all` fence both matched their own explanatory comments and passed files they should have failed. This sweep will have explanatory comments naming the very strings it forbids.
- **D4 Exemptions by path, never by glob.** 40.5's D3 made this rule for the same reason it applies here: the retirement data itself must name the retired skills in order to retire them.
- **D5 Planning history is not swept.** Story files, epic runs and decision records are history and are never rewritten (the no-retroactive-edit rule). They are exempt by path, and the exemption says so.
- **D6 Upstream may retire more before 39.5.** The check reads the pinned tree, so it moves with the pin. If the pin moves again (for example a `v7.2.1` decision, which is open at the PO), this check re-runs with no edit — which is the point of AC1.

## Testing

In `ma-bmad-extensions`:

- `test_sweep.py` extended: the retired-name check reading the pinned tree, one mutant per rename, one per removed-name class, one comment-only match (AC1–AC3, AC7).
- The rename-collision test against our own `retired.toml` (AC5).
- The exemption list asserted as a list of paths, each with a reason (AC2).
- The full existing sweep, unchanged and green (AC2).

In `ma-agents`:

- The same name set run over shipped content, with planning history exempt by path (AC8).

## Out of scope

- Any edit to the 37.5 story file or its record (it is `done`; this story is the delta).
- The bind table and the slot texts (40.6 and 40.3, both done).
- The `required_skills` source and version (40.6; L3 is an open architect/PO decision).
- The Atlas container delta (Story 37.7).
- Rewriting planning history to remove a retired name.

## Verification record

Not started.
