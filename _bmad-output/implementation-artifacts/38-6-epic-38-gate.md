# Story 38.6 — Epic 38 release gate: a Jira story round-trip, both Confluence destinations, bind-then-unbind leaves no trace, a user override survives, and the module installs alone

Status: in-progress
Blocked on: none (38.1–38.5 merged; extensions PRs #7–#11, ma-agents PRs #175–#179, last 2026-11-20)
Wave: 3 (Epic 38; closes the epic)

**FR:** FR289 (Jira as a ticket store: the `jira-onprem` starter reached through the MCP server named by `jira_mcp_server` or, when empty, through the Jira REST API with the host's ambient credentials; verbs `setup`, `write`, `query`, `write` covering create, edit, transition, assign, link and comment), FR290 (Confluence publish and read; one override per row of the bind target table), FR291 (bind and unbind: idempotent, keyed per target, a user-authored value is a collision that leaves the file unchanged, `unbind` returns every target to upstream behaviour), FR293 (knowledge-store configuration), FR300 (the nine config questions and the two destinations; `tickets_space = ""` means `planning_space`). **NFR:** NFR84 (the module installs alone from a folder and from a tag; `setup.py --status` reports it `current` online; every skill activates offline). **Decisions:** P5-11.4 (overlay and bind table), P5-11.9 (Confluence model).

## Story

As the **ma-agents release owner**,
I want one recorded verdict that `bmod-ma-atlassian` tracks a story in Jira, publishes to both Confluence destinations, binds and unbinds without leaving a mark on a user's files, and installs on its own,
so that Epic 38 closes on evidence and Epic 39 can bundle the module knowing what it does and does not do.

## Context

The epic brief (`epics.md`, "## Epic 38"): "**38.6** Release gate — Jira story round-trip (create, transition, status read-back) on an on-prem Jira; a PRD run publishes to the planning destination and a story to the tickets destination; bind then unbind leaves no trace; a user-authored override survives; the module installs alone. Confluence publishing is tested against a recorded-response fixture named in the story when no live on-prem Confluence is reachable from CI."

Stories 38.1–38.5 each shipped their own CI check, and the extension repository's `gates` job already runs five of them. **This story does not re-run those five.** It composes what they built into the five end-to-end propositions above, which no single story's test asserts, and records a verdict.

Two inputs from the earlier stories fix the fixtures. `tools/jira_dc_mock.py` (38.1) is a Jira Data Center 9.17.0 mock with in-memory state over `/rest/api/2`, seeded with `MOCK-1` (Story, To Do) and `MOCK-2` (Epic), supporting create, transition, assignee, link, comment and JQL search; `/rest/api/3` is deliberately 404, which is what makes it a *Data Center* mock rather than a Cloud one. `tools/confluence_dc_mock.py` (38.4) is the Confluence DC mock, and `references/confluence-verbs.md` already names it as **this story's** fixture — satisfying the brief's "a recorded-response fixture named in the story".

### Jira Cloud cannot satisfy AC1 — an explicit scope finding

The epic brief's own "Out of scope" list reads: "backends other than Jira and Confluence; a local Confluence mirror; **Jira Cloud (upstream's `jira` store starter covers it)**; a Python port of the engine; sprint capacity." The module is `jira-onprem`; FR289 names "Jira Server and Data Center".

A `*.atlassian.net` instance is Jira **Cloud**. It differs from Data Center in the REST major version (`/rest/api/3` against `/rest/api/2`), in authentication (an Atlassian account email plus an API token against a Personal Access Token), and in several response shapes. The mock 404s `/rest/api/3` precisely because that distinction is the product decision.

So a Cloud instance is not a substitute for the live on-prem run of AC1. If Jira Cloud is wanted as a target, that is a **PRD change plus a `jira-cloud` starter**, which is a new story, not this gate. **PO item (a).**

### What is proved here and what is left to the PO

Story 38.1 already set this precedent: its verb forms were verified against the Jira DC mock and mcp-atlassian 0.24.4, with "live-instance run left to the PO". This story keeps that split and makes it explicit rather than implicit:

- **CI proves** every AC against the two DC mocks, deterministically, on every PR.
- **The release owner closes** the live on-prem Jira round-trip and the live on-prem Confluence publish, pasting the result into this story's gate record. `references/confluence-verbs.md` already lists the three questions a live run must answer: the Confluence version, whether `POST /rest/api/content` keeps `version.message`, and whether an empty folder-page body is accepted.

A gate record may read **PASS conditional on the live items**, exactly as Story 37.6's did for its tag install; it may not read PASS with those items silently absent.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **Jira story round-trip (FR289).** (Re-run at GA: yes.) Against `jira_dc_mock.py`, through the starter's `write` and `query` verbs: **create** a Story in the project; **transition** it (To Do → In Progress → Done); **read the status back** and assert the status name, the `statusCategory.key` and the resolution. The round-trip also covers assign, link and comment, since `write` covers them (38.2). The read-back is asserted through **both** `GET /issue/{key}` and a JQL `search`, because a store that writes correctly but cannot find the issue again is not a working store. **Negative:** a `PUT /issue` attempting `fields.status` is rejected (400) — status moves only through a transition. PASS: the case list, each with the observed status.
   **Live item (PO):** the same sequence against a real on-prem Jira Data Center 9.x, pasted into the gate record. **Not satisfiable on Jira Cloud** (see Context).
2. **A PRD run publishes to the planning destination (FR290, FR300).** (Re-run at GA: yes.) With the nine answers set and `planning_space = "PLAN"`, a PRD document from the fixture initiative publishes to the planning destination through `confluence_publish.cjs`; the page exists in `PLAN` under the planning root page, with the expected title and parent. PASS: the page's space, title and ancestor chain read back from the mock.
3. **A story publishes to the tickets destination (FR290, FR300).** (Re-run at GA: yes.) A story from the fixture initiative publishes to the **tickets** destination, in `tickets_space` when set and in `planning_space` when `tickets_space = ""` (FR300's fallback). Both variants are asserted. The tickets root page is created when absent and the creation is reported. PASS: both variants' pages, and the `note: created the tickets root page` line in the fallback case.
4. **Bind then unbind leaves no trace (FR291).** (Re-run at GA: yes.) On a scratch project seeded with **user-authored** `_bmad/custom/*.toml` files: `bind` (16 slots), then `unbind`, then a **whole-tree digest comparison** against the pre-bind tree (`tree_digest` over the project), not merely a per-file check of the files bind happened to touch. Files bind created are gone; files bind modified are byte-identical; mtimes are compared on the files bind did not create. A second `unbind` exits 0 with `nothing was bound`. PASS: equal digests and the second-unbind line.
5. **A user-authored override survives (FR291).** (Re-run at GA: yes.) A target file in which the user has already set one of the owned keys is a **collision**: `bind` leaves that file byte-identical, reports the target and key, and exits 1 while binding the remaining slots. `unbind` then does not remove the user's value. The user's own tables, comments, CRLF line endings and absence of a final newline all survive. PASS: the collision report plus a byte comparison.
6. **The module installs alone (NFR84).** (Re-run at GA: yes.) `install_test.py --module ma-atlassian` installs the module on its own into a BMAD v7 project with `core-tools` and `method` at `bmadRef.core` — record and every member with its own `--skill` — and the installed folder set equals exactly core ∪ module, with **no sibling module present**. `setup.py --status` reports no `problems`, `unmet_requirements`, `pending_questions`, `missing_module_records` or `absent_skills`. PASS: the installer's four-step output.
7. **One gate command, composing not duplicating.** (Re-run at GA: no.) `tools/test_epic_38_gate.py` runs AC1–AC6 as named cases and is added to `ci.yml`'s `gates` job **after** the five Story 38.1–38.5 steps. It **imports** `jira_dc_mock`, `confluence_dc_mock`, `test_bind` (for `World`) and `install_test` (for `test_module`) rather than reimplementing them, so a change in those tools reaches this gate. PASS: the CI step, and a static check that the gate declares no second copy of the scratch-project builder.
8. **Gate record (Story 37.6 form).** (Re-run at GA: no.) `_bmad-output/implementation-artifacts/epic-runs/epic-38/38-6-epic-38-gate.md` carries the verdict, a commit-qualified table, an AC-by-AC evidence table, the CI run links, and an explicit list of what is left to the PO — the live Jira round-trip and the live Confluence publish, with the three `confluence-verbs.md` questions. PASS: the file.
9. **Every Epic 38 gate stays green (NFR84).** (Re-run at GA: yes.) The extension repository's `gates` and `offline` jobs pass; the ma-agents chain reaches its known baseline.

## Tasks / Subtasks

- [ ] T1 Read the Epic 38 brief, FR289–FR291, FR300, Decisions P5-11.4 and P5-11.9; the interfaces of `jira_dc_mock.py`, `confluence_dc_mock.py`, `test_bind.py` (`World`, `Runner`, `custom`, `table_slots`), `test_confluence_engine.py` (`tree_digest`, `Mock`, `Runner`) and `install_test.py` (`test_module`)
- [ ] T2 `tools/test_epic_38_gate.py` skeleton in house style: PEP 723 header, stdlib only, `CASES` dict, `c_<name>(r)` functions with bare asserts, `run_cases`, `main` with `--tree` / `--case` / `--keep`, exit 0/1/2
- [ ] T3 AC1 Jira round-trip case, including the JQL read-back and the `PUT fields.status` negative
- [ ] T4 AC2 and AC3 Confluence destination cases, including the `tickets_space = ""` fallback
- [ ] T5 AC4 whole-tree digest bind/unbind case, and AC5 the user-override collision case
- [ ] T6 AC6 install-alone case via `install_test.test_module`
- [ ] T7 `ci.yml` step after the five 38.x steps; README line (AC7)
- [ ] T8 Run the gate; write the gate record (AC8); list the PO's live items
- [ ] T9 Tracker rows; this file; commit and push `feat/38-6-epic-38-gate` in **both** repositories, self-review, PRs

## Dev Notes

- **D1 The Jira mock keeps state in class attributes.** `jira_dc_mock.serve()` assigns `Handler.state`, `Handler.token`, `Handler.basic` and `Handler.quiet` on the shared `Handler` class, so **only one Jira mock can exist per process**, and a second `serve()` overwrites the first's state. The Confluence mock avoids this with a per-server `BoundHandler`. The gate must therefore not run a Jira case concurrently with another Jira case, and resets state by calling `serve()` again.
- **D2 The environment variable for the tree is not uniform.** `test_jira_starter.py` reads `BMAD_TREE`; `test_bind.py` and `test_confluence_engine.py` read `BMAD_V7_TREE`; `install_test.py` has no fallback (`--tree` is required). The gate takes `--tree` explicitly and passes it on, matching how CI already invokes every one of them.
- **D3 Compose, do not copy.** `test_confluence_engine.World.build()` already reuses `test_bind.World` by loading it and swapping `ANSWERS`. The gate follows the same idiom. AC7's static check exists because a copied scratch-project builder would silently stop tracking changes to the real one.
- **D4 `tree_digest` is the only whole-tree comparison helper that exists**, and it lives in `test_confluence_engine.py`. AC4 needs it; import it rather than writing a second one. `test_bind.py`'s `c_unbind` compares only the files it seeded, which is why AC4 asks for more.
- **D5 `--module ma-atlassian`, not `atlassian`.** `install_test.py` builds `folder = f"bmod-{code}"` and the module's `[bmod] code` is `ma-atlassian`, giving `bmod-ma-atlassian`, which is the real folder name. Confirm with one dry run before relying on it.
- **D6 Jira Cloud is out of scope (PO item (a)).** Recorded in Context. If the PO wants Cloud as a target it is a PRD change and a `jira-cloud` starter — a new story under the no-retroactive-edit rule, not an amendment to this gate.
- **D7 The live items are the PO's, and the record must say so.** Following Story 38.1's precedent and Story 37.6's conditional-PASS form. A PASS that omits them is not acceptable; a PASS conditional on them is.

## Testing

- `tools/test_epic_38_gate.py` — cases `jira-roundtrip`, `publish-planning`, `publish-tickets`, `tickets-fallback`, `unbind-no-trace`, `override-survives`, `installs-alone`.
- The five Story 38.1–38.5 checks remain as they are and are **not** re-run by this gate.
- Locally, the Jira round-trip case needs only Python and `curl`; the Confluence and bind cases additionally need `uv`, `node` and a BMAD v7 checkout at the pin, so on a machine without those the gate exits 2 with `prerequisite:` rather than reporting a false pass.

## Out of scope

- Jira Cloud (epic brief's own out-of-scope list; see Context and D6).
- A live Confluence mirror; the live runs themselves, which are the PO's.
- Re-running the Story 38.1–38.5 checks.
- Anything in Epic 39: the bundle, the installer, `bmadRef.extensions`.

## Verification record

**PASS conditional on the two live items**, 2026-11-29. The record is at `epic-runs/epic-38/38-6-epic-38-gate.md`: 7 of 7 gate cases green in extensions run `46286251315` (`gates` and `offline` both pass), the Jira round-trip mutation-checked for non-vacuity, and the live on-prem Jira round-trip and live Confluence publish left to the release owner. Earlier form, kept, with an explicit "left to the PO" section naming the live on-prem Jira round-trip and the live Confluence publish, and the three questions `references/confluence-verbs.md` asks of a live run (the Confluence version; whether `POST /rest/api/content` keeps `version.message`; whether an empty folder-page body is accepted).
