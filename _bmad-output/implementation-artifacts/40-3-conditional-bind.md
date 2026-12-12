# Story 40.3 — Conditional bind: every override carries the MCP-or-default conditional, so a bound project with no MCP server runs the stock BMAD flow

Status: done
Blocked on: 40.1, 40.2 (both done), **40.6** (the re-pin of `ma-bmad-extensions` to BMAD v7.2.0; this story's nine-slot table exists only at the new pin)
Wave: 2 (Epic 40), in parallel with 40.7

**FR:** FR290 (every override is conditional on an Atlassian MCP server being available to the agent: with one, the skill publishes and reads through its tools; with none, the skill follows the default BMAD behaviour and uses the local initiative store under `core.output_folder`), FR291 (bind is idempotent and reversible; `unbind` restores the tree byte for byte; a user-authored value is a reported collision, never an overwrite). **Decisions:** **P5-12** (Atlassian through MCP, 2026-12-06), which revises P5-11.4 (Atlassian overlay), and **P5-13** (GA re-pin to BMAD v7.2.0, 2026-12-10), which re-targets the bind table. P5-12.2 (the conditional is instruction text; both branches complete instructions), P5-12.3 (the fallback is stock BMAD) and P5-12.7 (the mechanism unchanged; only the text moves) are this story's. P5-13.2 (the table is nine slots on six skills) and P5-13.3 (the publish text is document-agnostic and handles the pre-Close frontmatter) replace the table membership that P5-12.7 had kept.

## Story

As a **developer on a project bound to ma-atlassian**,
I want every override the bind wrote to work whether or not my agent has Atlassian MCP tools,
so that a teammate without an MCP server gets the stock BMAD flow with no Atlassian text in the way, instead of an instruction to run a publish that cannot happen.

## Context

`ma-atlassian-bind` writes **nine slots across six upstream skills** at BMAD v7.2.0 (Decision P5-13.2), listed in `references/bind-targets.toml` (rewritten by 40.6) and fixed for the pinned core (`bmadRef.core`):

| Role | Skills | Section | Key |
|---|---|---|---|
| publish every finished planning document to the planning destination | `bmad-facilitate` | `[workflow]` | `external_handoffs` |
| read Confluence before drafting | `bmad-facilitate` | `[workflow]` | `external_sources` |
| read the ticket's Confluence page | `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` |
| Jira identity clause and type/status maps | `bmad-agent-po` | `[agent]` | `persistent_facts` |
| publish ticket pages after a board / store change | `bmad-agent-po` | `[workflow]` | `board_after`, `store_after` |

The Epic 38 table had sixteen slots on eleven skills. Upstream removed five of them at GA (`bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief`, `bmad-prfaq`); every planning, UX and architecture document now runs through `bmad-facilitate`. `bmad-facilitate` also declares `on_complete`, which is **deliberately unbound** (P5-13.2): its finalize runs `external_handoffs` at step 8 and `on_complete` at step 9, so a publish text in both would publish every document twice. This story writes no text for `on_complete`.

The text of each comes from `[text]` and `[vars]` in the same file. Today those texts are **unconditionally Atlassian**. `read_planning` begins "Before drafting … search the Confluence planning destination"; `publish_planning` begins "Publish each finished document to the Confluence planning destination: run `{publish_command}`". A project whose agent has no Atlassian MCP tools is told to do something it cannot do.

The nearest thing to a conditional today is `{confluence_access}`, and it is the **wrong** conditional:

> "Reach Confluence through the MCP server that the user's ma-atlassian answer `confluence_mcp_server` names …, or through the Confluence REST API with the host's ambient credentials when that answer is empty."

Both branches are Atlassian. Epic 40 replaces the second branch with **stock BMAD**: the local initiative store under `core.output_folder`. It also removes the answer that selects the branch — FR300 deletes `confluence_mcp_server` — so the test becomes "does this agent have Atlassian MCP tools", which the agent answers for itself.

**This story is where the epic's promise is kept or broken.** 40.1 and 40.2 remove things; this one changes what every bound project's agent actually reads. The failure mode to design against is a text that reads as a conditional to a reviewer but as an instruction to an agent — "if you have Atlassian MCP tools, publish to Confluence; otherwise continue" leaves an agent with no MCP server unsure whether "continue" means skip the step or do the default-BMAD thing. **Name both branches.**

**What stays exactly as it is (FR291).** `bind` still inserts each owned key into its existing `[workflow]` or `[agent]` table, still brackets it with `# ma-atlassian:start <table>.<key>` / `# ma-atlassian:end`, still leaves the file unchanged and reports a collision when the key already holds a user's value, still refuses to write a key the target's installed `customize.toml` does not declare, still validates its own output on every target including `bmad-facilitate`, which has no `workflow.md`, and `unbind` still removes only the lines it wrote. None of that is reopened. This story changes the **text**, not the mechanism.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **Every slot's text carries the conditional (FR290).** (Re-run at 40.5: yes.) Each of the nine slots resolves to text that names **both** branches: with Atlassian MCP tools, what to do through them; without, what the stock BMAD flow is for that step. PASS: a test that resolves every slot of `references/bind-targets.toml` and fails any whose text lacks both branches, naming the slot by skill, table and key — a count, so adding a tenth slot without a conditional fails too.
2. **The default branch is stock BMAD, not a degraded Atlassian path (FR290).** (Re-run at 40.5: yes.) The no-MCP branch of a publish slot names the local initiative store under `core.output_folder` as the destination and asks for nothing further; the no-MCP branch of a read slot names the local store as the source. No branch mentions a mirror, a queue, a retry, a "when Confluence comes back" or an offline mode. PASS: a fence over the resolved texts for those words, with a mutant.
3. **No bound project is told to run a deleted script (40.2).** (Re-run at 40.5: yes.) `publish_command` and `publish_engine` name no `.cjs` script. If 40.2 already rewrote them under its AC7, this story confirms it rather than rewriting again. PASS: the AC1 resolution test also fails on any `.cjs` reference.
4. **No credential and no endpoint in anything bind writes (FR289, FR290).** (Re-run at 40.5: yes.) After a bind on a fixture project, no file under `_bmad/custom/` and no resolved slot text contains `rest/api/`, `CONFLUENCE_PERSONAL_TOKEN`, `JIRA_PERSONAL_TOKEN`, `Authorization` or a site URL. PASS: a fence over the files `bind` actually wrote, not over the source table alone.
5. **`unbind` still restores the tree byte for byte (FR291).** (Re-run at 40.5: yes.) On a fixture tree: hash every target file, `bind`, `unbind`, hash again — identical, line endings included. Also with a user-authored value present in one target (which `bind` must have refused), and on a target with no `workflow.md`. PASS: the hashes, for all three cases.
6. **A user-authored override is still a reported collision (FR291).** (Re-run at 40.5: yes.) A target whose owned key already holds a value the user wrote is left unchanged and listed in the report. The new conditional text does not change that: a collision is about the key, not the text. PASS: the existing `tools/test_bind.py` case, still green, extended to assert the file byte-identical after the refused bind.
7. **Bind is still idempotent.** (Re-run at 40.5: yes.) Two binds in a row change no file on the second run; `bind` after `bmad setup` or a module install re-establishes the same bytes. PASS: hashes across a double run.
8. **The 36.4 contract validator passes on every written file.** (Re-run at 40.5: yes.) `tools/validate_customize.py` passes on each `_bmad/custom/<skill>.toml` that `bind` writes, for every one of the six target skills. PASS: the validator in the bind test, not only in CI on the source tree — the written file is what the agent reads.
9. **`status` tells the truth about the new shape.** (Re-run at 40.5: yes.) `ma-atlassian-bind status` lists both destinations, every target with its state, and every required answer that is empty — under FR300's **five** questions, not the nine. If 40.4 has not landed yet, `status` must not report a missing `jira_site` or `confluence_site` as unbound. PASS: `status` on a fixture bound under the new shape ends `status: bound`.

## Tasks / Subtasks

- [ ] T1 Read FR290 and FR291 as amended, Decision **P5-12** (P5-12.2, P5-12.3, P5-12.7), `references/bind-targets.toml` in full, and `scripts/bind.py`'s text resolution
- [ ] T2 Rewrite `[vars]`: `confluence_access` becomes the MCP-or-stock-BMAD conditional; `publish_command` and `publish_engine` lose the script (or are confirmed, if 40.2 did it)
- [ ] T3 Rewrite the `[text]` entries so each names both branches; the planning publish text is document-agnostic and handles the pre-Close frontmatter (AC1, AC2, D7)
- [ ] T4 The slot-resolution test: every slot, both branches, no `.cjs`, counted (AC1, AC3)
- [ ] T5 The written-file fence for credentials and endpoints (AC4)
- [ ] T6 The byte-for-byte `unbind`, collision, idempotence and validator cases (AC5-AC8)
- [ ] T7 `status` under five answers (AC9) — coordinate with 40.4, which changes the answers themselves
- [ ] T8 Tracker row; this file; commit, push `feat/40-3-conditional-bind`, self-review, PR

## Dev Notes

- **D1 Write the texts for an agent, not for a reviewer.** Each branch should be a complete instruction on its own. "Otherwise, continue" is the failure: it does not say whether to skip the step or to do the local-store equivalent. Prefer "With no Atlassian MCP tools available: write the finished document to the initiative store under `core.output_folder` and say once that nothing was published."
- **D2 Nine slots, a handful of texts.** The texts are shared: the ticket-page read fills four slots (`bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective`). Fix the text once and four slots move; a per-slot edit would be duplication the table was built to avoid. But AC1 asserts at the **slot** level, because a future slot added with a new text is exactly what a text-level assertion would miss.
- **D3 `{confluence_access}` is the trap.** It reads like a conditional and is not one — both its branches are Atlassian. An implementation that keeps its shape and swaps the words will produce text that still assumes Confluence. Rewrite it from the FR, not from the existing sentence.
- **D4 One target has no `workflow.md`.** `bmad-facilitate` is the only target without one: it is `SKILL.md` plus resolver skills, so `render_skill.py`'s halt does not guard it, and an undeclared key or an unparsable override passes **silently**. Every planning, UX and architecture document now runs through it, so this matters more at GA than it did at the pin, when it was one of six. That is why AC8 runs the validator on the written file rather than trusting CI on the source, and why 40.6 adds `resolve_customization.py --check` to bind (P5-13.4). Every other target (`bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective`, `bmad-agent-po`) has a `workflow.md` that `render_skill.py` renders.
- **D5 Nothing here is a mechanism change.** If this story finds itself editing `bind.py`'s insertion, bracketing, collision or validation logic, it has left its scope. The one likely exception is placeholder substitution, if `[vars]` gains or loses a `{name}` — and an unknown `{name}` must still stop bind, as it does today.
- **D6 The user-scoped answers are gone.** `bind` used to write "the answer named `confluence_mcp_server`" rather than its value, so a team file carried no one user's setting. With the answer deleted that care is no longer needed — but check that no text still names a user-scoped answer, or `bind` will resolve a placeholder that has no source.
- **D7 The planning publish runs before Close, so its frontmatter is not final.** `bmad-facilitate`'s finalize runs `external_handoffs` at step 8 and Close afterwards, so the page `publish_planning` sends carries the document's pre-Close frontmatter, with `status` not yet `final` (Sprint Change Proposal 2026-12-10, section 3; P5-13.3). The text must handle this and say which way it does: either strip the frontmatter before publishing, or state the status on the page. Do not leave it to the agent to notice. The alternative, publishing from `on_complete` after Close, is rejected: it moves the publish off the slot upstream documents for "where finished documents go" (its own example is a Confluence upload). Because one slot now serves every document type, the text names the finished document by its path in the run, never by its type.

## Testing

In `ma-bmad-extensions`, extending `tools/test_bind.py`:

- Slot resolution: every slot of the table resolves; each resolved text contains both branches; none contains `.cjs`; the slot count is asserted (AC1, AC3).
- Written-file fence over `_bmad/custom/` after a bind (AC4), with mutants re-inserting each banned token.
- `bind` → `unbind` byte-for-byte, in three shapes: clean tree, tree with a user-authored collision, target with no `workflow.md` (AC5).
- Double bind, no change on the second (AC7).
- `validate_customize.py` over each written file, all six targets (AC8).
- `status` on a fixture bound under five answers ends `status: bound` (AC9).

A mutant per fence: strip one branch from one text and show AC1 goes red naming that slot; re-insert a `.cjs` reference and show AC3 goes red.

## Out of scope

- The Jira starter and verb record (40.1); the engine deletion (40.2).
- The config questions, the installer's required set and `migration-2.toml` (40.4).
- Any change to `bind`'s insertion, bracketing, collision-reporting or validation mechanism (FR291, unchanged).
- The bind target table's **membership**. Nine slots across six skills, fixed by P5-13 for `bmadRef.core`; adding or removing a target is a different change with a different FR.
- The re-pin itself, the grouped-layout tool paths, the `bind-targets.toml` membership and bind's `--check` validation (40.6), and the Jira store deltas at GA (40.7).

## Verification record

**DONE 2026-12-12** — `ma-bmad-extensions` PR #18, merged as `c672629` (one commit, `7dd3c01`). 5 files, +247 / −55. Both CI jobs green on the push run and the pull-request run. Every command below was run locally against a BMAD tree fetched at `c978bf8542c3f13f734dc70356266d40514c3a94`, and again in CI.

**What changed.** `bind-targets.toml`'s `[vars]`/`[text]` were rewritten: `confluence_access` is deleted — both of its branches were Atlassian and it named the `confluence_mcp_server` answer FR300 removes — and `mcp_branch`, `no_mcp_branch` and `local_store` replace it. `{confluence_site}` and `{jira_site}` are gone from `planning_destination`, `tickets_destination` and `jira_maps`. `publish_engine` is byte-identical. In `bind.py`, `REQUIRED` became `("jira_project_key", "planning_space")` and `derived()` no longer offers the two site answers. `workflow.md` lost the sentence listing the old required set. No insertion, bracketing, collision or validation logic was touched.

Per AC:

- **AC1 — every slot carries the conditional.** New `conditional` case resolves all nine slots through the shipped `bind.py` and asserts both branch markers per TEXT, not per slot: `persistent_facts` carries two of Sofia's facts, and a slot-level assertion would pass with the conditional on only one of them. Six table mutants are each caught naming the damaged slot: the fallback replaced by a bare "Otherwise, continue"; a missing with-MCP branch; a queued fallback; a fallback that does not name the local store; and a tenth slot with a non-conditional text (caught as "expected 9").
- **AC2 — the fallback is stock BMAD.** Each no-MCP branch must name the initiative store under `core.output_folder`, checked on the text *after* the no-MCP marker. A fence over every resolved text rejects mirror, queue, retry, "comes back" and offline framings, proved by the `queued-fallback` mutant. This is D1's failure mode: both branches are complete instructions, so an agent is never left guessing whether "otherwise continue" means skip or do the local equivalent.
- **AC3 — no deleted script.** `\.cjs\b` over every resolved text, with a `cjs-back` mutant. Confirms 40.2's work held: `publish_command` no longer exists and `publish_engine` names no script.
- **AC4 — no credential, no endpoint.** New `no-credentials` case binds a fixture and fences the seven files bind wrote (six `<skill>.toml` plus the store file) and every resolved text against `rest/api/`, `CONFLUENCE_PERSONAL_TOKEN`, `JIRA_PERSONAL_TOKEN`, `Authorization` and `https?://`, one mutant per token. The `{jira_site}` exemption 40.1 left in `no-jira-store` was deleted; that case is now green with no exemptions at all.
- **AC5 — unbind restores byte for byte.** The `unbind` case over a clean tree, a CRLF tree, a tree with no final newline, `bmad-facilitate` (the target with no `workflow.md`), and user store keys; plus the new tail of the `collision` case.
- **AC6 — a user override is still a reported collision.** `collision` extended to assert the file is byte-identical to the user's after the refused bind *and* after unbind, with the personal layer untouched.
- **AC7 — idempotence.** Second bind leaves bytes and mtimes unchanged: `0 key(s) written, 0 updated, 19 unchanged`.
- **AC8 — the contract validator passes on every written file.** The `validator` case reads `validate_customize.py --json` over the project's real `_bmad/custom/`, and asserts each of the six targets is an override the validator opened, every owned key is classified `defined`, and no finding names the file. The `fresh` case additionally runs 40.6's `resolve_customization.py --check` per target. This matters because six of the targets have no `workflow.md` at the pin, where an undeclared key would otherwise pass silently (P5-11.4).
- **AC9 — status under the five answers.** The `status` case was rewritten: neither destination line names a site, `jira_site`/`confluence_site` are never reported as missing answers, bind and status both work with both sites empty, and the fixture ends `status: bound`.
- **Whole suite.** CI's bind step is green: 19 cases and 19 of 19 `bind.py` mutants red. Also green locally: `test_pin.py --mutants` (5 checks, 22 of 22), `test_atlassian_reduction.py --mutants` (4 checks, 14 mutants), `test_migrate_binding.py` 10/10 — the proof that the `REQUIRED` change does not break the 3.x migration — `validate_customize.py --render`, `sweep.py`, `lint_uv_guidance.py`, `check_assignment.py`, `check_names.py`.

**40.6's tripwire, honoured.** `test_pin.py`'s `TEXT_SHA256` was re-pinned to the rewritten sections (vars `3fc52249…`, text `82eb9ee1…`) and its "a text changed" mutant anchor moved onto surviving text, because the old anchor string no longer exists and the mutant would have failed to apply rather than failing the test. The check is not weakened: both its mutants are still red.

**Self-review findings, all fixed before the commit:**

1. **The AC8 case validated the wrong thing (high).** The first version copied each written file into an isolated directory and ran the validator there; the validator resolves against `--project-root`, so every lifted file reported four `resolver-lost` findings and the case went red on `bmad-agent-po`. A test that fails for a reason it created is one step from a test that passes for one. Rewritten to read the validator's report over the real custom directory.
2. `overrides[].owned` holds dicts, not dotted strings, so `set()` on it raised `TypeError: unhashable type: 'dict'`. Changed to a `(table, key) → classification` map.
3. The `.cjs` mutant named `confluence_publish.cjs`, which `test_atlassian_reduction.py` bans repo-wide — that fence caught the mutant itself. Changed to a generic `publish_pages.cjs`, with a comment saying why.
4. A `test_pin.py` mutant anchor died with the old text (see the tripwire note above).
5. The `collision` case label and the module docstring did not describe the new assertions. Updated.

**Decisions taken in implementation, for the PO to confirm or reverse:**

1. **`bind.py`'s `REQUIRED` and `status` were changed here, ahead of 40.4.** AC9 demands status under five questions, and with no text naming a site, requiring `jira_site`/`confluence_site` would refuse a bind over answers nothing consumes. Removing them from `derived()` too turns any future `{jira_site}` in the table into a hard "unknown placeholder" stop — a fence, not a loosening. `ANSWER_KEYS` still reads all nine answers; deleting the questions remains 40.4's.
2. **`migration-1.toml` and `migrate_binding.js` were deliberately not touched**, and this story hands them to 40.4: migration-1 still asks a 3.x migrator for `confluence_site`, and `migrate_binding.js` carries its own `REQUIRED` set of four that now disagrees with `bind.py`'s two. P5-12.8 and this story's "Out of scope" both assign the repair to 40.4.
3. **40.7's files were left alone** — `config/jira-onprem-ticketing.toml`, the Jira store starter and `tools/test_jira_starter.py` needed no change.

**Environment note.** The `bmad-dev-story` and `bmad-code-review` skills are not registered in this environment (`SearchSkills` returns nothing for either). The implementer followed the story file directly and ran the repo's own `code-review` skill for the self-review. The process was followed; the skill mechanism was not available.
