# Story 40.7 — Jira store at GA: the `program` type key, the `tickets.py body` payload, and the workspace-merged store file

Status: done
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

**DONE 2026-12-12** — `ma-bmad-extensions` PR #17, merged as `0a51b0c` (two commits, `f9613d4` and `6960d68`). 6 files, +710 / −35. All four CI jobs green (`gates` and `offline`, on both the push and the pull-request triggers).

**The three deltas were verified against real v7.2.0 source before any code was written**, rather than trusted from the story's summary. All three held:

- `tickets.py:72-73` — `CONTAINER_TYPES = ("program", "initiative", "epic")`. Every upstream starter maps `program`: `""` in the github, jira, linear, notion and trello starters, `"program"` only in `repo-ticketing.toml`. `board.md:34` says a type mapped to `""` is never sent — which covers an empty value, not an absent key.
- `board.md:32` — a publish sends the `title`/`body` that `tickets.py body [<folder>] <ref>` prints, or `tickets.py body <file>` for a container.
- `read_store.py:48-99` with `config_utils.py:667` — `find_bmad_roots()` returns `(workspace_root, repo_root)`, merged outer-first and then laid over the starter; `--no-workspace` returns `(project_root,)`.

Per AC:

- **AC1 — `program` in the type map.** Added as the first key of `[tickets.types]` with upstream's wording and position, `program = ""`, no other type key touched. 40.6's exemption in `tools/test_jira_starter.py` is removed.
- **AC2 — the fence was updated, not deleted.** `FROZEN_MAPS` still holds the literal `8c7dbad` text, so the git cross-check still proves the frozen tables equal `git show 8c7dbad:…`; `GA_MAPS` derives the expected block from it and raises at import if the insert ever becomes a no-op. The comparison is equality, not containment. Five mutants red, including a seventh key added — Dev Note D1's "an added key other than `program` must still fail", which had no mutant before this story.
- **AC3 — the `write` verb names the `tickets.py body` output.** Both the verb and the record's section name the `title`/`body` of the installed `_bmad/method/scripts/tickets.py body` (D4), give the leaf `<ref>` and container `<file>` branches, say it is never the ticket file as it stands on disk, and restate nothing the body drops or adds (D3). The fence is not prose-matching: it reads `LEAF_TYPES`/`CONTAINER_TYPES` out of the pinned `tickets.py` and compares them with the two branch lists, and runs `tickets.py body --help` against the tree. Eight mutants red, including one that keeps the command but flips the instruction back to the file.
- **AC4 — no credential, no endpoint.** `test_jira_verbs.py --mutants` and `test_atlassian_reduction.py --mutants` both exit 0 (14 mutants red), and the starter's own REST and credential fences are green.
- **AC5 — bind writes only the repository's file.** New `tools/test_store_workspace.py`, `untouched` case: a fixture with a real outer BMad root holding its own store file, and the project beneath it. Every file of the outer root is hashed before and after `status`, `bind --jira-store`, `status` and `unbind` — byte-identical throughout, nothing added or removed. `status` is in that list deliberately: it is the only command that reaches outside the repository at all.
- **AC6 — status and the docs state what else applies.** Exactly one status line names the outer file by absolute path and states the merge, `--no-workspace` and bind's one-file scope; the verdict line is unchanged by it; a project with no outer root is told none of it. The record's new section is fenced with DIRECTION checks, so a record that denies the merge or inverts which file wins fails rather than passing on keywords. **This test was proved non-vacuous**: with the outer-file lookup stubbed to return nothing, the run fails with `status: 0 line(s) name the outer store file …, expected 1`; reverted after.
- **AC7 — unbind restores byte for byte.** Every project file hashed before `bind --jira-store` and compared after `unbind`; all equal, nothing added or missing, with the new starter. It also asserts the written store file maps `program` to `""` and that its `write` verb carries `tickets.py body`. Separately, 40.3's `tools/test_bind.py` ran unmodified: 17 passed, 19 of 19 mutants red.
- **AC8 — the 40.1 and 40.2 records are untouched.** `git status --short` in AI_Agents shows only the pre-existing untracked `_bmad-output/party-mode/`, and the diff over the two story files is empty.
- **Whole-suite check.** All 15 Python gate steps of `ci.yml` were run locally, every one exit 0, plus upstream's `validate_manifests.py`.

**Self-review findings.** Three adversarial reviewer layers ran. Fifteen were fixed before the PR; the ones that mattered:

