# Story 40.5 — Release gate: both paths proved, and a fence that stops the reduction coming back

Status: backlog
Blocked on: 40.4, 40.6, 40.7, **and an Atlassian MCP server available to the gate runner** for the first half of AC1.
Wave: 4 (Epic 40; closes the epic)

**FR:** FR289, FR290, FR300. **NFR:** NFR84 (the gates run against the pinned tree). **Decisions:** **P5-12** (Atlassian through MCP, 2026-12-06), which revises P5-11.4 and P5-11.9; **P5-13** (GA re-pin, 2026-12-10), which fixes the bind table at nine slots. P5-12.9 is this story: the two halves against one command list, the four return fences in both repositories, and a FAIL or a named waiver in place of a skip.

## Story

As the **ma-agents release owner**,
I want one gate that proves both paths work and that the removed surface cannot quietly return,
so that "Atlassian through MCP, with default BMAD as the fallback" is a demonstrated property of the product rather than a claim four stories make about themselves.

## Context

Epic 40 is a reduction. A reduction has a characteristic failure: it passes every story's tests and then comes back one convenience at a time — a `curl` in a troubleshooting note, a `JIRA_PERSONAL_TOKEN` in an example, a `.cjs` restored because something needed a page tree. The second half of this gate exists for that, and it is the half that keeps working after the epic closes.

The first half is a demonstration, and it has an **external dependency the project does not control**: an Atlassian MCP server available to the gate runner. The epic names it as a gate dependency. This story must not quietly reinterpret "with an MCP server" as "with a mock of one" — Epic 38's gate already recorded two live items that had no instance to run against, and the lesson taken from that was that an unrunnable claim is worse than an absent one.

**What Epic 38's gate left behind as precedent.** `references/confluence-verbs.md` records that the MCP forms were exercised by hand against `tools/confluence_dc_mock.py` with a real `mcp-atlassian` 0.24.4 client, that CI runs no MCP client, and that the live run was written out as a command set for the PO. That is the honest shape, and 40.2 deletes the mock. So this gate has to decide, deliberately, what stands in for an instance — and record what was **not** run, in the 37.6 gate-record form, rather than passing a vacuous check.

**The fallback half needs no instance at all**, which makes it the stronger half: it runs under `--network none` and proves that a project with no Atlassian MCP tools behaves as stock BMAD. If only one half can run, this is the one that must.

## Acceptance Criteria

1. **The MCP path, end to end.** With an Atlassian MCP server available to the gate runner, on a project bound by `ma-atlassian-bind`: a ticket round-trip through the store's `setup`, `write` and `query` verbs — create, transition, assign, link, read back — and a page publish to the planning destination through the MCP tools, with the page link reported. PASS: the commands, their output and the resulting item and page recorded in the gate record. **If no MCP server is available to the runner, this AC records a FAIL, not a skip**, and the epic does not close. An explicit PO waiver, with its reason, is the only other way past it — recorded in the gate record, never implied by silence.
2. **The fallback path, end to end, offline.** With no Atlassian MCP tools available, under `--network none`: the identical commands run the stock BMAD flow. The planning documents land in the local initiative store under `core.output_folder`; `bmad-agent-po` uses the ticket store BMAD configures by default; no step reports an error, and no step attempts a network call. PASS: the run, its output, and a confirmation that nothing was published and nothing failed.
3. **The two paths are the same commands.** (The point of the epic.) The command set of AC1 and AC2 is identical; only the presence of the MCP tools differs. PASS: the gate record shows one command list with two outcome columns.
4. **The reduction cannot come back: scripts.** A test fails on any reference, anywhere in either repository, to `confluence_publish.cjs`, `confluence_page_tree.cjs`, `confluence_collision_check.cjs`, `jira_dc_mock.py`, `confluence_dc_mock.py` or `test_confluence_engine.py`. PASS: green, with a mutant re-inserting each name.
5. **The reduction cannot come back: endpoints.** A test fails on any `rest/api/`, any `<site>/rest/`, any `curl` aimed at a site, and any HTTP method used as a call, in shipped skill content or installer code of either repository. Planning history and this gate's own test are the only exemptions, enumerated by path. PASS: green, with a mutant.
6. **The reduction cannot come back: credentials.** A test fails on `JIRA_PERSONAL_TOKEN`, `CONFLUENCE_PERSONAL_TOKEN`, `Authorization: Bearer`, or any basic-authentication clause, in shipped content of either repository. PASS: green, with a mutant.
7. **The reduction cannot come back: questions.** A test fails on a live reference to `jira_site`, `jira_mcp_server`, `confluence_site` or `confluence_mcp_server` outside the migration paths 40.4 enumerated. PASS: green, with a mutant.
8. **Every slot still carries the conditional.** 40.3's slot-resolution assertion is re-run at the gate commit, over the pinned tree: nine slots (P5-13), each with both branches named, none naming a `.cjs`. PASS: green.
9. **Bind is still reversible on the gate tree.** `bind` → `unbind` restores the tree byte for byte, including a target with no `workflow.md` and a target with a user-authored collision. PASS: the hashes.
10. **The migrations run twice on a real fixture.** `migration-1.toml` (3.x → 4.x) and `migration-2.toml` (Epic 38 → Epic 40) each run twice on their fixtures; the second run of each changes no byte. PASS: `git status` compared.
11. **Every Epic 39 and Epic 36 gate still passes.** The reduction touches bound skill content and the installer's required set; nothing it did may turn an existing gate red. PASS: CI green on both repositories at the gate commit.
12. **The gate record.** Written in the Story 37.6 form: every AC with its verdict, the commands run, the versions of everything involved (the MCP server and its version, the BMAD-METHOD pin, the module version), what was **not** run and why, and any waiver with its author and reason. PASS: the record exists and names a verdict for all of AC1-AC11.

