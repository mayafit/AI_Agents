# Story 40.5 — Epic 40 gate record: Atlassian through MCP, with default BMAD as the fallback

Run date: 2026-12-12. Story: `_bmad-output/implementation-artifacts/40-5-release-gate-mcp-and-fallback.md`
(twelve ACs). Spec: FR289, FR290, FR300; NFR84. Decisions: **P5-12** (Atlassian through MCP, 2026-12-06),
whose **P5-12.9** is this gate; **P5-13** (GA re-pin to BMAD v7.2.0, 2026-12-10), which fixes the bind table at
nine slots. Form: Story 37.6's gate record (`epic-runs/epic-37/37-6-release-gate.md`).

## Verdict

**FAIL — AC1, waived by the PO after the run. See `## Waiver` below.** No Atlassian MCP server is available
to this gate runner, so the MCP half of the gate did not run. AC1 and Decision P5-12.9 are explicit that this
records a FAIL or a **named PO waiver with its reason**, never a skip. At the time of the run **no waiver
existed**, and the record was written and merged in that state (PR #207, commit `bac600c`); the waiver below
was named afterwards, on the same day, and does not change what was measured.

**The measured verdict stands: AC1 is a FAIL. The waiver is a decision to proceed in spite of it, not a
re-reading of the evidence.** The MCP path remains undemonstrated, and no later reader should take the
closure of Epic 40 as evidence that it works.

Everything else held. **AC2 and AC4 through AC10 are PASS**, measured on the gate commits below; AC3 is PASS
with one difference named in the command list, and AC11 is PASS on the CI of both repositories. The offline
half — the half Decision P5-12.9 calls "the half that must run", because it needs no instance and no network —
ran end to end under `docker run --network none` with `['lo']` as the only interface, and the four return
fences are now complete and in **both** repositories' CI.

The honest summary: *the product's fallback is demonstrated and the reduction is fenced; the feature itself is
not demonstrated.* That is one AC short of a pass, and the gate says so rather than rounding up.

## Commits qualified

| Item | Value | Authority |
|---|---|---|
| `ma-bmad-extensions` | `feat/40-5-release-gate` at `b315946`, on `main` `7a3461f` (40.4) | PR mayafit/ma-bmad-extensions#20 |
| `ma-agents` (`AI_Agents`) | `feat/40-5-release-gate` at `8c65f68` (the last commit that changes code; this record and the CI table follow it), on `main` `e59c0ae` | PR mayafit/AI_Agents#207 |
| Module version | `4.0.0-beta.1` in all `skills/bmod-*/bmod.toml`; `ma-agents` `package.json` `4.0.0-beta.1` | `validate_manifests.py` |
| `bmadRef.core` / `BMAD_CORE` | `c978bf8542c3f13f734dc70356266d40514c3a94` = BMAD-METHOD **v7.2.0** (P5-13.1) | `package.json`; `ci.yml`; `tools/test_pin.py` `pin` check |
| `bmadRef.skillsCli` | `1.10.1` (`ma-agents`); `SKILLS_CLI: 1.7.6` (extensions `ci.yml`) | `package.json`; `ci.yml` |
| `bmadRef.extensions` | `v4.0.0-beta.1` | `package.json` |
| Bind table | nine slots on six skills (P5-13.2) | `tools/test_pin.py` `slot-set`; the fallback run's step 5 |
| **Atlassian MCP server** | **none available — see AC1** | below |
| Offline runner | `python:3.11-slim` + uv 0.13.8 + PyYAML 6.0.4 (one wheel, for `tickets.py`), `docker run --network none`, Docker 29.9.2 | the AC2 run |
| Host | Windows 11, Node v24.15.0, uv 0.13.8, git 2.x | `--version` |

## The external dependency: what was tried, and what is missing (AC1, T1)

T1 says to settle this first, because it decides whether the epic can close and it is not in this project's
control. It was settled first, and the answer is no.

What was looked for, and what was found:

| Probe | Result |
|---|---|
| An Atlassian MCP server exposed to the agent driving this gate | **none.** The session's Atlassian connector (`plugin:productivity:atlassian`) is listed as requiring authentication and exposes no tools; the agent cannot start an OAuth flow, and nothing in this project may supply a credential for one. `~/.claude/mcp-needs-auth-cache.json` carries `"claude.ai Atlassian Rovo"` — a server is *configured* and *unauthenticated*, which is the same as absent for a gate: it has no `jira_*` tool to call |
| An `mcp-atlassian` client on the runner | **none.** `uv tool list` → `No tools installed`; `pip show mcp-atlassian` → `Package(s) not found` |
| A Jira or Confluence instance reachable from the runner | **none**, and by design none can be: Epic 38's gate already recorded that no Data Center instance is reachable from this project, and Decision P5-12 cites that as one of the two reasons the REST path left the product |
| A stand-in | **refused.** 40.2 deleted `tools/jira_dc_mock.py` and `tools/confluence_dc_mock.py`, and the story is explicit that "with an MCP server" must not be reinterpreted as "with a mock of one". Running the MCP half against a mock would be the Epic 38 defect this epic exists to correct |

**This is therefore a FAIL, not a skip.** The record states it in the verdict, in the AC table and in the
command list's MCP column, so no later reader can mistake an absent row for a passing one. *(At the time of
the run it was also not a waiver. The PO waived it later the same day — see `## Waiver`. The measurement above
is unchanged by that: nothing was run, and the FAIL stands.)*

