# Story 40.2 — Retire the Confluence engine: delete the three `node` scripts, the REST verb halves and the Data Center mocks, and decide what becomes of the two Confluence skills

Status: backlog
Blocked on: Epic 39 through 39.4 — **all merged** (#187, #189-#193, #194, #195), so the dependency is satisfied.
Also needs: the architecture revision — **written 2026-12-06 as Decision P5-12**, so this prerequisite is satisfied. P5-12.5 records the page layout that `confluence_page_tree.cjs` held, so deleting the script no longer loses it.
Wave: 0 (Epic 40; parallel with 40.1)

**FR:** FR290 (Confluence publish and read through an Atlassian MCP server's tools; with none, the skill follows the default BMAD behaviour and uses the local initiative store under `core.output_folder`; **ma-agents ships no Confluence client of its own**). **Decisions:** **P5-12** (Atlassian through MCP, 2026-12-06), which revises P5-11.9 (Confluence model). P5-12.1 and P5-12.5 are this story's; P5-12.5 carries the page layout and the idempotence consequence.

## Story

As the **ma-agents maintainer**,
I want the Confluence publish engine, its collision check, its page tree, the REST halves of the verb record and the Data Center mocks that exist only to test them gone from the product,
so that ma-agents ships no code that talks to Confluence, and the one remaining path — an agent driving an MCP server's tools — is the path that can actually be exercised.

## Context

What exists today in `mayafit/ma-bmad-extensions` at `8c7dbad`, delivered by Story 38.4:

| File | Lines | What it does |
|---|---|---|
| `skills/ma-atlassian-bind/scripts/confluence_publish.cjs` | 636 | plans, then creates and updates pages over REST; or, when `confluence_mcp_server` is answered, makes **no** call and prints the MCP calls for the agent to make |
| `skills/ma-atlassian-bind/scripts/confluence_page_tree.cjs` | 377 | builds the page tree from the initiative store and reports local collisions. **Makes no call to anything** |
| `skills/ma-atlassian-bind/scripts/confluence_collision_check.cjs` | 173 | reads page identities to find `foreign` collisions before a write |
| **total** | **1186** | the figure the epic brief quotes |

Plus the REST halves of `references/confluence-verbs.md` (103 lines, which also records the MCP form) and five test fixtures that exist only for the removed code: `tools/jira_dc_mock.py`, `tools/confluence_dc_mock.py`, `tools/test_confluence_engine.py`, `tools/test_jira_starter.py`, `tools/test_jira_verbs.py`.

**The hard part is not the deletion.** It is what the deletion takes with it. Three capabilities live in those scripts and in nothing else:

1. **The plan.** `confluence_page_tree.cjs` maps the initiative store to a page tree: one page per Markdown file, nested as the store's folders are; a folder page carries no body; a file named after its folder *is* that folder's page; `tickets/` folders are not pages; a page inside a planning run carries the run's name; hidden files, non-Markdown files and files that are neither a ticket nor inside a planning run are left out. That is a specification, currently expressed as 377 lines of JavaScript.
2. **The local collision refusal.** Two planned pages with the same title in the same space make a publish refuse *before its first call*. Today that is computed; afterwards an agent must apply the rule.
3. **Idempotence.** The REST form records `version.message = "ma-atlassian sha256:<hash of the body>"` and reports a document page whose hash and parent match as `unchanged`. `references/confluence-verbs.md` states plainly that the MCP form **cannot** do this: "the MCP form always updates a found document page (it has no recorded hash to compare)". So a second publish through MCP writes a new version of every page. **This is a behaviour regression the epic accepts by choosing MCP-only, and the story must state it rather than discover it in production.**

**The decision this story owns.** Epic 40 says: "`ma-atlassian-confluence-plan` and `ma-atlassian-confluence-record-root-page` become instruction-only skills driving the MCP tools, or are retired through `retired.toml` if the publish wiring covers their function wholly; **the story decides which, with the reason recorded**." The evidence for that decision:

- `ma-atlassian-confluence-plan` is, today, a thin wrapper: its `workflow.md` runs `confluence_page_tree.cjs` and explains the output, then offers `confluence_collision_check.cjs`. Delete both scripts and the skill has no body — it must either carry the plan rules as instruction text or go.
- `ma-atlassian-confluence-record-root-page` records a root page's id as the `planning_root_page` or `tickets_root_page` answer. Those two answers **survive** FR300's reduction. Its function is not covered by publish wiring, so retiring it would remove a capability the config model still needs.

Those point in opposite directions, which is why the epic left the decision to the story and not to the brief.

**A sequencing hazard, between this story and 40.3.** `references/bind-targets.toml` hard-codes the engine in `[vars]`:

```
publish_command = "node {project-root}/_bmad/ma-atlassian/scripts/confluence_publish.cjs publish --project-root {project-root}"
publish_engine  = "The publish engine … reaches Confluence itself over REST with the user's personal access token in … CONFLUENCE_PERSONAL_TOKEN …"
```

Those strings are what `bind` writes into sixteen slots of eleven upstream skills. Delete the scripts without touching them and every bound project carries an override naming a script that no longer exists. 40.3 owns rewriting the texts — but 40.3 is Wave 1 and this is Wave 0. AC7 makes the intermediate state explicit so the repository is never merged in a broken shape.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **The three scripts are gone (FR290).** (Re-run at 40.5: yes.) `confluence_publish.cjs`, `confluence_page_tree.cjs` and `confluence_collision_check.cjs` are deleted, and removed from `ma-atlassian-bind`'s `[skill] scripts` declaration so setup stops installing them to `_bmad/ma-atlassian/scripts/`. PASS: the files are absent; a test fails on any surviving reference to any of the three names anywhere in the repository.
2. **The mocks and their tests are gone.** (Re-run at 40.5: yes.) `tools/jira_dc_mock.py`, `tools/confluence_dc_mock.py`, `tools/test_confluence_engine.py`, `tools/test_jira_starter.py` and `tools/test_jira_verbs.py` are deleted or — for the two Jira test files, which Story 40.1 may have rewritten rather than removed — reconciled with 40.1 so that exactly one of the two stories owns each file and CI is green at both merges. PASS: CI, plus a named statement in the verification record of who owned which file.
3. **The REST half of the verb record is gone (FR290).** (Re-run at 40.5: yes.) `references/confluence-verbs.md` keeps the MCP form table, the `content_file` confinement note (`MCP_ATLASSIAN_FILES_DIR`), the `READ_ONLY_MODE` note and the verification record of what was actually exercised; it loses the REST call block, the `curl` examples, `CONFLUENCE_PERSONAL_TOKEN`, the `Authorization: Bearer` convention, the failure-shape paragraph and the storage-body conversion section (that conversion was the engine's; the MCP server converts Markdown itself). PASS: a grep fence naming each banned token and the line it found.
4. **No credential and no REST endpoint anywhere in the module (FR290).** (Re-run at 40.5: yes.) No file under `skills/bmod-ma-atlassian/` or `skills/ma-atlassian-*/` contains `rest/api/`, `CONFLUENCE_PERSONAL_TOKEN`, `JIRA_PERSONAL_TOKEN`, `Authorization: Bearer` or a `curl` invocation against a site. PASS: one fence over the whole module, with a mutant that re-inserts each token.
5. **The plan rules survive the code, or are explicitly dropped.** (Re-run at 40.5: yes.) The page-tree specification listed in Context — one page per Markdown file, folder pages bodyless, a file named after its folder is that folder's page, `tickets/` folders are not pages, a planning-run page carries the run's name, and the three "left out" rules — is either written as instruction text that an agent can follow, or recorded as deliberately dropped with the consequence stated. Silence is not an option: these rules are the only description of what a published tree looks like. PASS: the rules appear in the shipped instruction text, or the verification record names each one and says what replaces it.
6. **The idempotence regression is stated, not discovered.** (Re-run at 40.5: yes.) The shipped instruction text tells the user that a re-publish through MCP updates every document page it finds, because the MCP form has no recorded hash to compare — and `ma-atlassian-bind status` or the publish text says so where a user will read it before running a second publish. PASS: the sentence exists; the verification record quotes the source sentence in `references/confluence-verbs.md` it derives from.
7. **The repository is never merged in a broken shape (sequencing).** (Re-run at 40.5: no.) At the merge of this story, no file references a deleted script. Since `references/bind-targets.toml` `[vars]` does reference `confluence_publish.cjs`, this story either (a) lands together with 40.3, or (b) rewrites `publish_command` and `publish_engine` to their MCP-only form as part of this story, leaving 40.3 the per-slot conditional. **The story records which route it took.** PASS: AC1's reference fence is green at this story's merge commit, not only after 40.3.
8. **The two Confluence skills are decided, with the reason recorded.** (Re-run at 40.5: yes.) For each of `ma-atlassian-confluence-plan` and `ma-atlassian-confluence-record-root-page`: either it becomes an instruction-only skill driving the MCP tools, or it is retired through `skills/bmod-ma-atlassian/retired.toml`. A retired name is never reused (the file says so). A retired skill's `bmod.toml` member entry is removed from `bmod-ma-atlassian/bmod.toml`'s `skills` list in the same change. PASS: the decision and its reason are in the verification record; `bmod.toml` and `retired.toml` agree; `bmad setup` on a project with the skill installed offers to delete it.
9. **The 36.4 contract validator passes, and the module still installs.** (Re-run at 40.5: yes.) `tools/validate_customize.py` passes on every changed file; `tools/install_test.py` (or the gate's equivalent) installs the module from the tree and finds no missing script. PASS: CI.

## Tasks / Subtasks

- [ ] T1 Read Decision **P5-12** (P5-12.1, P5-12.5), the current decision for this work, and compare its recorded page layout against the script before deleting it
- [ ] T2 Agree with 40.1's implementer who owns `test_jira_starter.py` and `test_jira_verbs.py` (AC2), and decide the AC7 route — land with 40.3, or rewrite `[vars]` here
- [ ] T3 Extract the page-tree specification from `confluence_page_tree.cjs` **before** deleting it; this is the only written copy of those rules outside the code (AC5)
- [ ] T4 Delete the three scripts and their `[skill] scripts` declarations (AC1)
- [ ] T5 Delete the mocks and their tests (AC2)
- [ ] T6 Reduce `references/confluence-verbs.md` to the MCP record (AC3)
- [ ] T7 The module-wide credential and endpoint fence, with mutants (AC4)
- [ ] T8 The idempotence statement where a user will read it (AC6)
- [ ] T9 Decide the two Confluence skills; apply `retired.toml` or rewrite them as instruction-only (AC8)
- [ ] T10 Tracker row; this file; commit, push `feat/40-2-retire-confluence-engine`, self-review, PR

## Dev Notes

- **D1 Read the planner before you delete it.** T3 is first for a reason. `confluence_page_tree.cjs` is the only place the publish layout is written down; `workflow.md` describes the *output* of running it, not the rules. Delete it first and the rules have to be reconstructed from a diff.
- **D2 The planner talks to nothing — and that is an argument the epic already heard.** `confluence_page_tree.cjs` makes no network call; it is a local store-to-tree mapper, not a Confluence client, so "ma-agents carries no code that talks to Confluence" would still be true if it stayed. The epic nonetheless names all three scripts for deletion under Scope. **Implement the epic.** If the plan rules turn out not to survive as instruction text, that is a correct-course conversation with the PO, not a quiet decision to keep a script the epic deleted.
- **D3 The storage-body converter goes with the engine.** The Markdown-to-Confluence-XHTML conversion inside `confluence_publish.cjs` — front matter to a `yaml` code macro, fences to code macros with CDATA, headings, nested lists, pipe tables, block quotes, inline marks, everything else escaped — exists because the REST form had to send storage format. The MCP server converts Markdown itself (`content_format: markdown`). Removing that section from the verb record is not a documentation trim; it records that the output format is now the server's, and pages published through MCP are not byte-identical to pages published over REST. The verb record already says so — keep that sentence.
- **D4 `foreign` collisions change hands.** The REST form refuses to write when a planned page exists in the space outside the destination's root page. The MCP form does the same check with `confluence_search` and the `ancestor` CQL — that is in the verb record's MCP table and it survives. What goes is the *enforcement*: an agent must make the search and stop, where a script used to. Say so in the instruction text.
- **D5 Deleting is cheap; the tests make it safe.** Five files are being removed from `tools/`. Before removing a test, know which AC now covers what it covered. A test deleted with nothing in its place is a silent reduction in coverage, which is precisely what AC4's module-wide fence and its mutants exist to prevent.

## Testing

In `ma-bmad-extensions`:

- A reference fence: no file in the repository names `confluence_publish.cjs`, `confluence_page_tree.cjs` or `confluence_collision_check.cjs` (AC1, AC7). Mutant: re-insert one reference in `bind-targets.toml`.
- A module-wide credential and endpoint fence over `skills/bmod-ma-atlassian/` and `skills/ma-atlassian-*/` (AC3, AC4). Mutants: re-insert `rest/api/`, `CONFLUENCE_PERSONAL_TOKEN`, `Authorization: Bearer`.
- `tools/test_bind.py` — still green, with `[vars]` in whichever form AC7 chose.
- `tools/install_test.py` — the module installs with no missing script (AC9).
- `tools/validate_customize.py` — green on every changed file (AC9).

The fences must read the shipped files, not a model of them, and must blank comments before matching: Story 39.3 and Story 39.2 both shipped a fence that matched its own explanatory comment and passed a file it should have failed. Do not repeat it.

## Out of scope

- The Jira store starter and the Jira verb record (40.1).
- The per-slot MCP-or-default conditional in every override `bind` writes (40.3), except as AC7 requires to keep the tree consistent.
- The config questions and `migration-2.toml` (40.4).
- Any replacement publish engine. There is none: publishing is the agent driving the MCP server's tools.

## Verification record

Not started. Must record: the AC7 route taken; who owned each shared test file; the AC8 decision for each of the two skills with its reason; and, for AC5, each plan rule with where it now lives.
