# Story 40.4 — Config questions and the installer's required set: nine questions become five, and already-bound projects are carried forward

Status: done
Blocked on: 40.3
Wave: 3 (Epic 40)

**FR:** FR300 (`ma-atlassian` asks five config questions — `jira_project_key`, `planning_space`, `planning_root_page`, `tickets_space`, `tickets_root_page` — every one with default `""`, all team-scoped; `jira_project_key` and `planning_space` require a non-empty answer; an empty `tickets_space` means `planning_space`; the questions name only what an MCP server cannot know, the destinations; sites, MCP server names and credentials are not asked; no answer holds a credential), FR298 (the installer surface). **Decisions:** **P5-12** (Atlassian through MCP, 2026-12-06), which revises P5-11.9 (Confluence model) and P5-11.10's required set. P5-12.6 (the five questions, the two-member required set) and P5-12.8 (`migration-2.toml`, and `migration-1.toml` repaired) are this story's. **Touches:** Story 39.2 AC2 (the installer's `--yes` refusal).

## Story

As a **user installing ma-agents 4.x with the Atlassian module**,
I want to be asked only for the things an MCP server cannot know — which Jira project, which spaces, which root pages —
so that setup does not ask me for a site URL the MCP server already holds, and a project bound under the old shape keeps working after it is carried forward.

## Context

The module asks **nine** questions today (`skills/bmod-ma-atlassian/bmod.toml`). Four go:

| Question | Scope | Fate | Why |
|---|---|---|---|
| `jira_site` | team | **removed** | the MCP server owns the endpoint |
| `jira_project_key` | team | kept, required | an MCP server cannot know which project |
| `jira_mcp_server` | user | **removed** | there is nothing to switch; the agent knows its own tools |
| `confluence_site` | team | **removed** | the MCP server owns the endpoint |
| `confluence_mcp_server` | user | **removed** | as above |
| `planning_space` | team | kept, required | a destination |
| `planning_root_page` | team | kept | a destination |
| `tickets_space` | team | kept (empty = `planning_space`) | a destination |
| `tickets_root_page` | team | kept | a destination |

All five survivors are **team**-scoped, so after this story the module writes nothing to `_bmad/custom/config.user.toml` — both user-scoped questions were the MCP server names.

**The installer's required set changes with them.** `lib/v7-install/answers.js:42` in `ma-agents`:

```js
const MA_ATLASSIAN_REQUIRED = Object.freeze(['jira_site', 'jira_project_key', 'confluence_site', 'planning_space']);
```

Story 39.2 AC2 made `--yes` refuse rather than default these, on the reasoning that "a refusal is recoverable, a module that silently binds to nothing is discovered weeks later". That reasoning is unchanged; two of its four members simply no longer exist. The set becomes `jira_project_key` and `planning_space`, which is exactly what FR300 marks required.

**Story 39.2 was deliberately not re-specified by this epic.** The epic says so in its own gates section: "It ships the four required answers as written; 40.4 reduces them afterwards. Changing an in-flight story's acceptance criteria to match an epic that has not started would leave the installer specified by two documents at once." 39.2 is now merged, so this story reduces a shipped set rather than editing a story. Do not reopen 39.2's story file; this is a new change to shipped code, which is the project's standing rule.

**`migration-2.toml` is the part with teeth.** Projects bound under the Epic 38 shape have `jira_site`, `jira_mcp_server`, `confluence_site` and `confluence_mcp_server` in `_bmad/config.toml` and `_bmad/custom/config.user.toml`, and the slots of the Epic 38 shape (sixteen across eleven skills) carrying overrides written from texts that referenced them. The migration drops the removed answers and clears the removed overrides, idempotently. At BMAD v7.2.0 the bind table is nine slots on six skills (P5-13), so the migration must also reach overrides that an Epic 38 bind wrote into the **five skills upstream removed** (`bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief`, `bmad-prfaq`): their `_bmad/custom/*.toml` files survive the skills' removal, and the new bind no longer knows their slots. AC10 covers it. It is the module's **second** migration, so it runs after `migration-1.toml` (the 3.x binding migration) in `<n>` order, and a project that has never seen Epic 38 must pass through it unharmed.

**`migration-1.toml` needs attention too, and the epic does not mention it.** Its `guide` names `confluence_site` as an answer to ask for ("`confluence_site` (3.x never recorded it)"), its `checklist` resolves `modules.ma-atlassian.jira_site` and `modules.ma-atlassian.confluence_site`, and `migrate_binding.js` maps `jira_url` → `jira_site`. After this story those keys do not exist. A 3.x project migrating **after** Epic 40 would be asked for an answer the module no longer has. AC6 covers it; raise it early, because it is the kind of thing that passes CI and fails on a customer's first migration.

## Acceptance Criteria

Each AC states **Re-run at the 40.5 gate**: `yes` means Story 40.5 re-asserts it.

1. **Five questions, in the FR300 shape.** (Re-run at 40.5: yes.) `skills/bmod-ma-atlassian/bmod.toml` declares exactly `jira_project_key`, `planning_space`, `planning_root_page`, `tickets_space`, `tickets_root_page`; every one `default = ""` and `scope = "team"`; `jira_project_key` and `planning_space` required. PASS: a test asserting the question set as a **set** — an added question fails as surely as a removed one — plus the per-question default, scope and requiredness.
2. **No user-scoped answer remains.** (Re-run at 40.5: yes.) The module declares no `scope = "user"` question, and setup writes nothing to `_bmad/custom/config.user.toml` on its behalf. PASS: the question test, plus a setup run on a fixture showing the file absent or untouched.
3. **The installer's required set is reduced (FR298, Story 39.2 AC2).** (Re-run at 40.5: yes.) `MA_ATLASSIAN_REQUIRED` in `lib/v7-install/answers.js` becomes `['jira_project_key', 'planning_space']`. `--yes` with `ma-atlassian` selected and either answer empty still **refuses**, naming the missing key; with both given it proceeds. PASS: the existing 39.2 tests, updated; a mutant that re-adds `jira_site` turns the set assertion red.
4. **No removed answer is referenced anywhere.** (Re-run at 40.5: yes.) Neither repository contains a live reference to `jira_site`, `jira_mcp_server`, `confluence_site` or `confluence_mcp_server` outside `migration-2.toml` (which must name them to remove them), the migration script, and planning history. PASS: a fence across `ma-agents` `lib/`, `bin/`, `test/` and `ma-bmad-extensions` `skills/`, `tools/`, with the migration paths named as the only exemptions and each exemption justified in the test.
5. **`migration-2.toml` carries an Epic 38 project forward, idempotently.** (Re-run at 40.5: yes.) On a fixture bound under the Epic 38 shape: the four removed answers are dropped from `_bmad/config.toml` and `_bmad/custom/config.user.toml`, the overrides written from the removed texts are cleared, `bind` is re-run, and a report is written under `{output_folder}/migration-v6-v7/`. A **second** run reports "nothing changed (already migrated)" and changes no file. A project that was never bound under Epic 38 passes through unchanged. PASS: all three cases, with `git status` compared before and after the second run.
6. **`migration-1.toml` survives the reduction.** (Re-run at 40.5: yes.) The 3.x migration no longer asks for `confluence_site`, no longer resolves `modules.ma-atlassian.jira_site` or `…confluence_site` in its checklist, and `migrate_binding.js` no longer maps `jira_url` → `jira_site`. A 3.x project migrated **after** Epic 40 reaches `status: bound` with five answers. PASS: `tools/test_migrate_binding.py` on the 3.x fixture, green, with the checklist items updated.
7. **Nothing is deleted from a user's project that this story did not write.** (Re-run at 40.5: yes.) The migration removes only the four answers and the overrides between `# ma-atlassian:start` / `# ma-atlassian:end` markers, keeps every other byte of every file it touches (line endings included), backs up each file it changes before writing, and leaves a file with damaged markers unchanged and reported. PASS: byte comparison of each changed file against its backup, showing only the expected lines removed.
8. **The wizard and `--answers` agree.** (Re-run at 40.5: yes.) The interactive wizard asks the five; an `--answers` TOML naming a removed key is refused with a message that says the key no longer exists, rather than being silently ignored. PASS: both paths tested; the refusal names the key.
9. **`status` reports the new shape.** (Re-run at 40.5: yes.) `ma-atlassian-bind status` names a missing `jira_project_key` or `planning_space` as unbound and never a removed key. PASS: `status` on a fixture with each required answer empty in turn.
10. **`migration-2.toml` clears the overrides an Epic 38 bind wrote into the five removed skills.** (Re-run at 40.5: yes.) On a fixture bound under the Epic 38 shape, `_bmad/custom/bmad-prd.toml`, `bmad-architecture.toml`, `bmad-ux.toml`, `bmad-product-brief.toml` and `bmad-prfaq.toml` hold keys between `# ma-atlassian:start` / `# ma-atlassian:end` markers. Those skills no longer exist at the pin and bind no longer knows their slots, so nothing else would remove the keys. The migration clears them under the same preservation rules as AC7 (only the lines between the markers, a backup first, a file with damaged markers left unchanged and reported), and a second run changes no byte. PASS: the fixture before and after, byte-compared against the backups, and `git status` compared after the second run.

## Tasks / Subtasks

- [ ] T1 Read FR300 as amended, Decision **P5-12** (P5-12.6, P5-12.8), `bmod-ma-atlassian/bmod.toml`, `migration-1.toml`, `lib/v7-install/answers.js` and the 39.2 tests that pin the required set
- [ ] T2 Reduce the question set to five (AC1, AC2)
- [ ] T3 Reduce `MA_ATLASSIAN_REQUIRED` and update the 39.2 tests (AC3)
- [ ] T4 The no-removed-answer fence across both repositories, with its exemptions justified (AC4)
- [ ] T5 Write `migration-2.toml` and whatever script it needs; the three cases of AC5 and the preservation rules of AC7
- [ ] T6 Repair `migration-1.toml`, its checklist and `migrate_binding.js` (AC6)
- [ ] T7 Wizard and `--answers` behaviour, including the refusal for a removed key (AC8)
- [ ] T8 `status` under five answers (AC9)
- [ ] T9 Clear the removed skills' overrides in `migration-2.toml` (AC10)
- [ ] T10 Tracker rows; this file; commit, push `feat/40-4-config-questions`, self-review, PR

## Dev Notes

- **D1 Two repositories, one change.** The questions live in `ma-bmad-extensions`; the required set lives in `ma-agents`. They must land close together: an installer that refuses `--yes` without `confluence_site` against a module that no longer asks it is a deadlock for headless installs. Sequence the merges deliberately and say which goes first in the verification record.
- **D2 The migration is the only place the removed keys may still appear.** AC4's fence will fail on `migration-2.toml` unless that path is exempted, and the exemption must be narrow and justified — a blanket "skip the migration folder" would hide a real leak. Name the files.
- **D3 Idempotence is not "runs twice without crashing".** AC5's second run must change **no byte**. The project's own 3.x migration already sets this bar (`migration-1.toml`'s checklist: "A second run of the script prints `nothing changed (already migrated)` and changes no file (compare `git status` before and after)"). Match it.
- **D4 `migration-1.toml` is a live hazard, not a tidy-up.** It is the path a 3.x customer takes. After this story it would ask for `confluence_site` — a question the module does not have, with no answer the user can give. T6 is not optional polish.
- **D5 An empty `tickets_space` still means `planning_space`.** That default is behaviour, not documentation: it is read in the bind texts and in `status`. Removing four questions must not disturb it.
- **D6 Do not edit Story 39.2's file.** It shipped the four-answer set as written and is merged history. This is a new change to shipped code, recorded in this story. The project's rule is explicit: post-implementation changes get a new story; completed stories stay as history.
- **D7 The required set's `bmad-agent-po` source moves (Story 36.7 finding L2).** At v7.2.0 `bmad-agent-po` and `bmad-build` come from `…/skills/method`, no longer the same folder as `bmad` (`…/skills/core-tools`). P5-11.2's "from the same source" no longer holds, so the `ma-ops` and `ma-atlassian` records need a **second** `required_skills` source, and the builder computes only the `bmad` source. Check that the required set and the records this story touches name the right source for each skill.

## Testing

In `ma-bmad-extensions`:

- A question-set test: the five as a set, each with default, scope and requiredness (AC1, AC2). Mutants: add a sixth, remove one, flip a scope to `user`.
- `tools/test_migrate_binding.py` — the 3.x path under five answers (AC6).
- A new migration-2 test: Epic-38 fixture → migrated; second run byte-identical; never-bound fixture unchanged; backups compared (AC5, AC7); the five removed skills' override files cleared (AC10).

In `ma-agents`:

- The 39.2 answer tests, updated for the two-member required set, with a mutant re-adding `jira_site` (AC3).
- The `--answers` refusal for a removed key (AC8).

And across both: the AC4 fence, with its exemptions enumerated in the test body rather than in a glob.

## Out of scope

- The starter, the verb records and the engine (40.1, 40.2).
- The conditional texts themselves (40.3).
- The gate (40.5).
- Any change to how setup stores answers, or to `resolve_config.py`.

## Verification record

**DONE 2026-12-12**, in both repositories:

- `ma-bmad-extensions` PR #19, merged as `7a3461f` (commit `7c11d3e`; 22 files, +1601 / −117). Both CI jobs green.
- `AI_Agents` PR #204, merged as `54b8c29` (commit `4083f1d`; 5 files, +244 / −19). All six CI checks green.

**D1 — the merge order, as required.** The installer PR merged FIRST, the module PR second. With the new two-member required set against the old nine-question module, `--yes` proceeds and the four unused questions take their empty defaults, so nothing becomes impossible; the other way round, `--yes` would demand two answers the module no longer has. **A finding worth keeping:** `ma-agents` bundles the extensions at a release tag (`bmadRef.extensions = v4.0.0-beta.1`), so neither merge reaches an installed project until that tag moves. The real D1 deadlock window is the tag bump, not the merges.

Per AC, every line a command that was run:

- **AC1 — five questions declared.** `tools/test_questions.py --mutants`: 3 checks green (record, user scope, agreement — 5 questions, 2 required, 0 user-scoped), 9 mutants red.
- **AC2 — nothing user-scoped.** The same `user scope` check, plus `test_bind.py` case `unbind`: `config.user.toml` is absent before and after unbind, and a personal `bmad-build.user.toml` survives byte for byte. The validator's expectation moved 8 → 7 override files for the same reason. P5-12.6's consequence holds: both user-scoped questions were the MCP server names, so after this story the module writes nothing to `_bmad/custom/config.user.toml`.
- **AC3 — the required set is the two.** `bind.py`'s `REQUIRED` is read from the shipped script by `test_questions.py`; on the installer side `node --test test/install-answers.test.js` passes 23, including an equality assertion on `MA_ATLASSIAN_REQUIRED` and a new case where only one of the two is supplied.
- **AC4 — no live reference to the four removed answers.** `tools/test_atlassian_reduction.py --mutants`: 5 checks green, 19 mutants red. `node --test test/atlassian-removed-answers.test.js`: 7/7. `tools/sweep.py --tree` now lists exactly the five surviving module keys as the ones named anywhere.
- **AC5, AC7, AC10 — migration-2.** `tools/test_migrate_answers.py --tree --mutants`: 6 passed, 9 of 9 mutants red, over the cases fresh, idempotent, untouched, damaged, dry-run and unreadable. Idempotence is byte-and-mtime exact; backups are byte-compared.
- **AC6 — the migration-1 repair.** `tools/test_migrate_binding.py --tree`: 10 passed. Its `fresh` case now runs with no `--answer` at all and writes five answers. This closes the live hazard the story named: migration-1 asked a 3.x migrator for `confluence_site`, and `migrate_binding.js` carried its own required set of four that disagreed with `bind.py`'s two.
- **AC8 — the installer refuses a removed key.** `node --test test/install-flow-parity.test.js`: 13 pass, including a wizard/`--answers` parity test asserting the wizard asks exactly the five declared keys, in order.
- **AC9 — status wording.** `test_bind.py` `c_status`: the destination lines name no site, nine slots, `status: unbound` → `bound`.
- **D5 — an empty `tickets_space` means the planning space.** `c_status` asserts the destination line says so; `tools/test_store_workspace.py --tree` passes with the five-answer set.

**Other gates re-run green:** `test_pin.py --mutants` (6 checks, 25 of 25 mutants, including a new `sources` check), `test_sweep.py --tree` (25), `sweep.py --tree`, `test_jira_starter.py --tree --mutants`, upstream `validate_manifests.py` (73 skills, 4 records), `validate_customize.py --render`, `lint_uv_guidance.py`, `check_assignment.py --complete`, `check_names.py`, `check_unique_names.py --tree`. `bind-targets.toml`'s `[vars]`/`[text]` were not touched, so no `TEXT_SHA256` re-pin was needed — confirmed by 40.6's `texts` check passing.

**AC10 — what was actually found.** 40.6 already made `bind` clear the ma-atlassian lines from the five removed skills' override files (`bind.py` `orphans()`/`cmd_bind`, `test_bind.py::c_orphaned`), so migration-2 does not duplicate that: it backs those files up before bind runs, reports each one, and guarantees idempotence. **A real gap nobody had listed was found here:** the Epic 38 store file `_bmad/custom/ticketing-store-config.toml` still holds `tickets.site` and `tickets.mcp_server` marker pairs — 40.1 (`478b9c4`) removed those rows from `[store.answers]`, and `bind` passes an empty stale-list for the store file, so it would never remove them. `migrate_answers.py` removes them explicitly. Without this, every Epic 38 project would carry two dead keys forever.

**AC4's exemption list, as the story requires it be recorded.** The retired keys are declared once, in the new `tools/retired_answers.py`, and imported by `sweep.py`, `test_jira_starter.py` and `test_atlassian_reduction.py`; `test_sweep.py` derives from it rather than spelling the keys. Exemptions are five named files, enumerated by path, never globbed — honouring D3, since the migration files must name the removed answers in order to remove them. Sweep's widened exemption is by enumerated set (`RETIRED_MODULE_KEYS`, `RETIRED_UPSTREAM_SKILLS`), not by file class, so a typo inside a migration is still a finding; two paired cases in `test_sweep.py` prove exactly that.

**Self-review findings and their fixes.** Three layers ran. The acceptance auditor returned two "not satisfied" verdicts, AC4 and D7, both now closed.

1. **AC4 was red** — `test_sweep.py` and then `sweep.py` spelled the retired keys themselves. Fixed by the single declaration in `tools/retired_answers.py`.
2. **D2's fence was by file class**; it is now by enumerated set (above).
3. **AC7 was partial** — files that *bind* rewrites mid-migration had no backup. `migrate()` now copies every still-targeted override file and the store file before running bind, with an `OSError` path that aborts before bind. A new mutant goes red.
4. **Bind could run on a nothing-to-migrate project** when a file had merely been refused as unreadable. Restructured: a refusal with nothing found prints and exits 1, and bind never runs. New case and mutant.
5. Non-UTF-8 content escaping a `try` (a crash) — the read moved inside the guard in both removal paths.
6. A new `write()` helper re-validates TOML after removal, uses `write_bytes` so an emptied file is not unlinked, catches `OSError`, and records the change only on success. Inline `ma-atlassian = { … }` tables are refused rather than mangled.
7. Smaller: the store sample is taken before the pairs are dropped; backup folder names can no longer collide within a second; stale usage text removed; the orphan report distinguishes "removed upstream" from "no longer targeted"; dead code removed.
8. **A harness defect the implementer introduced and then caught:** a mutant whose anchor had gone stale was being counted as red — that is, a test that could no longer fail was being scored as proof. It is now counted with the failures, and the stale anchor was repointed.
9. Fixture hygiene: byte-in/byte-out so CRLF is not silently normalised; a dead parameter removed; three control cases moved onto a migration that does not already contain the text. The JS fence now blanks the declaration block instead of deleting it, so offender line numbers stay correct.

**D7 — acted on, wider than the story named.** At the pin, `bmad` lives in `skills/core-tools/` and the method skills in `skills/method/`, while all four module records still said `…/BMAD-METHOD/skills`. Every `required_skills` source in all four records was repointed, not just the two D7 names — leaving one stale would be drift of the same fact — and a `sources` check was added to `tools/test_pin.py` that reads the folder from `bmad_tree.HOME`, so it cannot rot again. Three new mutants, all red.

**Reported, deliberately not changed, for the PO:**

1. **Every record still declares `{ skill = "bmad", version = "6.13.0" }`** while the pinned `bmod-method` version is `7.2.0`. No AC covers the version constraint, and the records do not say whether it is a floor or an exact match. Repo-wide and already present on `main`. This is the L3 question 36.7 also left open.
2. **`migration-2.toml` says `from = "4.0.0-beta.1"`, `to = "4.0.0"`** while the record's `[bmod] version` is still `4.0.0-beta.1`. This story does not bump the module version; the migration describes the shape the 4.0.0 tag will carry. Nothing validates the pair, and upstream's `validate_manifests.py` passes.
3. **The installer's update path needs a follow-up story.** `lib/v7-install` re-records answers from `.ma-agents/install.json` without going through `parseAnswersToml`, so an existing install carrying the four removed keys would re-record them on update rather than being refused. No AC covers the update path, and fixing it touches code this story does not name.

**Story 39.2 was not reopened** and its refusal behaviour is unchanged — only `MA_ATLASSIAN_REQUIRED`'s membership.

**Local-only caveat, recorded honestly:** `test/release-gate-epic-36.test.js` and `test/customize-contract-v7.test.js` fail on the implementer's Windows machine identically on `main` (pre-existing); both pass in CI on the PR. An `npm ci` in the worktree regenerated `lib/knowledge-atlas/dist/atlas.cjs`, which was restored before committing.