## Tasks / Subtasks

- [ ] T1 Establish whether an Atlassian MCP server is available to the gate runner. Settle this **first**: it decides whether the epic can close, and it is not in this project's control
- [ ] T2 Build the command list once, for both halves (AC3)
- [ ] T3 The MCP run (AC1), or the recorded FAIL / PO waiver
- [ ] T4 The `--network none` fallback run (AC2)
- [ ] T5 The four return fences — scripts, endpoints, credentials, questions — each with mutants (AC4-AC7)
- [ ] T6 Re-run 40.3's slot assertion and the bind reversibility cases at the gate commit (AC8, AC9)
- [ ] T7 The twice-run migrations (AC10)
- [ ] T8 Confirm every Epic 36 and Epic 39 gate (AC11)
- [ ] T9 Write the gate record (AC12); tracker rows; this file; commit, push, self-review, PR
- [ ] T10 Epic 40 retrospective

## Dev Notes

- **D1 A skip is not a pass.** AC1's dependency is external. The project has been here before: Epic 38's gate recorded live items with no instance, and this epic exists partly because of it. Record a FAIL or a named waiver; do not let an unrunnable item be absent from the record.
- **D2 The fences must read code, not comments.** Twice now a fence in this project has matched its own explanatory comment and passed a file it should have failed: the `python-install-dir` check in 39.2 and the `--all` fence in 39.3, hours apart, the same defect both times. Blank comments before matching, and give every fence a mutant. A fence that has never been seen to fail is not a fence.
- **D3 Exemptions are enumerated, never globbed.** The migration files must name the removed answers in order to remove them, and this gate's own tests must name the banned tokens in order to ban them. List those paths explicitly. A directory-level exemption would hide the leak the fence exists to catch.
- **D4 The fallback half is the one that must run.** It needs no instance and no network. If scheduling forces a choice, AC2 and AC4-AC9 are the ones that protect the product; AC1 is the one that proves the feature.
- **D5 Both repositories.** The fences span `ma-agents` and `ma-bmad-extensions`. A fence that runs in only one of them will miss the half of the surface that lives in the other.

## Testing

Per AC above. The four return fences belong in the extensions repository's gate job and in the `ma-agents` chain, so neither repository can reintroduce the surface on its own.

## Out of scope

- Anything stories 40.1-40.4 own.
- Publishing a release. Epic 40 changes module content and the installer's required set; the release that carries it is a separate decision under FR281.
- Writing or hosting an Atlassian MCP server.

## Verification record

Not started.