### What a runner with an MCP server must execute

So the next runner does not have to re-derive it. Prerequisites: an Atlassian MCP server whose `jira_*` and
Confluence tools are available to the agent; a Jira project; a Confluence space the user may write to. Set the
five answers of P5-12.6 (`jira_project_key`, `planning_space`, and optionally `planning_root_page`,
`tickets_space`, `tickets_root_page`), then run the command list below **with** `--jira-store` at step 5, and
then, as the agent, the two halves AC1 names:

1. **The ticket round-trip, through the store's three verbs** (`config/jira-onprem-ticketing.toml`, `[verbs]`):
   - `setup` — `jira_get_user_profile {"user_identifier": "me"}`; `jira_get_project_issue_types
     {"project_key": "<project>"}` compared with `[tickets.types]`; `jira_get_issue {"issue_key": "<item>",
     "fields": "issuetype,status", "include": "transitions"}` compared with `[tickets.status]`;
     `jira_get_link_types {}` for a Blocks type.
   - `write`, **create** — `jira_create_issue` with `project_key`, `summary` and `description` taken verbatim
     from `tickets.py body <ref>` (P5-13.5), `issue_type` from `[tickets.types]`, and `additional_fields` with
     the `<type>`, `hitl` and `risk-<risk>` labels.
   - `write`, **transition** — `jira_get_transitions {"issue_key": "<item>"}`, then `jira_transition_issue`
     with the transition whose target is `[tickets.status].<state>`.
   - `write`, **assign** — `jira_assign_issue {"issue_key": "<item>", "assignee": "<username>"}`.
   - `write`, **link** — `jira_create_issue_link {"link_type": "Blocks", "outward_issue_key": "<blocker>",
     "inward_issue_key": "<item>"}`.
   - `query`, **read back** — `jira_get_issue` with the field list of the `query` verb, and one `jira_search`
     by JQL. Record each call, its arguments and its result, and the item's key and URL.
2. **The page publish**, driven by the `publish_engine` text that `bind` writes into the nine slots: publish
   the initiative store under the planning destination through the MCP server's own page tools, one page per
   Markdown file, folder pages without bodies, `tickets/` folders not pages, parents before children. Record
   the page link, and record a **second** publish of an unchanged store: P5-12.5 says it rewrites the pages and
   bumps their versions, and the gate should show that it does rather than leave it as a claim.

