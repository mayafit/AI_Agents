# Story 38.6 — Epic 38 gate record: `bmod-ma-atlassian` on the Jira and Confluence Data Center mocks

Run date: 2026-11-29. Story: `_bmad-output/implementation-artifacts/38-6-epic-38-gate.md`. Spec: `prd/capabilities/ma-agents-v7-line.md` (F29: FR289, FR290, FR291, FR293, FR300), Decisions P5-11.4 (overlay and bind table) and P5-11.9 (Confluence model); epic brief `epics.md` "## Epic 38". Extension tree: `main` at `45265df` (Stories 38.1–38.5 merged, extensions PRs #7–#11) plus this story's branch `feat/38-6-epic-38-gate` at `b832d93` (extensions PR #12). ma-agents branch `feat/38-6-epic-38-gate` at `5f2667c` (PR #183).

## Verdict

**PASS — conditional on two live items the release owner closes.**

Every acceptance criterion of Story 38.6 holds against the Story 38.1 Jira Data Center mock and the Story 38.4 Confluence Data Center mock: 7 of 7 gate cases green in CI on `feat/38-6-epic-38-gate`, with the `gates` and `offline` jobs both passing. No STOP, no blocking finding, no new failure.

The two items that cannot be verified from CI — **the live on-prem Jira round-trip** and **the live on-prem Confluence publish** — are the release owner's, following the precedent Story 38.1 set ("live-instance run left to the PO"). This verdict follows the conditional-PASS form Story 37.6 used for its tag install. **It is not a PASS with those items silently absent**, and it does not become an unconditional PASS until they are pasted into the "Live items" section below.

Epic 38 may be treated as feature-complete for Epic 39's purposes (`bmadRef.extensions` already names `v4.0.0-beta.1`); the unconditional close waits on the live runs.

## Commit qualified

| Item | Value | Authority |
|---|---|---|
| Extension `main` | `45265df` (merge of PR #11, Story 38.4) | `git rev-parse main`, 2026-11-29 |
| Gate branch | `b832d93` on `feat/38-6-epic-38-gate` (extensions PR #12) | `git rev-parse HEAD` |
| ma-agents branch | `5f2667c` on `feat/38-6-epic-38-gate` (ma-agents PR #183) | `git rev-parse HEAD` |
| `bmadRef.core` | `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6` = `BMAD_CORE` of `ci.yml` | the run's step environment (`BMAD_CORE`) |
| `bmadRef.skillsCli` | `1.7.6` = `SKILLS_CLI` of `ci.yml` | the run's step environment |
| uv | `0.13.8` = `UV_VERSION` of `ci.yml` | the run's step environment |
| Records' version | `4.0.0-beta.1` | `status: ma-atlassian 4.0.0-beta.1 scope project update current` (AC6) |
| Jira mock | `tools/jira_dc_mock.py`, Jira Data Center `9.17.0`, `/rest/api/2` only | Story 38.1 |
| Confluence mock | `tools/confluence_dc_mock.py` — **the fixture this story names**, as `references/confluence-verbs.md` already records | Story 38.4 |

## Inputs

- Story 38.1 — `38-1-jira-verbs-and-members.md` (verb forms against the DC mock and mcp-atlassian 0.24.4; **live-instance run left to the PO** — the precedent this record follows).
- Story 38.2 — `38-2-jira-store-starter.md` (the `jira-onprem` starter; `write` covers create, edit, transition, assign, link, comment).
- Story 38.3 — `38-3-atlassian-bind.md` (bind / unbind / status over the 16-slot table).
- Story 38.4 — `38-4-confluence-engine.md` (the three `node` scripts and the Confluence DC mock).
- Story 38.5 — `38-5-migrate-binding.md` (migration from a 3.x binding).
- Epic 37 — `epic-runs/epic-37/37-6-release-gate.md` (PASS; tag `v4.0.0-beta.1`), whose record form this one follows.

No 36.1 STOP exists; no PO re-plan is pending.

## AC by AC

Evidence is the `Epic 38 release gate` step of GitHub Actions run `46286251315` (job `gates`), unless stated otherwise.

| AC | Result | Evidence |
|---|---|---|
| 1 Jira story round-trip | PASS (mock) | `created MOCK-3`; `MOCK-3 -> In Progress`; `MOCK-3 -> Done (resolution Done)`; `+ jira-roundtrip … (0.5s)`. Read back through `GET /issue` **and** a project-wide JQL `search`, asserting status name, `statusCategory.key` (`new` → `indeterminate` → `done`) and resolution. Also assign, link, comment and edit. Three negatives green: `PUT fields.status` → 400 and the status unchanged; `/rest/api/3` → 404; an unauthenticated read → 401. **Live run: PO.** |
| 2 PRD → planning destination | PASS | `planning: 8 page(s), PRD as 'prd-checkout'`; `+ publish-planning … (0.7s)`. Every page in space `PLAN`; the assertion that a planning-only run writes **nothing** into the tickets space held. |
| 3 Story → tickets destination | PASS | `tickets: 9 page(s) in TICK`; `+ publish-tickets … (0.7s)`. Fallback variant: `fallback: 9 page(s), all in PLAN`; `+ tickets-fallback … (0.7s)` — FR300's `tickets_space = ""` → the planning space. **Live Confluence publish: PO.** |
| 4 Bind then unbind leaves no trace | PASS | `whole-tree digest restored`; `+ unbind-no-trace … (1.6s)`. Compared with `tree_digest` over the **whole project tree**, not only the files bind touched, on a project seeded with a CRLF file and a file with no final newline. A second `unbind` ended `nothing was bound`. |
| 5 A user-authored override survives | PASS | `collision reported on bmad-prd.workflow.external_handoffs, file untouched`; `+ override-survives … (1.5s)`. The file stayed byte-identical, bind exited 1, the remaining slots bound, and `unbind` did not remove the user's value. |
| 6 The module installs alone | PASS | `add: 31 core skills + ['bmod-ma-atlassian', 'ma-atlassian-bind', 'ma-atlassian-confluence-plan', 'ma-atlassian-confluence-record-root-page'] -> 35 folders in .claude/skills`; `setup --module-answers: 9 pending answered with defaults (…); status 'created'`; `status: ma-atlassian 4.0.0-beta.1 scope project update current`; `+ installs-alone … (1.3s)`. No sibling module present. |
| 7 One gate command, composing not duplicating | PASS | `tools/test_epic_38_gate.py` imports `jira_dc_mock`, `confluence_dc_mock`, `test_bind`, `test_confluence_engine` and `install_test`; it defines no second scratch-project builder. `ci.yml` step 22, immediately after `Pack the Skills CLI` (step 21), because `installs-alone` needs the packed CLI. The five per-story checks are **not** re-run. |
| 8 Gate record | this file | verdict above; live items below |
| 9 Every Epic 38 gate stays green | PASS | `gates` **pass** (3m56s) and `offline` **pass** (1m7s) on run `46286251315`; the five per-story steps green with their mutants (`14 of 14`, `11 of 11`, `19 of 19` red mutants). |

## Non-vacuity

A gate that cannot fail proves nothing, so the Jira round-trip was mutation-checked before the record was written. With `jira_dc_mock.post_transitions` patched to accept a transition and never apply it — the exact failure mode of a tracker that looks healthy and is not — the case turns red at the first read-back:

```
x jira-roundtrip: AC1 create, transition, status read-back, JQL, assign/link/comment
  AssertionError: after transition 21 the status is 'To Do'
```

Two refusal paths were also checked: with no `--tree`, the gate exits **2** rather than quietly reporting one case out of seven as a pass.

## Live items — LEFT TO THE RELEASE OWNER

This record is **conditional** until both are pasted in.

1. **Live on-prem Jira round-trip.** The AC1 sequence against a real **Jira Data Center 9.x** instance: create a Story, transition it, read the status back, and exercise assign, link and comment. `references/jira-onprem-verbs.md` lists the same commands for a live run.
2. **Live on-prem Confluence publish.** `references/confluence-verbs.md` asks a live run three questions, all of which belong in this section:
   - the Confluence version;
   - whether `POST /rest/api/content` keeps `version.message`;
   - whether an empty folder-page body is accepted.

### Jira Cloud cannot close item 1

A `*.atlassian.net` instance is Jira **Cloud**, and it is not a substitute:

- the epic brief's own out-of-scope list reads "Jira Cloud (upstream's `jira` store starter covers it)";
- FR289 names **Jira Server and Data Center**, and the module is `jira-onprem`;
- Cloud serves `/rest/api/3` where Data Center serves `/rest/api/2`, authenticates with an account email plus an API token rather than a Personal Access Token, and differs in several response shapes;
- the Story 38.1 mock returns 404 for `/rest/api/3` precisely because that distinction is the product decision, and AC1 asserts that 404.

Adopting Jira Cloud as a target would be a **PRD change plus a `jira-cloud` store starter** — a new story under the no-retroactive-edit rule, not an amendment to this gate. **PO item (a).**

## CI runs

| Run | Branch / commit | Result |
|---|---|---|
| https://github.com/mayafit/ma-bmad-extensions/actions/runs/46285843397 | `feat/38-6-epic-38-gate` at the first push | `gates` **fail** — `installs-alone` only: the gate passed the `--skills-cli` Path where `install_test.test_module` takes the packed CLI **command list** (`TypeError: Value after * must be an iterable, not PosixPath`). The other six cases were green. |
| https://github.com/mayafit/ma-bmad-extensions/actions/runs/46286246172 | `feat/38-6-epic-38-gate` at `b832d93` (push) | `gates` **pass** (3m51s), `offline` **pass** (1m23s) |
| https://github.com/mayafit/ma-bmad-extensions/actions/runs/46286251315 | pull request #12 → `main` | `gates` **pass** (3m56s), `offline` **pass** (1m7s); 7 of 7 gate cases green |

The failed first run is kept in this table deliberately: it is the evidence that the `installs-alone` case is wired to the real installer rather than to a stub.

## Still open after this record

- The two live items above (release owner).
- PO item (a): whether Jira Cloud becomes a supported target, which would be a new story.
- Extensions PR #12 and ma-agents PR #183 merge before `38-6-epic-38-gate` and `epic-38` move to `done` in `sprint-status.yaml`.
