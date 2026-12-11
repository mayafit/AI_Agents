# Story 40.6 — Re-pin `ma-bmad-extensions` to BMAD v7.2.0: the CI pin, the grouped tree layout, and the nine-slot bind table

Status: backlog
Blocked on: 40.1, 40.2 (both done)
Wave: 1 (Epic 40; precedes 40.3 and 40.7)

**FR:** FR280 (the target pin), FR281 (`bmadRef`), FR290 (the bind table), FR303 (every bound slot exists at the pinned core and every written file passes the contract validator). **Decisions:** **P5-13** (GA re-pin to BMAD v7.2.0, 2026-12-10). P5-13.1 (the pin moves to `v7.2.0`, the grouped layout), P5-13.2 (nine slots on six skills, `on_complete` unbound) and P5-13.4 (bind validates with `resolve_customization.py --check`) are this story's. **Source:** Sprint Change Proposal 2026-12-10; the measurement is `epic-runs/epic-36/36-7-ga-regate.md` (AC1 and the layout section).

## Story

As the **ma-agents maintainer**,
I want `ma-bmad-extensions` pinned to BMAD v7.2.0, with every tool reading the layout that release ships and bind writing the slots that release has,
so that the overlay keeps publishing every planning document, instead of reporting five skills "not installed" and skipping them.

## Context

Story 36.7 measured upstream general availability, `v7.2.0` (`c978bf8542c3f13f734dc70356266d40514c3a94`), against our pin `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6`. Upstream rewrote its history, so the pin has no common ancestor with upstream `main`. The PO decided on 2026-12-10 to re-pin to `v7.2.0` and to keep **no** preserved copy of `e734d3a`.

Three things change in `ma-bmad-extensions`:

1. **The pin.** `.github/workflows/ci.yml` line 16 sets `BMAD_CORE` to `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6`. It becomes the `v7.2.0` commit, `c978bf8542c3f13f734dc70356266d40514c3a94`.
2. **The layout.** The skills tree is now grouped, one folder per module: `skills/<module>/<skill>/`. `bmad` and `bmad-facilitate` are under `skills/core-tools/`; `bmad-agent-po`, `bmad-build`, `bmad-build-auto`, `bmad-code-review` and `bmad-retrospective` are under `skills/method/`. Every tool that reads `$BMAD_TREE/skills/bmad/...` or `skills/bmad-agent-po/...` must read the new paths. (36.7 lists the folders.)
3. **The bind table.** Five skills the Epic 38 table names are gone upstream (`bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief`, `bmad-prfaq`). The table becomes **nine slots on six skills** (P5-13.2):

| Role | Skills | Section | Key |
|---|---|---|---|
| publish every finished planning document | `bmad-facilitate` | `[workflow]` | `external_handoffs` |
| read Confluence before drafting | `bmad-facilitate` | `[workflow]` | `external_sources` |
| read the ticket's Confluence page | `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` |
| Jira identity clause and type/status maps | `bmad-agent-po` | `[agent]` | `persistent_facts` |
| publish ticket pages after a board / store change | `bmad-agent-po` | `[workflow]` | `board_after`, `store_after` |

**The texts do not change in this story.** The two planning roles move onto `bmad-facilitate` carrying today's texts, so that the table, the layout and the pin move in one reviewable change. 40.3 rewrites every text afterwards. `bmad-facilitate` `on_complete` stays **unbound**: its finalize runs `external_handoffs` at step 8 and `on_complete` at step 9, so a publish text in both would publish every document twice.

**Why bind needs a new check.** `bmad-facilitate` has no `workflow.md`, so `render_skill.py` does not guard it: an undeclared key or a bad override passes silently, and it now covers every planning document. v7.2.0 ships `resolve_customization.py --check`, which errors on an unknown key. Bind adds it to its own validation (P5-13.4).

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **The CI pin is `v7.2.0`.** (Re-run at 40.5: yes.) `BMAD_CORE` in `.github/workflows/ci.yml` is `c978bf8542c3f13f734dc70356266d40514c3a94`, and the checkout resolves to the `v7.2.0` tag. PASS: the CI log shows the commit, and `git grep e734d3a` over the repository returns nothing outside planning history.
2. **No `e734d3a` remains in CI or in the tools.** (Re-run at 40.5: yes.) No workflow, script, test or fixture names the old pin. PASS: a fence over `.github/`, `tools/`, `skills/` and `references/`, with a mutant re-inserting the SHA. The one exemption, if any, is named by path.
3. **Every tool reads the grouped layout.** (Re-run at 40.5: yes.) Every tool and test that reads `$BMAD_TREE/skills/bmad/...` or `skills/bmad-agent-po/...` reads `skills/<module>/<skill>/` instead: `bmad` and `bmad-facilitate` from `core-tools`, `bmad-agent-po`, `bmad-build`, `bmad-build-auto`, `bmad-code-review` and `bmad-retrospective` from `method`. PASS: the tool tests green against the `v7.2.0` tree, and a fence that fails on a flat path to those skills, with a mutant.
4. **`bind-targets.toml` holds exactly the nine slots.** (Re-run at 40.5: yes.) `references/bind-targets.toml` declares the nine slots of P5-13.2 on six skills, and no slot for `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` or `bmad-prfaq`. PASS: a test asserting the slot set as a **set**, by skill, table and key. An added slot fails as surely as a removed one, and the count is nine.
5. **`on_complete` is unbound.** (Re-run at 40.5: yes.) No slot names `on_complete` on `bmad-facilitate`, and `bind` writes nothing to that key. PASS: the slot-set test, plus a bind on a fixture showing the key absent from `_bmad/custom/bmad-facilitate.toml`.
6. **The texts are unchanged.** The `[text]` and `[vars]` entries are byte-identical to their state before this story; only their membership in the table moves. PASS: a diff of those two sections against the pre-story commit, showing no change. (40.3 rewrites them.)
7. **Every bound slot exists at the pinned core (FR303).** (Re-run at 40.5: yes.) The slot-existence check resolves each of the nine slots against the `v7.2.0` skill's `customize.toml` and passes, and `ma-atlassian-bind status` reports every target "bound" on a fixture with the `v7.2.0` skills installed. PASS: the check and `status` on the fixture.
8. **Bind validates with `resolve_customization.py --check` (P5-13.4).** (Re-run at 40.5: yes.) After writing a target's file, bind runs `resolve_customization.py --check` on it, in addition to its own checks, and refuses to leave a file that fails. A file bind wrote with an undeclared key is reported and left unchanged. PASS: a bind on a fixture, and a mutant that writes an unknown key to `bmad-facilitate` and turns the test red.
9. **The whole extensions CI is green on `v7.2.0`.** (Re-run at 40.5: yes.) Every job passes with the new pin, including the contract validator, the manifest validation and the bind tests. PASS: CI green on the story's commit.
10. **The Epic 38 gate case that names the removed skills is reported, not deleted silently.** (Re-run at 40.5: no.) The Epic 38 gate has a case that names `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` or `bmad-prfaq`. This story changes or retires it, and the verification record lists the case by name with the reason. PASS: the case is named in the record; no gate case disappears without a line saying so.
11. **`unbind` still restores the tree byte for byte.** (Re-run at 40.5: yes.) With the new membership, `bind` then `unbind` on a fixture restores every file's hash, line endings included. PASS: the hashes.

