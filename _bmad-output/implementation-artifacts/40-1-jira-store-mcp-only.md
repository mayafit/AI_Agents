# Story 40.1 — Jira store, MCP form only: the starter keeps `setup`, `write` and `query` in their MCP form and loses the REST form, the token clauses and the REST failure guidance

Status: done
Blocked on: Epic 39 through 39.4 — **all merged** (#187, #189-#193, #194, #195), so the dependency is satisfied.
Also needs: the architecture revision — **written 2026-12-06 as Decision P5-12**, so this prerequisite is satisfied.
Wave: 0 (Epic 40; parallel with 40.2)

**FR:** FR289 (the Jira ticket-store starter reached **only** through an Atlassian MCP server available to the agent; ma-agents contains no code and no instruction text that calls Jira directly and holds no credential; with no MCP server the store is not selected and `bmad-agent-po` uses the ticket store BMAD configures by default; `[verbs]` `setup`, `write`, `query` in their MCP form, `write` covering create, transition, assign and link). **Decisions:** **P5-12** (Atlassian through MCP, with default BMAD as the fallback, 2026-12-06), which revises P5-11.4 (Atlassian overlay — the Jira paragraph). P5-12.1, P5-12.3 and P5-12.4 are this story's.

## Story

As the **ma-agents maintainer**,
I want the Jira store starter to describe exactly one way of reaching Jira — the tools of an Atlassian MCP server — and to carry no URL-shaped call, no personal access token and no HTTP failure guidance,
so that the product holds no credential, has no untestable code path aimed at an instance nobody here can reach, and a project without an MCP server simply runs stock BMAD instead of attempting an HTTP call it cannot authenticate.

## Context

The subject is one file: `skills/ma-atlassian-bind/config/jira-onprem-ticketing.toml` in `mayafit/ma-bmad-extensions` (144 lines at `8c7dbad`). Story 38.2 shipped it with **two forms of every verb**, chosen at run time by the `mcp_server` key:

> "Two forms of every verb, chosen by `mcp_server`: empty, the Jira REST API v2 through curl with the user's personal access token; set, the tools of that MCP server (mcp-atlassian 0.24.4…)."

This story deletes one of the two forms. What goes with it is the larger half: the `JIRA_PERSONAL_TOKEN` paragraph and its "never print it, never write it to a file" clauses, the basic-authentication fallback for instances with tokens disabled, the 401/403/400/404 failure guidance, and every `<site>/rest/api/2/...` path in `setup`, `write` and `query`.

**Why the REST form goes rather than staying "just in case".** Epic 40's brief is explicit: the REST forms target Jira **Data Center**, no Data Center instance is reachable from this project, and Epic 38's own gate recorded live items with no instance to run them against — ever. An untestable path is a liability, not a safety net. The MCP form, by contrast, was exercised: `references/jira-onprem-verbs.md` records the tool calls against `mcp-atlassian` 0.24.4, and `tools/jira_dc_mock.py` stood in for the instance.

**What does NOT change.** `[tickets.types]` and `[tickets.status]` are untouched — the BMad-type-to-Jira-work-type and BMad-state-to-Jira-status maps, the `dropped` / `Won't Do` resolution rule included. So are the `fields` and `reference` paragraphs, except where they name a REST call. The verb set stays `setup`, `write`, `query` (FR289). This is a reduction of one dimension, not a redesign of the store.

**The `mcp_server` key itself is the interesting question.** Today it is the switch between the two forms, and `bind` fills it from the `jira_mcp_server` answer. With one form left there is nothing to switch, and FR300 (already amended in the PRD) removes `jira_mcp_server` from the config questions entirely — the MCP server available to the agent carries the site and the credentials. So `site` and `mcp_server` both lose their source. AC3 decides their fate explicitly rather than leaving two keys that `bind` can no longer fill.

**The planning gap this story named is now closed.** When this file was written the PRD was amended (FR289, FR290, FR300 in `prd/capabilities/ma-agents-v7-line.md`) but the architecture was not: it still stated P5-11.9's nine config questions and described each verb as having "a REST form and an MCP form". **Decision P5-12 (2026-12-06)** supplies the revision the epic asked for, as a new decision rather than an edit to the originals. Cite P5-12; P5-11.4 and P5-11.9 carry one-line pointers to it and are otherwise unchanged. Still do not edit them in place — a later correction is a new decision, not a rewrite of a shipped one.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **No REST form survives in the starter (FR289).** (Re-run at 40.5: yes.) `config/jira-onprem-ticketing.toml` contains no `rest/api/`, no `curl`, no HTTP verb (`GET `, `POST `, `PUT `) used as a call, and no `<site>/` path. Each of `setup`, `write` and `query` holds exactly one form, and that form is the MCP one. PASS: a test that greps the shipped file for each banned token and names the line it found.
2. **No credential anywhere (FR289).** (Re-run at 40.5: yes.) The file names no `JIRA_PERSONAL_TOKEN`, no personal access token, no `Authorization` header, no basic-authentication fallback and no "never print it" clause — because no clause is needed once the product never holds one. PASS: the same test, with the credential tokens named separately from the REST tokens so the failure says which rule broke.
3. **`site` and `mcp_server` are resolved, not orphaned.** (Re-run at 40.5: yes.) FR300 removes `jira_site` and `jira_mcp_server` from the config questions, so `[store.answers]` in `references/bind-targets.toml` can no longer fill `tickets.site` or `tickets.mcp_server`. The story removes both keys from the starter and both rows from `[store.answers]`, leaving `tickets.key` fed by `jira_project_key`. If either key is kept, the story records what fills it and why a question that FR300 deleted is not needed. PASS: the starter and `[store.answers]` agree — every `[store.answers]` row names a key the starter declares, and every starter key that is empty by design is named in a comment as "filled by `bind`" or "left for the project".
4. **With no MCP server the store is not selected (FR289).** (Re-run at 40.5: yes.) The starter says, in `[tickets] access`, that it requires Atlassian MCP tools; and `bind` does not write `ticketing-store-config.toml` at all when the agent has no Atlassian MCP tools available — so `bmad-agent-po` falls through to the ticket store BMAD configures by default. **The detection is the agent's, not a probe:** a skill is instructions to an agent and the agent already knows which tools it has (epic brief, "No detection mechanism"). Express it as a conditional in the instruction text. PASS: the `access` text states the condition and the default-BMAD fallback in one place; a test asserts the conditional's presence by its shape, not by a quoted sentence, so rewording does not break it.
5. **`bind` writes nothing that could make a token-less project attempt an HTTP call.** (Re-run at 40.5: yes.) After `bind` on a project with no MCP server available, no file under `_bmad/custom/` holds a Jira URL, a `rest/api/` path or a credential variable name. PASS: a test that runs `bind.py` against a fixture project and greps every file it wrote.
6. **The maps are untouched (FR289).** (Re-run at 40.5: yes.) `[tickets.types]` and `[tickets.status]` are byte-identical to the merged Epic 38 version, the `dropped` → `Done` + resolution `Won't Do` rule included. PASS: a diff of those two tables against the `8c7dbad` content, asserted as equality rather than eyeballed.
7. **The verb record follows the file.** (Re-run at 40.5: yes.) `references/jira-onprem-verbs.md` (304 lines) loses its REST halves with the same rules as AC1 and AC2, and keeps the MCP record — including which `mcp-atlassian` toolsets each verb needs (`jira_issues`, `jira_transitions`, `jira_comments`, `jira_links`, `jira_users`, `jira_projects`) and the guidance for a tool missing from the server's list. That guidance changes: "clear `mcp_server` to use REST" is no longer an option, so it must say what the user does instead. PASS: the file greps clean under AC1/AC2, the toolset list survives, and no sentence offers REST as a remedy.
8. **The 36.4 contract validator passes.** (Re-run at 40.5: yes.) `tools/validate_customize.py` passes on every file this story changes, and the extensions repository's own CI gates stay green. PASS: CI.
9. **The tests that existed only for the REST form are 40.2's, not this story's.** (Re-run at 40.5: no.) `tools/test_jira_starter.py` and `tools/test_jira_verbs.py` are listed in Epic 40's scope for deletion **under 40.2**. This story must not leave them failing in the interim: it either updates them to assert the MCP-only shape or coordinates their removal with 40.2 in the same merge window. The story records which it did. PASS: the extensions CI is green at the merge of this story, not only after 40.2.

## Tasks / Subtasks

- [x] T1 Read Decision **P5-12**, which is the current decision for this work (P5-12.1, P5-12.3, P5-12.4). Do not edit P5-11.4 or P5-11.9 in place
- [x] T2 Read FR289 and FR300 as amended, `config/jira-onprem-ticketing.toml`, `references/jira-onprem-verbs.md`, and `[store]` / `[store.answers]` in `references/bind-targets.toml`
- [x] T3 Rewrite the starter: one MCP form per verb; `access` rewritten as the MCP requirement plus the default-BMAD fallback; credentials and failure guidance gone (AC1, AC2, AC4)
- [x] T4 Decide and apply the fate of `site` and `mcp_server`, and align `[store.answers]` (AC3)
- [x] T5 Rewrite `references/jira-onprem-verbs.md` to the MCP record alone, with a remedy that is not "use REST" (AC7)
- [x] T6 Assert the maps are unchanged (AC6); the fences for AC1/AC2 over the shipped file (AC1, AC2)
- [x] T7 The `bind` fixture test for AC5
- [x] T8 Settle `test_jira_starter.py` / `test_jira_verbs.py` with 40.2 so CI is green at this merge (AC9)
- [x] T9 Tracker row; this file; commit, push `feat/40-1-jira-store-mcp-only`, self-review, PR

## Dev Notes

- **D1 This is a reduction; resist redesigning the store.** The temptation is to "improve" the maps or the verb set while the file is open. FR289 fixes the verb set and AC6 fixes the maps. A changed map is a behaviour change for every bound project, and it would not be visible in a diff that is otherwise all deletions.
- **D2 The conditional is instruction text, not a probe.** No config answer, no file scan, no `which mcp` call. The epic is emphatic: "A skill is instructions to an agent, and the agent already knows which tools it has." If an implementation finds itself adding a question or a detection script, it has left the epic.
- **D3 `mcp-atlassian` is not an Atlassian product.** The verb record pins v0.24.4 (MIT). The product depends on *an* Atlassian MCP server being available, not on that one. Keep the tool names and toolset guidance as the record of what was verified, and avoid wording that makes `mcp-atlassian` a requirement.
- **D4 "Not selected" has to mean something concrete.** AC4 is the subtle one. `bmad-agent-po` reads `_bmad/custom/ticketing-store-config.toml` if it exists. If `bind` writes the file unconditionally and the store merely *says* it needs MCP, a project with no MCP server has a Jira store configured and an agent reading instructions it cannot follow. Not writing the file is what makes the fallback the stock default, so AC5's grep over `_bmad/custom/` is the real fence, not AC4's text.
- **D5 Two files in two repositories.** The starter and the verb record live in `ma-bmad-extensions`; nothing in the `ma-agents` installer changes in this story (40.4 owns the installer's required set). Do not bundle an installer change in here — 39.2 shipped the four-answer set as written and the epic says it is not re-specified by Epic 40.

## Testing

In `ma-bmad-extensions`:

- `tools/test_jira_starter.py` — updated: the MCP-only shape, the AC1/AC2 token fences, the AC6 map equality, the AC3 starter/`[store.answers]` agreement.
- `tools/test_jira_verbs.py` — updated: the verb record greps clean, the toolset list survives, no REST remedy.
- `tools/test_bind.py` — extended for AC5: `bind` on a fixture project writes no Jira URL, no `rest/api/` path and no credential variable name.

Each fence carries a mutant: re-insert one REST line, one credential clause and one changed map entry, and show each turns its test red. A fence that has never been seen to fail is not a fence.

## Out of scope

- The Confluence engine and its scripts (40.2).
- The bind override texts and their conditionals (40.3).
- The config questions themselves and the installer's `--yes` required set (40.4).
- Any migration of already-bound projects (40.4's `migration-2.toml`).
- Writing or shipping an MCP server. ma-agents consumes one.

## Verification record

**Delivered** in `mayafit/ma-bmad-extensions` PR #14, merged 2026-12-10 as `478b9c4`. Branch `feat/40-1-jira-store-mcp-only`. CI passed: `gates` and `offline`, two runs each.

### What changed

| File | Change |
|---|---|
| `config/jira-onprem-ticketing.toml` | One MCP form per verb. Removed: the REST forms, every credential clause, the basic-authentication fallback, the HTTP failure guidance, and the `site` and `mcp_server` keys. `[tickets] access` states the MCP requirement and the default-BMAD fallback as two complete instructions. |
| `references/jira-onprem-verbs.md` | Rewritten as the MCP-only record (304 to 88 lines). It keeps the six toolsets and the thirteen-tool table. For a missing tool, the remedy is to enable the toolset on the server, not REST. |
| `references/bind-targets.toml` | `[store.answers]` is only `"tickets.key" = "jira_project_key"`. |
| `scripts/bind.py` | New opt-in `--jira-store` flag; the store file is written only with it. `status` reports a missing store file as a normal state. `unbind` removes the store keys with or without the flag. |
| `workflow.md` | Two bind branches. The agent passes `--jira-store` only when it has Atlassian MCP tools. |

### Per AC

1. **AC1 PASS.** The REST rule of `test_jira_starter.py` covers the starter and `test_jira_verbs.py` covers the record. Each finding names the line. A mutant that re-inserts a REST call turns each test red, and so does a REST call hidden in an HTML comment.
2. **AC2 PASS.** The credential rule is reported separately from the REST rule. Its mutant (a `JIRA_PERSONAL_TOKEN` clause) fails on the credential rule alone.
3. **AC3 PASS.** Both keys are removed from the starter, and both rows are removed from `[store.answers]`. `test_jira_starter.py` checks that the two agree. Its mutant `m9` re-adds `site` and goes red.
4. **AC4 PASS.**
   - The `access` text holds the conditional, and the test asserts its shape, not a quoted sentence.
   - "Not selected" is concrete: without `--jira-store`, `bind` writes no `ticketing-store-config.toml`. The flag is opt-in, and the agent decides it from the tools it has. There is no probe and no config answer (P5-12.2).
5. **AC5 PASS, with a named exemption.**
   - `test_bind.py` case `no-jira-store` runs `bind.py` without the flag on a fixture project. It greps every file under `_bmad/custom/` for a Jira URL, a `rest/api/` path and a credential variable name.
   - One bound text, `jira_maps`, still names `{jira_site}`. It is exempt by name, and only in the skill files whose slot carries it; a hit anywhere else fails. Story 40.3 rewrites that text and must drop the exemption.
   - Three more exemptions (the publish texts, which named the Confluence engine's token) were removed by Story 40.2.
6. **AC6 PASS against `8c7dbad`.** `test_jira_starter.py` asserts that `[tickets.types]` and `[tickets.status]` equal the `8c7dbad` content, and a changed-map mutant goes red.
   - **Open for the PO:** BMAD v7.2.0 adds a `program` key to its upstream starters (see `epic-runs/epic-36/36-7-ga-regate.md`). Whether AC6's "untouched" survives the re-pin is not decided here.
7. **AC7 PASS.** The record greps clean under both rules. The six toolsets and the guidance for a missing tool survive, with HTML comments blanked first. No sentence offers REST or clearing `mcp_server` as a remedy.
8. **AC8 PASS.** `validate_customize.py --render` reports 0 findings over 73 member files, and CI is green.
9. **AC9 PASS; ownership.**
   - This story **rewrote** `test_jira_starter.py` and `test_jira_verbs.py` to assert the MCP-only shape. It did not delete them, and it owns them.
   - Story 40.2 deleted `tools/jira_dc_mock.py` once nothing imported it.
   - CI was green at this story's merge.

### Test results (local, BMAD pin `e734d3a`)

| Test | Result |
|---|---|
| test_bind `--mutants` | 15 passed; 14 of 14 mutants red |
| test_jira_starter `--mutants` | OK |
| test_jira_verbs `--mutants` | OK |
| test_migrate_binding `--mutants` | 10 passed; 11 of 11 mutants red |
| test_confluence_engine `--mutants` | 14 passed; 19 of 19 mutants red (since deleted by 40.2) |
| test_gate_checks | 9 passed, 1 skipped (case-folding file system) |
| validate_customize `--render` | 0 findings |
| test_validate_customize `--mutants` | 8 passed; 4 of 4 mutants red |
| check_assignment `--complete` | OK |
| lint_uv_guidance | OK |

### Not done here, and owned elsewhere

- `jira_site` is still in `bind.py`'s required answers. Story 40.4 owns the reduction of the required set to two (P5-12.6).
- The `jira_maps` bound text and the per-slot conditional belong to Story 40.3.

### Process note

The implementing subagent stopped mid-way and left a debugging line in `test_bind.py` (`exempt_texts = {}  # PROBE`) that turned the exemptions off. The case failed on exactly the four exempted texts. The line was removed before the commit, and no other change came from the stall.
