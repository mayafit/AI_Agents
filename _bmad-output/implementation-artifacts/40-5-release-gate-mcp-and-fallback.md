# Story 40.5 — Release gate: both paths proved, and a fence that stops the reduction coming back

Status: done
Blocked on: nothing. The gate ran on 2026-12-12; its measured verdict is **FAIL on AC1** (no Atlassian MCP server available to the runner), and the PO **waived AC1 that day**, with the reason quoted in the gate record's `## Waiver`. The story is done on that waiver, not on a passing AC1 — the MCP path is still undemonstrated. **Epic 40 closes here.**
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

**RUN 2026-12-12. Verdict: FAIL — AC1.** The gate ran, both PRs merged green, and the gate record is written. **Epic 40 does not close on this record**, and no waiver exists: AC1 and Decision P5-12.9 allow only a FAIL or a PO-named waiver, never a skip, and none was given.

- `ma-bmad-extensions` PR #20, merged as `bf880ce` (head `b315946`; 4 files, +401 / −3). CI green: `gates`, `offline`.
- `AI_Agents` PR #207, merged as `bac600c` (head `69a37ed`; 3 files, +463 / −1). All six CI checks green.
- Gate record: `epic-runs/epic-40/40-5-release-gate.md`.

**Per AC, as recorded and as re-checked after the merges:**

| AC | Verdict | Evidence |
|---|---|---|
| 1 MCP path end to end | **FAIL** | four negative probes; no server, no client, no instance, no stand-in (below) |
| 2 Fallback end to end, offline | PASS | `gate_40_5_fallback.py` under `docker run --network none`, interfaces `['lo']` |
| 3 One command list, two columns | PASS, one named difference | step 4's `--jira-store` (below) |
| 4–7 The four return fences | PASS, in both repositories | extensions `test_atlassian_reduction.py --mutants` (7 checks, 32 mutants red); `ma-agents` `test/atlassian-return-fences.test.js` (8/8) and `test/atlassian-removed-answers.test.js` |
| 8 Nine slots carry the conditional | PASS | `test_pin.py` `slot-set`; the fallback run's step 5 |
| 9 Bind reversible | PASS | `unbind` byte-identical on the gate tree |
| 10 Migrations twice | PASS | `test_migrate_binding.py` 10/10 + 11/11; `test_migrate_answers.py` 6/6 + 9/9 |
| 11 Epic 36/39 gates still green | PASS | CI of both repositories at the gate commits |
| 12 The gate record | written | the 37.6 form, with the not-run section |

**AC1 — what was tried.** An Atlassian MCP server exposed to the agent: none; the session's Atlassian connector is *configured and unauthenticated*, exposes no `jira_*` tool, and the agent may not start an OAuth flow or supply a credential. An `mcp-atlassian` client on the runner: none (`uv tool list` empty, `pip show` not found). A reachable instance: none, and by design — Epic 38's gate already recorded that, and Decision P5-12 cites it as one of the two reasons the REST path left the product. A stand-in: refused — 40.2 deleted both Data Center mocks, and reinterpreting "with an MCP server" as "with a mock of one" is the Epic 38 defect this epic exists to correct. The record writes out the exact command list a runner with a server must execute, including the second publish P5-12.5 says is not idempotent, so the next attempt is a run rather than a re-derivation.

**AC3's one difference, named rather than hidden.** Step 4's `--jira-store`. Under 40.1 that flag is the operator's *declaration* that they have Jira through an MCP server, not a probe of the environment — P5-12.2 forbids probes. Every agent-run command is identical; the difference is one operator flag, and it is printed in the step's own output. Flagged for the PO rather than argued away.

**Independently re-checked here, after both merges:** `node --test test/atlassian-return-fences.test.js` on `main` → 8/8 pass, including the two scope guards (every fence is in the npm `test` chain; the scanned roots still exist, so a rename cannot silently empty a fence). The exemption lists of both repositories were read: every exemption is **one path with a stated reason** — `ma-agents` exempts only the fence file itself, `ma-bmad-extensions` exempts four tool files for the endpoint/credential fences and five for the answers fence. No directory-level exemption anywhere, which is D3 satisfied rather than claimed.

**Self-review findings the implementer found and fixed before the PRs.** All four are the fence failing on itself, which is the right direction:

1. The fallback runner read `tree / "skills"` and tripped 40.6's flat-path fence; fixed via `bmad_tree`. Extensions CI caught it.
2. The new README paragraph tripped three of its own fences — it named the deleted mocks, a REST root and an auth clause. Fixed by **rewording the prose, not by exempting the README**: a fence its own documentation cannot survive is a fence that gets deleted.
3. The `ma-agents` fence walked directories, so on CI `.agents/` also held installed upstream BMAD modules (`bmad-tea`'s knowledge alone carries dozens of `GET /api/…` lines). It passed locally and failed on CI. The corpus is now `git ls-files`, with **no fallback** — a fence that cannot determine its own corpus fails rather than passes.
4. Pattern looseness: "curl anywhere on the line" matched prose and localhost probes, and a bare HTTP verb matched a logging example. Both now require a command shape *and* a target, with the legitimate lines asserted green.

**Scope stated rather than exempted.** `lib/bmad-cache/` (vendored upstream) is read by the script-name and answers fences but not the endpoint/credential ones; `_bmad-output/` is outside the `ma-agents` scan, because the planning history must name the deleted files in order to say it removed them. Both are real narrowings and are written down, not hidden in an exemption list.

**Not run, and why.** AC1's second-publish check (no server). `gate_40_5_fallback.py` as a CI step — it needs `--network none` plus one wheel; the extensions `offline` job has both, and wiring it there is left as a PO decision rather than done unasked. A Windows `--network none` run.

**Decided by the PO, 2026-12-12.** AC1 is **waived**, with the reason quoted verbatim in the gate record's `## Waiver`: no Atlassian MCP server is available to this project and none can be provisioned for the gate; the fallback half is demonstrated in full, and the MCP path is accepted on the strength of the per-skill tests until an instance exists. **Epic 40 closes on that waiver.** The measured FAIL is unchanged and stays in the record — the closure is not evidence that the MCP path works, and the command list for a runner with a server stays written out for whoever first has one.

**Still open:** whether to wire `gate_40_5_fallback.py` into the extensions `offline` CI job. Not touched, by instruction: the sprint-status rows of done stories, and every story marked done.
