# Story 40.7 — Jira store at GA: the `program` type key, the `tickets.py body` payload, and the workspace-merged store file

Status: backlog
Blocked on: 40.6
Wave: 2 (Epic 40; in parallel with 40.3)

**FR:** FR289 (the Jira ticket-store starter, reached through an Atlassian MCP server; the maps and verb set), FR291 (bind writes only what it owns). **Decisions:** **P5-13** (GA re-pin to BMAD v7.2.0, 2026-12-10). P5-13.5 (the Jira store deltas at GA are a separate story; the 40.1 maps hold until it lands) is this story's. **Source:** Sprint Change Proposal 2026-12-10, PO decision 3; the measurement is `epic-runs/epic-36/36-7-ga-regate.md`, the store comparison table and "What this means for 40.1" (lines 215-233).

## Story

As a **developer on a project with the Jira ticket store**,
I want the starter and the bind to match how BMAD v7.2.0 reads and writes tickets,
so that a program-level ticket is not an unmapped type, a published ticket page has the body the tracker expects, and I am told when a workspace store file outside my repository also applies.

## Context

Story 36.7 compared our `jira-onprem` store with the ticket store at `v7.2.0`. Three deltas matter, and all three are independent of the bind slot set, which is why they are a separate story from the re-pin (40.6) and from 40.3.

1. **A new type key.** v7.2.0 adds `program` to `[tickets.types]` in every upstream starter (`""` everywhere except the repository store, where it is `"program"`). Our store has no starter in Sofia's own `config/`, so it reads `[tickets.types]` from our file alone, and without a `program` key the type is unmapped. Upstream's rule "A type mapped to `""` is never sent" covers `""`, not a missing key. The fix is `program = ""` in `config/jira-onprem-ticketing.toml`: the program stays local, and its children attach to the nearest published ancestor.

   **This changes a fence that 40.1 set.** 40.1's AC6 asserts that `[tickets.types]` and `[tickets.status]` equal the `8c7dbad` content, and 40.1 is done and stays as delivered. The new assertion belongs to **this** story: the maps equal the `8c7dbad` content **plus `program`**. The PO decided on 2026-12-10 that the key gets a new story after the re-pin, and 40.1's maps held until now.