1. **A real bug the edge-case reviewer reproduced on CPython 3.12.** The new workspace lookup used `module_from_spec` without registering the module in `sys.modules`, so a `config_utils.py` containing a dataclass raised `AttributeError`, which a broad `except` then swallowed — silently killing the whole AC6 line while the check still reported success. Now registered under a private name and popped in a `finally`.
2. `except Exception` does not catch `SystemExit`, so an import-time guard in the project's own config file would have killed `status` after it had printed half its report, contradicting the function's own docstring. Now `except KeyboardInterrupt: raise` / `except BaseException: return []`.
3. Import-time stdout from that file would have corrupted a line-read report; wrapped in `redirect_stdout`.
4. A BMad root *inside* the repository was reported as "outer", because only exact equality with the project path was excluded. Now any ancestor relationship counts, with the path resolved first (symlink, 8.3 short path, drive-letter case).
5. **The `--no-workspace` half of a check passed vacuously**, because an unknown option also exits 2. It now tells argparse's "unrecognized arguments" apart from the documented `exit 2 missing: tickets.key`, which is the actual proof the outer file was left out. The first strict version failed immediately and taught the implementer the real single-root behaviour.
6. A word-boundary regex was satisfied by `--no-workspace` itself (a hyphen is a word boundary), collapsing two of five claims into one. Tightened.
7. The workspace claims had no direction, so a record saying the outer file is *not* merged, or that it wins over the repository's, passed every keyword. Denial patterns and a "which file wins" claim were added, with mutants. The first denial regex was too greedy and matched the shipped text; the mutant caught it.
8. A payload fence allowed a realistic regression (command still named, instruction flipped back to the file). Closed, with a mutant.
9. `GA_MAPS` was built by a silent `str.replace`; it now raises at import if the insert no-ops.
10. Success lines printed unconditionally even when the same function had just appended findings; now guarded.
11. `tomllib.loads` sat outside any `try` in `main`, turning a broken starter into a traceback instead of the designed `parse:` finding.
12. Two fences broke on a plain reflow; rebuilt as bounded-distance patterns.
13. `shutil.rmtree(..., ignore_errors=True)` could silently leave hundreds of MB per run on Windows; replaced with a handler that clears the read-only bit and warns if the tree survives.
14. The `untouched` case never ran `status` — the one command that reaches outside the repository. Added.

**Deferred or dismissed, with reasoning:** multi-line mutant literals are CRLF-fragile in principle, but `.gitattributes` is `* text=auto eol=lf`, pre-existing mutants already use the same shape, and a mismatch fails loudly rather than silently. The decision to have `status` execute the project's own `config_utils.py` in-process was kept and hardened (items 1–3): it is exactly how upstream's `read_store.py` loads that file, so the two agree on what a root is by construction, and bind already runs sibling scripts from the same folder — a subprocess would add a `uv` launch to every `status` and still execute the same code. Flagged as a judgement call. `status` says nothing when the lookup is unavailable, by design: AC6 says "where one exists", and a diagnostic line is not worth a guess or a crash.

**Decisions taken in implementation, for the PO to confirm or reverse:**

1. **AC3's "both branches of the conditional (P5-12.2)" is ambiguous.** P5-12.2 literally defines *the* conditional as MCP-available / no-MCP, which already lives in `[tickets] access` and is fenced separately. The implementer read the clause as P5-12.2's completeness rule applied to the conditional the payload sentence introduces — the leaf/container split of `tickets.py body` — and gave both branches as complete instructions. Its own acceptance reviewer called that defensible but an interpretation. **Worth a PO confirmation.**
2. **AC5, AC6 and AC7 needed bind tests, but `tools/test_bind.py` belongs to 40.3**, which was in flight. Rather than touch it, a self-contained `tools/test_store_workspace.py` was added with its own fixture builder and a new CI step. Some fixture-building code is duplicated from `test_bind.py` on purpose: importing it would couple this file to one 40.3 was actively rewriting.
3. **One CI failure, fixed honestly.** `tools/sweep.py`'s config-reads rule read a backticked `core.standalone` in a new docstring as a configuration key a skill names, though it is an internal flag of `config_utils.py`, not a core config question. The fence was right and the wording was wrong, so the prose was reworded rather than the fence weakened (`6960d68`).

**Environment note.** The `bmad-dev-story` and `bmad-code-review` skills are not registered in this environment; their skill files were read from `.agents/skills/` and followed directly. The process was followed; the skill mechanism was not available.