Record in this file: the MCP server's name and version, the Jira project and Confluence space, every command,
its output, the resulting item and the page link. Then AC1's column below stops saying *not run*.

## AC3 — one command list, two outcome columns

The list is one list. The fallback column ran in full; the MCP column did not run, for the reason above.
Every command is as the gate runner issues it, on a scratch project holding the 26 pinned core skills and the
four `ma-atlassian` members, with the five answers of P5-12.6 set through `setup.py --module-answers`.
`tools/gate_40_5_fallback.py` is the fallback column, start to finish.

| # | Command | Fallback (no MCP tools, `--network none`) — **RAN** | With an Atlassian MCP server — **NOT RUN** |
|---|---|---|---|
| 1 | `cat /proc/net/dev` (the runner's interfaces) | `['lo']` — there was nowhere to call | not run — no MCP server available |
| 2 | `setup.py --module-answers answers.toml` | 26 upstream skills + 4 `ma-atlassian` members installed; the five answers set | not run |
| 3 | `read_store.py --project-root P -k tickets.store` | `'repo'`, exit 0 — BMAD's default store | not run; expected `'repo'` too (nothing is bound yet) |
| 4 | `bind.py status --project-root P` | exit 0; both destinations reported; nine slots `unbound` | not run |
| 5 | `bind.py bind --project-root P` **`[--jira-store]`** | no flag. `ticketing-store-config.toml: not written (no --jira-store); bmad-agent-po uses the ticket store BMAD configures by default`; **9 slots written**; `status` then reports `status: bound` with nine bound | with the flag: the shipped starter is written whole into `_bmad/custom/ticketing-store-config.toml`, `tickets.store = "jira-onprem"`, `tickets.key` from `jira_project_key`, no `site` and no `mcp_server` key (P5-12.4) |
| 6 | `read_store.py --project-root P -k tickets.store` | `'repo'`, exit 0 — still BMAD's default after the bind (P5-12.3) | `'jira-onprem'` |
| 7 | the nine resolved slot texts (`resolve_customization.py` through `conditional_problems()`) | no problems: every text names **both** branches and none names a `.cjs` (Story 40.3) | identical — the text is the same text; only which branch the agent takes differs (P5-12.2) |
| 8 | `resolve_config.py --project-root P` → `core.output_folder` | `'{project-root}/_bmad-output'`; 17 planning documents of the fixture initiative land there; nothing was published | identical; the documents also publish to the planning destination through the MCP tools |
| 9 | the ticket round-trip — create, transition, assign, read back | `tickets.py add` → `{"folder": "epic-checkout", "id": 3, "ref": "3.3"}`; `tickets.py mark 3.3 in-progress --assignee gate-40-5` → exit 0; `tickets.py pull 3` → exit 0; `tickets.py find 3.3` and `tickets.py body 3.3` → exit 0, both returning the title. No tracker, no network | the same round-trip through the store's `setup` / `write` / `query` verbs against the MCP server's `jira_*` tools, as spelled out above |
| 10 | the page publish | nothing to publish: the fallback has no Confluence, no mirror, no queue and no retry (P5-12.3). The documents simply stay in the initiative store | the publish through the MCP server's page tools, with the page link reported |
| 11 | `bind.py unbind --project-root P` | exit 0; `_bmad/` byte-identical to the pre-bind tree | identical, the store file removed with it |

**The one difference, named rather than hidden.** Step 5 takes `--jira-store` in the MCP column and not in the
fallback column. A strict reading of AC3 ("the command set is identical; only the presence of the MCP tools
differs") is not met by that flag, and this record does not claim otherwise. What the flag is: Story 40.1 made
it the **operator's declaration** that this project has Jira through an MCP server — it is not a probe, a
capability file or a config answer, which P5-12.2 forbids, and nothing in bind asks whether a server exists.
Every command an **agent** runs afterwards is byte-identical between the columns; the difference is one
setup-time flag a human passes. Recorded here as a known deviation for the PO rather than argued away.

## AC by AC

| AC | Result | Evidence |
|---|---|---|
| 1 The MCP path, end to end | **FAIL** | No Atlassian MCP server is available to the gate runner; no client installed; no instance reachable; a mock refused by the story. Four probes, all negative, in "The external dependency" above. **Not a skip.** Waived by the PO after the run (`## Waiver`); the FAIL is the measurement and stands. The commands a runner with a server must execute are written out above so the next run is a run, not a re-derivation |
| 2 The fallback path, end to end, offline | **PASS** | `docker run --rm --network none -v <ext>:/ext:ro -v <tree>:/tree:ro -v <wheels>:/wheels:ro -e UV_FIND_LINKS=/wheels -e UV_OFFLINE=1 … uv run --no-cache tools/gate_40_5_fallback.py --tree /tree`, exit 0, eleven steps. `network interfaces: ['lo']`; no store file written and `read_store.py` still `'repo'`; the nine conditional texts clean; `core.output_folder` holding 17 planning documents; the `tickets.py` round-trip green; `unbind` byte-identical. `OK: the fallback half ran end to end with no Atlassian MCP tools and no network`. The same run is green on the Windows host |
| 3 The two paths are the same commands | **PASS, with one named difference** | The command list above: one list, two columns. The difference is step 5's `--jira-store`, the operator's declaration under 40.1, not a capability probe. Every agent-run command is identical |
| 4 The reduction cannot come back: scripts | **PASS** | Extensions `tools/test_atlassian_reduction.py` `references`: all six names (`confluence_publish.cjs`, `confluence_page_tree.cjs`, `confluence_collision_check.cjs`, `jira_dc_mock.py`, `confluence_dc_mock.py`, `test_confluence_engine.py`) over the **whole** repository, comments included; mutants `reference in bind-targets`, `reference in a tool`, `reference in README`, `jira mock back in a tool`, `confluence mock back in a skill`, `engine test back in CI` all red. All seven extensions checks green and **32 of 32 mutants red** at the gate commit. `ma-agents` `test/atlassian-return-fences.test.js` AC4 + its mutant: each of the six found in code and in a comment, and `confluence_publish_v2.mjs` not mistaken for one. One scope difference between the repositories, deliberate: the extensions scan is the whole repository; in `ma-agents` it is the shipped and installer roots, because `_bmad-output/` is the planning history and the decisions that removed those six files must name them to say so (P5-12.1 names five in one sentence) |
| 5 The reduction cannot come back: endpoints | **PASS** | Extensions `endpoints` check over `skills/`, `tools/` and `README.md`: `rest/api/`, `<site>/rest/`, a curl aimed at a site, an HTTP method used as a call. Mutants red: `endpoint in another module's skill`, `endpoint only in a comment of a tool`, `site-aimed curl in a skill`, `curl at a variable site`, `http method used as a call`, `curl -X POST`. `ma-agents` AC5 test + mutant: seven forms caught (including two in comments), five legitimate lines not caught. Exemptions are four named paths in extensions and one in `ma-agents`, each with its reason; none is a directory (D3) |
| 6 The reduction cannot come back: credentials | **PASS** | Extensions `credentials` check, same scope: `JIRA_PERSONAL_TOKEN`, `CONFLUENCE_PERSONAL_TOKEN`, `Authorization: Bearer`, `Authorization: Basic`, a basic-auth clause, `curl -u`. Mutants red: `jira token in another module`, `basic auth clause`, `basic authorization header`, `curl -u`. `ma-agents` AC6 test + mutant: seven forms caught, two legitimate sentences not. The older `client` check (the `ma-atlassian` module, no exemptions at all) still runs beside them |
| 7 The reduction cannot come back: questions | **PASS** | Extensions `answers` check (`skills/`, `tools/`; five named exemptions; five mutants red, one of them a comment in `migration-1.toml`), unchanged from 40.4. `ma-agents` `test/atlassian-removed-answers.test.js` (`lib/`, `bin/`, `test/`; two named exemptions), unchanged. Both read `tools/retired_answers.py` rather than spelling the keys |
| 8 Every slot still carries the conditional | **PASS** | `tools/test_pin.py --mutants`: `6 of 6 checks passed; 25 of 25 mutants red` — `slot-set` (exactly the nine slots of P5-13.2, `on_complete` unbound) and `texts` (`[vars]` and `[text]` byte-identical to the Story 40.3 conditionals). `tools/test_bind.py --case conditional` reads the texts as `bind` resolves them: both branches named, the fallback the local store, no `.cjs`. Re-run at the gate commit, over the pinned tree |
| 9 Bind is still reversible on the gate tree | **PASS** | `tools/test_bind.py --tree …` → `19 passed, 0 failed`, the cases `unbind`, `collision`, `bytes`, `orphaned` among them; `tools/test_epic_38_gate.py` hashes the **whole** project tree before and after. A target with no `workflow.md` is covered by the nine-slot table (`bmad-facilitate` has none, P5-13.4) and a user-authored collision by the `collision` case. The fallback run repeats it independently: step 11, `_bmad/` byte-identical |
| 10 The migrations run twice on a real fixture | **PASS** | `tools/test_migrate_binding.py --tree … --mutants` → `10 passed, 0 failed; 11 of 11 mutants red` (`migration-1.toml`, 3.x → 4.x, on 3.x binding fixtures, second run changes nothing). `tools/test_migrate_answers.py --tree … --mutants` → `6 passed, 0 failed; 9 of 9 mutants red` (`migration-2.toml`, Epic 38 → Epic 40, backups byte-compared, second run reports "nothing changed") |
| 11 Every Epic 39 and Epic 36 gate still passes | **PASS** | CI green on both repositories at the gate commits — see "CI runs" |
| 12 The gate record | this file | A verdict for every one of AC1–AC11, the command list with two columns, the versions table, what was not run and why, and the waiver section below, which says there is none |

## CI runs

AC11: green on both repositories at the gate commits. The three earlier red runs are kept here, because each of
them caught a defect in this story's own diff and that is the evidence that the gates work.

| Repository | Commit | Workflow / job | Result |
|---|---|---|---|
| `ma-bmad-extensions` | `b315946` (gate commit) | `ci` — `gates` + `offline`, push 48999945766 and PR #20 48999947776 | **success** |
| `ma-bmad-extensions` | `3f1e62d` | `ci` 48999356442 / 48999358421 | failure — the README paragraph tripped three of its own fences |
| `ma-bmad-extensions` | `5323278` | `ci` 48999061482 / 48999140264 | failure — `test_pin.py` `flat-paths` on the new runner's `tree / "skills"` |
| `ma-agents` | `8c65f68` (gate commit) | `Test Chain (Linux, uv)`, `Offline Install Gate`, `Bundle Drift Guard`, PR #207 | **success** |
| `ma-agents` | `efbd445` | `Test Chain (Linux, uv)` 48999167988 | failure — the fence walked directories and read CI-installed upstream modules under `.agents/` |

Both `main` lines were unchanged by this story at the time of writing, and neither PR was merged. *(Both have
since merged — `ma-bmad-extensions` #20 as `bf880ce` and `ma-agents` #207 as `bac600c`, both CI green. The
sentence that followed here said neither may merge while AC1 stands at FAIL; that was the gate runner's
reading of its own authority, and the decision was not its to make. The PO waived AC1 on the same day — see
`## Waiver` — and Epic 40 closes on that waiver, not on a passing AC1.)*

## Waiver

**Granted, for AC1 only.** AC1 allows an explicit PO waiver, with its reason, as the only way past a FAIL. At
the time of the run none had been given, and this section said so; the waiver below was named after the run,
on the same day, and after this record had merged (PR #207, commit `bac600c`). A gate runner still cannot name
one on the PO's behalf — this one was named by the PO and is quoted, not paraphrased.

| | |
|---|---|
| **AC waived** | AC1 — the MCP path, end to end |
| **Author** | Alon Mayaffit, PO |
| **Date** | 2026-12-12, after the gate run |
| **Scope** | AC1 of this gate only. No other AC, no other gate, no other epic. |

**Reason, in the PO's words:** *"No Atlassian MCP server is available to this project and none can be
provisioned for the gate. The fallback half is demonstrated in full; the MCP path is accepted on the strength
of the per-skill tests until an instance exists."*

What the waiver does, and what it does not do:

- It **closes Epic 40** on this record. Every other AC passed and is measured above.
- It does **not** convert AC1 to a PASS. The AC table above still reads FAIL, deliberately, and the measured
  verdict in `## Verdict` is unchanged. **The MCP path remains undemonstrated**, and the closure of Epic 40 is
  not evidence that it works.
- It does **not** retire *"What a runner with an MCP server must execute"*. That section stays as the
  specification of the run that was never made, so the first runner with an instance executes a run rather
  than re-deriving one.
- The per-skill tests the reason rests on are those under AC4–AC10: `test_jira_verbs.py` (the verb record held
  to the MCP form alone), `test_bind.py` (the nine slots, both branches in every text) and
  `test_jira_starter.py` (the store starter's `setup` verb). They establish what the module *says* and
  *writes* for the MCP path. They do not establish that an MCP server answers it.

## What was not run, and why

- **AC1, both halves** (the ticket round-trip and the page publish through an Atlassian MCP server). No server
  is available to this runner. Recorded as a FAIL above, with the commands the next runner needs.
- **The second publish of an unchanged store** (P5-12.5's non-idempotence). It is part of AC1's half; it needs
  the same server.
- **`tools/gate_40_5_fallback.py` in CI.** The AC2 run is reproducible by hand but is not a CI step: it needs
  `--network none` and one wheel for `tickets.py`, which the extensions `gates` job has neither of. The
  extensions `offline` job has both. Wiring it there is a one-step change and a decision for the PO rather than
  something this story took on its own; until then AC2 is re-run by hand at each gate. *Named here so it cannot
  become an unrunnable claim later.*
- **A Windows `--network none` run.** As in 36.2, 36.6 and 37.6, the no-network proof is Linux's
  `--network none`; the same script is green on the Windows host with a network present.
- **Agent-performed runs.** The fallback half exercises the scripts and the resolved texts; it does not put an
  agent in front of the bound instructions. That has been an open, non-gate item since 37.3 and still is.

## Self-review findings, and their fixes

Run as the story asks, against this story's own diff (the `bmad-code-review` skill's three passes).

| Pass | Finding | Fix |
|---|---|---|
| Blind hunter | `tools/gate_40_5_fallback.py` read `tree / "skills"` to check its `--tree` argument — the **flat pre-GA upstream layout** Story 40.6 banned. `tools/test_pin.py`'s `flat-paths` check went red, and with it eight of its mutants ("red before the mutation"). The first extensions CI run failed on exactly this | `3f1e62d`: the prerequisite check resolves `setup.py` through `bmad_tree.bmad_script`, and `tickets.py` through `bmad_tree.method_script`. **A fence caught the gate's own author, which is the argument for the fence** |
| Edge-case hunter | The first draft of the "curl aimed at a site" pattern was `curl` followed by anything on the line. It matched this repository's own README, which describes the fence in prose ("…a bearer header or a curl call…"), and it would have matched the Docker skills' `curl -I http://localhost`. A fence that fails on prose and on a localhost probe gets deleted, not fixed | The pattern is written against the **shape of a command**: `curl`, then flags, then a target that is an http(s) URL on a non-local host or a variable/placeholder. Five legitimate lines are asserted green in the `ma-agents` mutant test so the looseness cannot come back |
| Edge-case hunter | "Any HTTP method used as a call" as a bare verb match hit `method: 'POST',` in `skills/logging-best-practices/examples/javascript.md` — an unrelated logging example that would have needed an exemption | The pattern requires a **target**: a verb followed by a URL or a path, or `-X <METHOD>`. No exemption needed, and the false positive is asserted green |
| Blind hunter | The `ma-agents` fences walked directories. On a runner, `.agents/` also holds the upstream BMAD modules a build step installs — `bmad-tea`'s testing knowledge alone carries dozens of `GET /api/...` lines and an `Authorization: Bearer` example — so AC5 and AC6 failed on CI while passing locally. The same defect the other way round would be a fence that passes on CI and misses a real leak | `9bee588`: the corpus is `git ls-files`, the same set everywhere, with no fallback — a fence that cannot determine its corpus fails rather than passes |
| Blind hunter | The paragraph added to the extensions `README.md` to describe the new fences **named the banned tokens**, and the fences (which do not exempt the README) went red on three of them. The local run that had been green predated the README edit | The paragraph is reworded to describe the fences without spelling a banned token, and says so in the text. The README stays **non-exempt**: a fence its own documentation cannot survive is a fence that gets deleted. Process note taken: re-run the fence after every edit to a file the fence reads, not only after edits to the fence |
| Acceptance auditor | AC3 says the two command sets are identical, and step 5's `--jira-store` is not | Not papered over: the command list and AC3's row both name the difference and say what the flag is (40.1's operator declaration, not a probe). The PO decides whether that satisfies AC3 |
| Acceptance auditor | D2 says "blank comments before matching", but these four fences read raw text | Deliberate, and stated in both fence files. D2's defect (39.2, 39.3) was a **presence** check satisfied by its own comment; these are **absence** checks, where reading comments makes the fence stricter, not weaker. The presence checks in the same file (page rules, re-publish) *do* blank comments and have the `comment-only` mutant. Every absence pattern has a mutant that fires on a comment, so the claim is measured rather than asserted |
| Acceptance auditor | AC5 and AC6 say "either repository", and `lib/bmad-cache/` in `ma-agents` is 1,286 tracked files of vendored upstream BMAD-METHOD with its own `curl`s and one `Authorization: Bearer` in a security knowledge file | Scope decision, stated in the fence file and here: the endpoint and credential patterns are about code we author and stop at the vendored cache's edge; the deleted-script fence and the answers fence still read it. Exempting four upstream files by path instead would have broken on the next `npm run build:bmad-cache` |

## Other changes these stories made outside their new files

- `ma-bmad-extensions`: `tools/test_atlassian_reduction.py` (three more deleted names; two repository-wide
  checks; sixteen more mutants), new `tools/gate_40_5_fallback.py`, `README.md` (the fence paragraph),
  `.github/workflows/ci.yml` (one step **name**; no new step — the completed fences run inside the step that
  already ran `test_atlassian_reduction.py --mutants`).
- `ma-agents`: new `test/atlassian-return-fences.test.js`, `package.json` (the file added to the `test` chain).
- Not touched, by instruction: the 40.5 story file's status, the sprint-status rows, and every story marked
  done.

## Pointer, 2026-12-13: later stories followed this gate

Stories **40.8** (`40-8-repin-extensions-v7-2-1.md`) and **40.9** (`40-9-skills-cli-drift.md`) were appended to Epic 40 after this gate closed, by Sprint Change Proposal 2026-12-13 (Decisions P5-14 and P5-15; PO condition Q2). This gate's PASS, and the PO waiver of AC1 recorded above, describe Epic 40 **as it stood at BMAD `v7.2.0`** (`c978bf85`); they do not describe the epic after 40.8 re-pins it to `v7.2.1`. Nothing above this line is changed by this pointer.