2. **The `write` payload.** At the pin, publishing a ticket page sent the ticket file minus five frontmatter lines. At v7.2.0 it sends the `title` and `body` that `tickets.py body` prints: it drops the `# title` and `## Description` headings and adds `covers —` lines (`references/board.md`). The `write` verb of our starter must name the output of `tickets.py body` as its payload.
3. **The workspace-merged store file.** At the pin, `read_store.py` read the one `_bmad/custom/ticketing-store-config.toml` at the project root. At v7.2.0 it reads the file at **every BMad root** that `find_bmad_roots()` finds, outer workspace roots first and then the repository, merged in order and then laid over the starter. `--no-workspace` restores single-root reading. A project inside a polyrepo workspace therefore inherits an outer store file. Bind writes only the repository's file, and must say so.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **`program` is in the type map.** (Re-run at 40.5: yes.) `config/jira-onprem-ticketing.toml` has `program = ""` in `[tickets.types]`, and no other type key changes. PASS: the type map read from the file equals the `8c7dbad` type map plus `program = ""`.
2. **40.1's AC6 fence is updated, not deleted.** (Re-run at 40.5: yes.) `tools/test_jira_starter.py` asserts that `[tickets.types]` equals the `8c7dbad` content plus `program`, and that `[tickets.status]` still equals the `8c7dbad` content, the `dropped` → `Done` + resolution `Won't Do` rule included. A changed-map mutant still goes red, and so does a mutant that removes `program`. PASS: the test, with both mutants.
3. **`write` names the `tickets.py body` output as its payload.** (Re-run at 40.5: yes.) The `write` verb's text says that the title and body sent to the MCP server are the output of `tickets.py body`, not the raw ticket file, and gives both branches of the conditional (P5-12.2). It does not mention the five frontmatter lines. PASS: a fence over the shipped starter and verb record for `tickets.py body`, with a mutant that removes the sentence.
4. **The text still carries no credential and no endpoint.** (Re-run at 40.5: yes.) The 40.1 and 40.2 fences over the starter (`rest/api/`, the token variables, `Authorization`, a site URL) still pass with the new text. PASS: those fences green.
5. **Bind writes only the repository's store file, and says so.** (Re-run at 40.5: yes.) `bind` still writes only `_bmad/custom/ticketing-store-config.toml` at the repository root and never writes or edits a file at an outer workspace root. PASS: a fixture with an outer workspace root holding its own store file, byte-identical before and after `bind` and `unbind`.
6. **`status` and the docs state that an outer workspace file also applies.** (Re-run at 40.5: yes.) `ma-atlassian-bind status` says that an outer workspace `ticketing-store-config.toml`, where one exists, is merged under the repository's file at read time, and names `--no-workspace`. The skill's reference text carries the same statement. PASS: `status` on the fixture of AC5 shows the line and names the outer file's path; on a project with no outer root it does not mention one.
7. **`unbind` still restores the tree byte for byte.** (Re-run at 40.5: yes.) `bind` then `unbind` restores every file's hash with the new starter, line endings included. PASS: the hashes.
8. **The 40.1 and 40.2 records are untouched.** Neither story file is edited by this story. PASS: `git diff` over `40-1-*.md` and `40-2-*.md` is empty.

## Tasks / Subtasks

- [ ] T1 Read Decision **P5-13** (P5-13.5), `epic-runs/epic-36/36-7-ga-regate.md` lines 215-233, `config/jira-onprem-ticketing.toml`, `tools/test_jira_starter.py`, `references/jira-onprem-verbs.md` and `scripts/bind.py`
- [ ] T2 Add `program = ""` to `[tickets.types]` (AC1)
- [ ] T3 Update the AC6 map-equality fence in `tools/test_jira_starter.py` to "the `8c7dbad` maps plus `program`", with both mutants (AC2)
- [ ] T4 Rewrite the `write` text to name the `tickets.py body` output as the payload (AC3, AC4)
- [ ] T5 `status` and the reference text on the workspace-merged file; the outer-root fixture (AC5, AC6)
- [ ] T6 `bind` / `unbind` byte-for-byte (AC7)
- [ ] T7 Tracker row; this file; commit, push `feat/40-7-jira-store-ga-deltas`, self-review, PR

## Dev Notes

- **D1 This story changes a fence 40.1 set, on purpose.** 40.1 asserted the maps were byte-identical to `8c7dbad`, and that was right when it was written. A GA move adds one key. Update the fence to say exactly what is now true (the old maps plus `program`); do not loosen it to "contains". An added key other than `program` must still fail.
- **D2 `""` means "never sent".** Mapping `program` to `""` keeps the program local and attaches its children to the nearest published ancestor. Do not map it to a Jira issue type.
- **D3 Name the `body` output, do not describe it.** The payload is whatever `tickets.py body` prints at the installed version. Say so, and do not list what it drops or adds: that list is upstream's and changes with it.
- **D4 `tickets.py` moved in the source tree and not when installed.** It lives under `bmod-method/scripts/` upstream and installs as `_bmad/method/scripts/tickets.py`. The text uses the installed path.
- **D5 Bind's scope does not widen.** The workspace-merged read is upstream behaviour. Bind still writes one file in one repository. The change is that `status` and the docs say what else applies, so that a user who finds an unexpected type mapping knows to look in the outer file.
- **D6 Store file written only with `--jira-store`.** 40.1 made bind write the store file only with that flag, and with no MCP server nothing is written (P5-12.3). That does not change here.

## Testing

In `ma-bmad-extensions`:

- `tools/test_jira_starter.py` updated: the type map equals `8c7dbad` plus `program`; the status map equals `8c7dbad`; a changed-map mutant and a remove-`program` mutant (AC1, AC2).
- The `tickets.py body` fence over the starter and verb record, with a mutant (AC3).
- The 40.1 and 40.2 token fences, unchanged and green (AC4).
- A bind fixture with an outer workspace root: its store file untouched by `bind` and `unbind` (AC5), `status` naming it (AC6).
- `bind` then `unbind` hashes (AC7).

## Out of scope

- The re-pin, the grouped layout and the nine-slot table (40.6); the slot texts (40.3).
- The config questions, the required set and the migrations (40.4); the release gate (40.5).
- Any change to the status map, the verb set or the identity clause.
- Making bind write to an outer workspace root, or merging store files itself.
- Any edit to the 40.1 or 40.2 story files.

## Verification record

Not started.
