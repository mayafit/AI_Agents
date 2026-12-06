# Story 40.3 — Conditional bind: every override carries the MCP-or-default conditional, so a bound project with no MCP server runs the stock BMAD flow

Status: backlog
Blocked on: 40.1, 40.2
Wave: 1 (Epic 40)

**FR:** FR290 (every override is conditional on an Atlassian MCP server being available to the agent: with one, the skill publishes and reads through its tools; with none, the skill follows the default BMAD behaviour and uses the local initiative store under `core.output_folder`), FR291 (bind is idempotent and reversible; `unbind` restores the tree byte for byte; a user-authored value is a reported collision, never an overwrite). **Decisions:** **P5-12** (Atlassian through MCP, 2026-12-06), which revises P5-11.4 (Atlassian overlay). P5-12.2 (the conditional is instruction text; both branches complete instructions), P5-12.3 (the fallback is stock BMAD) and P5-12.7 (the mechanism and the table's membership unchanged; only the text moves) are this story's.

## Story

As a **developer on a project bound to ma-atlassian**,
I want every override the bind wrote to work whether or not my agent has Atlassian MCP tools,
so that a teammate without an MCP server gets the stock BMAD flow with no Atlassian text in the way, instead of an instruction to run a publish that cannot happen.

## Context

`ma-atlassian-bind` writes **sixteen slots across eleven upstream skills**, listed in `references/bind-targets.toml` and fixed for the pinned core (`bmadRef.core`):

| Role | Skills | Key |
|---|---|---|
| publish to the planning destination | `bmad-prd`, `bmad-architecture`, `bmad-facilitate` | `external_handoffs` |
| read Confluence before drafting | `bmad-prd`, `bmad-architecture`, `bmad-facilitate` | `external_sources` |
| publish to the planning destination | `bmad-ux`, `bmad-product-brief`, `bmad-prfaq` | `on_complete` |
| read the ticket's Confluence page | `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `activation_steps_prepend` |
| Jira identity clause and type/status maps | `bmad-agent-po` | `persistent_facts` |
| publish ticket pages after a board / store change | `bmad-agent-po` | `board_after`, `store_after` |

The text of each comes from `[text]` and `[vars]` in the same file. Today those texts are **unconditionally Atlassian**. `read_planning` begins "Before drafting … search the Confluence planning destination"; `publish_planning` begins "Publish each finished document to the Confluence planning destination: run `{publish_command}`". A project whose agent has no Atlassian MCP tools is told to do something it cannot do.

The nearest thing to a conditional today is `{confluence_access}`, and it is the **wrong** conditional:

> "Reach Confluence through the MCP server that the user's ma-atlassian answer `confluence_mcp_server` names …, or through the Confluence REST API with the host's ambient credentials when that answer is empty."

Both branches are Atlassian. Epic 40 replaces the second branch with **stock BMAD**: the local initiative store under `core.output_folder`. It also removes the answer that selects the branch — FR300 deletes `confluence_mcp_server` — so the test becomes "does this agent have Atlassian MCP tools", which the agent answers for itself.

**This story is where the epic's promise is kept or broken.** 40.1 and 40.2 remove things; this one changes what every bound project's agent actually reads. The failure mode to design against is a text that reads as a conditional to a reviewer but as an instruction to an agent — "if you have Atlassian MCP tools, publish to Confluence; otherwise continue" leaves an agent with no MCP server unsure whether "continue" means skip the step or do the default-BMAD thing. **Name both branches.**

**What stays exactly as it is (FR291).** `bind` still inserts each owned key into its existing `[workflow]` or `[agent]` table, still brackets it with `# ma-atlassian:start <table>.<key>` / `# ma-atlassian:end`, still leaves the file unchanged and reports a collision when the key already holds a user's value, still refuses to write a key the target's installed `customize.toml` does not declare, still validates its own output on every target including the six with no `workflow.md`, and `unbind` still removes only the lines it wrote. None of that is reopened. This story changes the **text**, not the mechanism.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **Every slot's text carries the conditional (FR290).** (Re-run at 40.5: yes.) Each of the sixteen slots resolves to text that names **both** branches: with Atlassian MCP tools, what to do through them; without, what the stock BMAD flow is for that step. PASS: a test that resolves every slot of `references/bind-targets.toml` and fails any whose text lacks both branches, naming the slot by skill, table and key — a count, so adding a seventeenth slot without a conditional fails too.
2. **The default branch is stock BMAD, not a degraded Atlassian path (FR290).** (Re-run at 40.5: yes.) The no-MCP branch of a publish slot names the local initiative store under `core.output_folder` as the destination and asks for nothing further; the no-MCP branch of a read slot names the local store as the source. No branch mentions a mirror, a queue, a retry, a "when Confluence comes back" or an offline mode. PASS: a fence over the resolved texts for those words, with a mutant.
3. **No bound project is told to run a deleted script (40.2).** (Re-run at 40.5: yes.) `publish_command` and `publish_engine` name no `.cjs` script. If 40.2 already rewrote them under its AC7, this story confirms it rather than rewriting again. PASS: the AC1 resolution test also fails on any `.cjs` reference.
4. **No credential and no endpoint in anything bind writes (FR289, FR290).** (Re-run at 40.5: yes.) After a bind on a fixture project, no file under `_bmad/custom/` and no resolved slot text contains `rest/api/`, `CONFLUENCE_PERSONAL_TOKEN`, `JIRA_PERSONAL_TOKEN`, `Authorization` or a site URL. PASS: a fence over the files `bind` actually wrote, not over the source table alone.
5. **`unbind` still restores the tree byte for byte (FR291).** (Re-run at 40.5: yes.) On a fixture tree: hash every target file, `bind`, `unbind`, hash again — identical, line endings included. Also with a user-authored value present in one target (which `bind` must have refused), and on a target with no `workflow.md`. PASS: the hashes, for all three cases.
6. **A user-authored override is still a reported collision (FR291).** (Re-run at 40.5: yes.) A target whose owned key already holds a value the user wrote is left unchanged and listed in the report. The new conditional text does not change that: a collision is about the key, not the text. PASS: the existing `tools/test_bind.py` case, still green, extended to assert the file byte-identical after the refused bind.
7. **Bind is still idempotent.** (Re-run at 40.5: yes.) Two binds in a row change no file on the second run; `bind` after `bmad setup` or a module install re-establishes the same bytes. PASS: hashes across a double run.
8. **The 36.4 contract validator passes on every written file.** (Re-run at 40.5: yes.) `tools/validate_customize.py` passes on each `_bmad/custom/<skill>.toml` that `bind` writes, for every one of the eleven target skills. PASS: the validator in the bind test, not only in CI on the source tree — the written file is what the agent reads.
9. **`status` tells the truth about the new shape.** (Re-run at 40.5: yes.) `ma-atlassian-bind status` lists both destinations, every target with its state, and every required answer that is empty — under FR300's **five** questions, not the nine. If 40.4 has not landed yet, `status` must not report a missing `jira_site` or `confluence_site` as unbound. PASS: `status` on a fixture bound under the new shape ends `status: bound`.

## Tasks / Subtasks

- [ ] T1 Read FR290 and FR291 as amended, Decision **P5-12** (P5-12.2, P5-12.3, P5-12.7), `references/bind-targets.toml` in full, and `scripts/bind.py`'s text resolution
- [ ] T2 Rewrite `[vars]`: `confluence_access` becomes the MCP-or-stock-BMAD conditional; `publish_command` and `publish_engine` lose the script (or are confirmed, if 40.2 did it)
- [ ] T3 Rewrite the seven `[text]` entries so each names both branches (AC1, AC2)
- [ ] T4 The slot-resolution test: every slot, both branches, no `.cjs`, counted (AC1, AC3)
- [ ] T5 The written-file fence for credentials and endpoints (AC4)
- [ ] T6 The byte-for-byte `unbind`, collision, idempotence and validator cases (AC5-AC8)
- [ ] T7 `status` under five answers (AC9) — coordinate with 40.4, which changes the answers themselves
- [ ] T8 Tracker row; this file; commit, push `feat/40-3-conditional-bind`, self-review, PR

## Dev Notes

- **D1 Write the texts for an agent, not for a reviewer.** Each branch should be a complete instruction on its own. "Otherwise, continue" is the failure: it does not say whether to skip the step or to do the local-store equivalent. Prefer "With no Atlassian MCP tools available: write the finished document to the initiative store under `core.output_folder` and say once that nothing was published."
- **D2 Sixteen slots, seven texts.** The texts are shared: `publish_planning` fills six slots. Fix the text once and sixteen slots move; a per-slot edit would be duplication the table was built to avoid. But AC1 asserts at the **slot** level, because a future slot added with a new text is exactly what a text-level assertion would miss.
- **D3 `{confluence_access}` is the trap.** It reads like a conditional and is not one — both its branches are Atlassian. An implementation that keeps its shape and swaps the words will produce text that still assumes Confluence. Rewrite it from the FR, not from the existing sentence.
- **D4 Six targets have no `workflow.md`.** `bmad-prd`, `bmad-architecture`, `bmad-facilitate`, `bmad-ux`, `bmad-product-brief` and `bmad-prfaq` are `SKILL.md` plus resolver skills at the pin, so `render_skill.py`'s halt does not guard them: an undeclared key or an unparsable override passes **silently**. That is why AC8 runs the validator on the written file rather than trusting CI on the source. P5-11.4 records this; it has not changed.
- **D5 Nothing here is a mechanism change.** If this story finds itself editing `bind.py`'s insertion, bracketing, collision or validation logic, it has left its scope. The one likely exception is placeholder substitution, if `[vars]` gains or loses a `{name}` — and an unknown `{name}` must still stop bind, as it does today.
- **D6 The user-scoped answers are gone.** `bind` used to write "the answer named `confluence_mcp_server`" rather than its value, so a team file carried no one user's setting. With the answer deleted that care is no longer needed — but check that no text still names a user-scoped answer, or `bind` will resolve a placeholder that has no source.

## Testing

In `ma-bmad-extensions`, extending `tools/test_bind.py`:

- Slot resolution: every slot of the table resolves; each resolved text contains both branches; none contains `.cjs`; the slot count is asserted (AC1, AC3).
- Written-file fence over `_bmad/custom/` after a bind (AC4), with mutants re-inserting each banned token.
- `bind` → `unbind` byte-for-byte, in three shapes: clean tree, tree with a user-authored collision, target with no `workflow.md` (AC5).
- Double bind, no change on the second (AC7).
- `validate_customize.py` over each written file, all eleven targets (AC8).
- `status` on a fixture bound under five answers ends `status: bound` (AC9).

A mutant per fence: strip one branch from one text and show AC1 goes red naming that slot; re-insert a `.cjs` reference and show AC3 goes red.

## Out of scope

- The Jira starter and verb record (40.1); the engine deletion (40.2).
- The config questions, the installer's required set and `migration-2.toml` (40.4).
- Any change to `bind`'s insertion, bracketing, collision-reporting or validation mechanism (FR291, unchanged).
- The bind target table's **membership**. Sixteen slots across eleven skills is fixed for `bmadRef.core`; adding or removing a target is a different change with a different FR.

## Verification record

Not started.