## Tasks / Subtasks

- [ ] T1 Read Decision **P5-13**, `epic-runs/epic-36/36-7-ga-regate.md` (AC1, the layout section, the AC4 bind table), `.github/workflows/ci.yml`, `references/bind-targets.toml` and `scripts/bind.py`
- [ ] T2 Move `BMAD_CORE` to `c978bf8542c3f13f734dc70356266d40514c3a94`; remove every `e734d3a` (AC1, AC2)
- [ ] T3 `git grep` for `skills/bmad/` and `skills/bmad-agent-po`; repoint every tool, test and fixture to the grouped layout (AC3)
- [ ] T4 Rewrite `references/bind-targets.toml` membership to the nine slots; leave `[text]` and `[vars]` alone (AC4, AC5, AC6)
- [ ] T5 Slot-existence check and `status` against the `v7.2.0` skills (AC7)
- [ ] T6 Add `resolve_customization.py --check` to bind's validation, with a mutant (AC8)
- [ ] T7 Run the whole extensions CI on `v7.2.0` and fix what the layout or the removed skills break (AC9)
- [ ] T8 Find the Epic 38 gate case that names the removed skills; change or retire it and record it (AC10)
- [ ] T9 `bind` / `unbind` byte-for-byte on the new membership (AC11)
- [ ] T10 Tracker row; this file; commit, push `feat/40-6-repin-extensions-v7-2-0`, self-review, PR

## Dev Notes

- **D1 Resolve the SHA from the tag, and write the full SHA.** `v7.2.0` is `c978bf8542c3f13f734dc70356266d40514c3a94` (36.7 AC1). Pin the commit, not the tag name: a tag can move.
- **D2 Texts first moved, then rewritten.** Resist improving the conditional texts here. 40.3 owns them, and a texts change inside a layout-and-pin change would be invisible in review. AC6 is the fence for that.
- **D3 The grouped layout is a path change only.** Skills install side by side, and `findSetupPy` looks for `<root>/bmad/scripts/setup.py` in installed roots, which is unaffected (36.7, L7). Only code that reads the **upstream tree** changes.
- **D4 `bmad-facilitate` is the unguarded target.** It is the one bind target without a `workflow.md`, so `render_skill.py` will not halt on a bad override. That is why AC8 exists and why AC7's slot check matters: a wrong key here fails silently for every planning document.
- **D5 `--check` is new at GA.** Confirm its exit codes and output on the `v7.2.0` tree before relying on them, and record what it does and does not catch.
- **D6 No preserved copy of the old pin.** By PO decision nothing keeps `e734d3a` fetchable. Do not add a fallback ref "in case".
- **D7 `ma-agents` is not changed here.** `bmadRef.core` moves in Story 36.7 AC3, and `bmadRef.extensions` takes the extensions tag built on `v7.2.0` after this story merges.

## Testing

In `ma-bmad-extensions`:

- The `e734d3a` fence over `.github/`, `tools/`, `skills/` and `references/`, with a mutant (AC2).
- The grouped-layout fence and the tool tests against the `v7.2.0` tree (AC3).
- The slot-set test: nine, as a set, by skill, table and key; `on_complete` absent (AC4, AC5).
- The text-section equality check (AC6).
- Slot existence and `status` on a `v7.2.0` fixture (AC7).
- Bind with `--check`, and an unknown-key mutant on `bmad-facilitate` (AC8).
- `bind` then `unbind` hashes (AC11).
- The full CI run (AC9).

## Out of scope

- Rewriting the slot texts (40.3).
- The Jira store deltas: the `program` key, the `write` payload, the workspace-merged store file (40.7).
- The config questions, the required set and the migrations (40.4).
- The release gate (40.5).
- `ma-agents` `bmadRef.core` (Story 36.7 AC3) and `bmadRef.extensions`.
- Keeping any copy or ref of `e734d3a`.

## Verification record

Not started.
