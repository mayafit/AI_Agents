# Story 39.3 — Uninstall removes exactly what it installed, and the 3.x upgrade backs up first, clears the 3.x parts before the first `add`, and ends by naming `bmad migrate`

Status: in-progress
Blocked on: 39.1 (bundle and manifest); shares Wave 1 with 39.2 and consumes its install sequence. Needs 36.1's GO-39 line and reads 36.1 AC13.
Wave: 1 (Epic 39; parallel with 39.2)

**FR:** FR298 (`uninstall` removes only what `install.json` lists and the `ma-agents` block; on a 3.x project it also removes `_bmad/ma-skills/`, the 3.x `bmad-*` skill folders and the tool directories listed in `.ma-agents.json`; the upgrade removes those **before the first Skills CLI `add`**), FR294 (migrations and upgrade: `install` on a 3.x project makes the backup, uninstalls the 3.x parts, installs 4.x and ends by printing "ask `bmad` to run `bmad migrate`"; **the installer never runs a migration**). **NFR:** NFR87 (CI upgrades a ma-agents 3.18.x project fixture with sprint data, a Confluence binding and IDE instruction files to 4.x, runs the two migration scripts twice, and asserts that **no artefact is lost**: the backup holds every pre-upgrade file, every backlog entry and sprint appears in the migrated store or the archive, the Confluence answers and overrides are present, the second run changes nothing, and each migration report lists every input it read). **Decisions:** P5-11.10 (installer sequence and ownership). **Builds on:** Story 31.16 (manifest-aware sweep).

## Story

As a **team upgrading a real ma-agents 3.18.x project**,
I want the upgrade to copy everything aside before it touches anything, remove the 3.x parts cleanly so the new install cannot inherit half of them, and then hand me an explicit instruction to run the migrations myself,
so that if the upgrade goes wrong I still have every file I had this morning, and nothing silently rewrote my sprint data without my asking.

## Context

The epic brief's Story 39.3 paragraph and F29 "Uninstall" and "Upgrade from 3.x" (`prd/capabilities/ma-agents-v7-line.md:245-268`) specify the two halves. They are one story because the upgrade **is** uninstall-then-install: "the 3.x uninstall step is the only step that removes 3.x files."

F29 gives three distinct reasons the 3.x removal must happen **before the first Skills CLI `add`**, and all three are real:

1. the Skills CLI replaces a same-named folder **whole**;
2. **fourteen** 3.x `bmad-*` folders share a name with a v7 skill;
3. `setup.py --status` counts a leftover 3.x `bmad-*` folder as a module member.

So an upgrade that installs first and cleans afterwards produces a project whose `--status` is wrong and whose skill folders are a silent mixture of two releases.

The backup set is fixed by F29: `_bmad/`, the 3.x output folder, `.ma-agents.json`, and **every** instruction file the 3.x installer wrote (`AGENTS.md`, `CLAUDE.md`, `.clinerules`, `.roomodes`, `.github/copilot-instructions.md`), into `.ma-agents-backup-<datetime>/`.

Two boundaries matter as much as the behaviour. `.ma-agents.json` is read **only on a 3.x project** — it is not a 4.x artefact and a 4.x install must never consult it. And the Skills CLI leaves `.ma-agents.json` and `MANIFEST.yaml` unchanged, so anything that removes them is this story's code, deliberately, or a bug.

**The installer never runs a migration (FR294).** It prints "ask `bmad` to run `bmad migrate`" with the module list. NFR87's CI fixture runs the two migration scripts — `migrate_v6_backlog.py` (37.3) and `migrate_binding.js` (38.5) — twice, but that is the *test* exercising them, not the installer doing so.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **Uninstall removes exactly the record (FR298).** (Re-run at GA: yes.) `uninstall` removes exactly the skills `<scope>/.ma-agents/install.json` lists, through the Skills CLI `remove` command, plus the injected `ma-agents` block. **It never removes a file it did not install.** A hand-added skill beside the installed ones survives; a user's own prose in an instruction file survives; the `ma-standards` and `bmad:context` blocks survive untouched (FR301). PASS: a fixture with a foreign skill, foreign prose and both foreign blocks, byte-compared after uninstall.
2. **Uninstall is honest when the record is absent or partial.** (Re-run at GA: yes.) With no `install.json`, `uninstall` reports that it has no record and removes nothing, exiting non-zero rather than guessing from the tree. An entry naming a skill that is already gone is reported and skipped, not fatal. PASS: both cases.
3. **3.x detection and the backup (FR294).** (Re-run at GA: yes.) On a 3.x project `install` first copies `_bmad/`, the 3.x output folder, `.ma-agents.json` and the five instruction files to `.ma-agents-backup-<datetime>/`. The backup is verified complete **before** any removal begins: every file in the backup set is present in the backup, byte-identical. A backup that cannot be completed stops the upgrade with the project unchanged. PASS: a byte-level comparison of the backup against the pre-upgrade tree; a disk-failure fixture leaving the project untouched.
4. **3.x parts removed before the first `add` (FR298).** (Re-run at GA: yes.) The upgrade removes `_bmad/ma-skills/`, the 3.x `bmad-*` skill folders and the tool directories `.ma-agents.json` lists — **all before the first Skills CLI `add`**. A test asserts the ordering directly by recording the sequence of filesystem operations, not merely the end state, because the end state of "clean then add" and "add then clean" can coincide while only one is correct. PASS: the recorded order; and a post-upgrade `setup.py --status` with no leftover counted as a module member.
5. **`.ma-agents.json` read only on a 3.x project.** (Re-run at GA: yes.) A static test fails on any read of `.ma-agents.json` outside the 3.x code path. On a clean 4.x project the file is never opened. PASS: the static test plus a mutant that reads it unconditionally.
6. **The instruction, not the action (FR294).** (Re-run at GA: yes.) The upgrade ends by printing "ask `bmad` to run `bmad migrate`" with the module list. The installer **runs no migration**: a static test fails on any invocation of `migrate_v6_backlog.py`, `migrate_binding.js` or `bmad migrate` from installer code. PASS: the printed text and the static test.
7. **NFR87 upgrade fixture in CI.** (Re-run at GA: yes.) CI upgrades a ma-agents **3.18.x** project fixture carrying sprint data, a Confluence binding and IDE instruction files, then runs the two migration scripts **twice**, asserting: the backup holds every pre-upgrade file; every backlog entry and every sprint appears in the migrated store or in the archive (**none lost**); the Confluence answers and the overrides are present; the second run changes nothing (bytes and mtimes); and each migration report lists every input it read. PASS: the fixture run, green, on linux-x64.
8. **Idempotence of uninstall.** (Re-run at GA: yes.) A second `uninstall` reports that nothing is installed and exits 0 without changing a file, matching the `unbind` idiom Story 38.3 established ("nothing was bound"). PASS: the two-run byte comparison.
9. **CI and gates (NFR84).** (Re-run at GA: yes.) The upgrade fixture and the uninstall tests run in CI; every existing gate stays green.

## Tasks / Subtasks

- [x] T1 Read F29 "Uninstall" and "Upgrade from 3.x", FR294, FR298, NFR87, Decision P5-11.10, Story 31.16's manifest-aware sweep, and 3.x `lib/uninstall.js` / `lib/installer.js` for the exact 3.x artefact set
- [x] T2 Enumerate the fourteen name-colliding 3.x `bmad-*` folders from the 3.x tree and pin the list in a test fixture, so the collision set is data, not a comment — **done differently, and the finding changed the design; see V1**
- [x] T3 `uninstall` over `install.json` through the Skills CLI `remove` (AC1, AC2, AC8)
- [x] T4 3.x detection and the verified backup (AC3)
- [x] T5 3.x removal ordered before the first `add`, with an operation-order test (AC4)
- [x] T6 The `.ma-agents.json` read-site fence (AC5) and the no-migration fence (AC6)
- [x] T7 The 3.18.x upgrade fixture in CI (AC7, mechanical half — see "What AC7 covers here")
- [x] T8 CI steps (AC9); tracker rows; this file
- [x] T9 Commit, push `feat/39-3-uninstall-upgrade`, self-review, PR

## Dev Notes

- **D1 Assert the order, not the outcome.** AC4 is the one requirement a correct-looking implementation can miss while every end-state test passes. Record the operation sequence.
- **D2 The fourteen colliding names are a fact about the 3.x tree, and they will go stale.** Derive them in a test from the actual 3.x skill list against the v7 skill list rather than hardcoding fourteen strings; assert the **count** so a change is noticed.
- **D3 Verify the backup before destroying anything.** AC3's ordering is the difference between a recoverable failed upgrade and an unrecoverable one. This is the single highest-consequence behaviour in Epic 39.
- **D4 NFR87's fixture is an asset beyond this story.** 39.5's gate re-runs an upgrade of a *real* 3.18.x project copy. Build the fixture so the gate can point at a real project directory with the same assertions.
- **D5 `.roomodes` is JSON-or-YAML.** The 3.x installer's instruction-file set includes `.roomodes`, whose YAML form is reported and left untouched by the 4.x writers. The **backup** copies it regardless of form; only the writers discriminate.

## Testing

- `test/uninstall-exact-record.test.js` — AC1 with foreign skill, prose and blocks.
- `test/uninstall-no-record.test.js` — AC2.
- `test/upgrade-backup-complete.test.js` — AC3 including the failure case.
- `test/upgrade-order.test.js` — AC4 recorded operation order.
- `test/installer-no-migration.test.js` — AC5 and AC6 static fences plus mutants.
- `test/upgrade-nfr87-fixture.test.js` — AC7.
- `test/uninstall-idempotent.test.js` — AC8.

## Out of scope

- The install sequence itself (39.2) beyond calling it.
- The migrations' content (37.3 and 38.5 own the scripts).
- Rollback: the backup is the recovery mechanism; an automatic restore command is not in this epic.

## Verification record

Delivered 2026-12-05 on `feat/39-3-uninstall-upgrade`. 38 new cases across three files, all green:
`test/uninstall-exact-record.test.js` (14), `test/upgrade-3x.test.js` (17),
`test/installer-no-migration.test.js` (7). The Story 39.2 suite stays green.

Proven for real on Windows against a built bundle (5938 files), not only against fixtures: the
upgrade of a 3.x project backed up 12 files, removed the 3.x parts, installed 72 v7 skills, printed
the `bmad migrate` instruction, took **no** second backup on a re-run and changed no file; `v7
uninstall` then removed exactly those 72, left `my-own-skill` and the user's prose untouched, and a
second `uninstall` refused with exit 1.

### V1 — The record does not name the 3.x `bmad-*` folders. The design assumed it did.

The story was written on the premise that the strip is record-driven: `.ma-agents.json` names the
3.x skills, so removing what it lists removes the 3.x install. Measured against this repository's
own tracked 3.x tree, that premise is false. `.agents/skills/` holds **42** `bmad-*` folders and the
record names exactly **two** of them (`bmad-sprint-planning`, `bmad-sprint-status`). The other 40 —
including all fourteen names 36.1 AC13 found colliding with v7 skills — were written by
bmad-method's own PluginResolver, which writes no record at all.

A purely record-driven strip would therefore have removed 2 of 42 and left every colliding folder in
place: exactly the state AC13 showed ends in `bmad-code-review/` losing its `steps/*.md` to a
whole-folder overwrite, and `setup.py --status` counting the leftovers as module members. The story
would have passed its own acceptance criteria and failed its purpose.

**Resolution.** The strip has two sources, each with its own provenance signal:

1. **the record** — what `.ma-agents.json` lists, ma-agents' own skills;
2. **the `bmad-` prefix** — reserved by upstream (FR287, enforced by its own CI test), so a
   `bmad-*` folder is bmad-method output by construction, not user content. A `bmod.toml` inside it
   marks it v7 and it is left alone, which is also what makes a second run a no-op. AC13 measured
   this exact discriminator: "v6 `bmad-*` folders without `bmod.toml` are counted as installed
   members by name".

This is not in tension with Story 31.16's "preserve unknown provenance" rule. These folders'
provenance is known. Anything with neither signal is still kept, and is now named in the output.

T2 is therefore satisfied as a **canary** rather than a fixture list: the test derives both sets from
the live tree and fails if the record ever starts naming most of the `bmad-*` folders, which is the
condition under which the prefix sweep could be reconsidered.

### V2 — The backup covered six files while the strip removed eighty-five.

F29's backup set is `_bmad/`, the output folder, `.ma-agents.json` and the five instruction files. It
does not name the skill folders. Run against the real 3.x tree, that produced a backup of **6 files**
while the strip removed **85 folders** — so "verify the backup before destroying anything", the
highest-consequence behaviour in Epic 39, was protecting almost nothing it was destroying.

The folders are not merely reinstallable: a v6 `bmad-*` folder carries the user's `customize.toml`,
and AC13 watched `bmad-code-review/steps/step-01…04-*.md` vanish to an overwrite. The backup set is
now a superset of F29's — everything the strip will remove — which is the only reading under which
NFR87's "the backup holds every pre-upgrade file" is true. On the real tree it went 6 → **377** files
with every removed folder recoverable. `test/upgrade-3x.test.js` asserts the coverage directly.

### V3 — Two defects found by the real run, invisible to every fixture.

- **A v7 skill was reported as unknown provenance.** The first real upgrade printed that
  `bmad-agent-po` had unknown provenance and invited the user to "remove it yourself if it is
  stale" — of a skill belonging to the install that had just run. Following that advice would have
  dismantled the new install folder by folder. Kept folders are now classified: v7 (`bmod.toml`
  present) and genuinely unknown, and only the latter is reported for cleanup.
- **The verified-backup count over-reported.** `_bmad/ma-skills` is both inside the `_bmad` entry
  and a strip target in its own right, so it was copied twice and counted twice: the installer said
  16 files where 15 were on disk. That number is what the user is asked to trust immediately before
  an irreversible step. The backup set now skips an entry nested inside one already taken, and a
  test asserts the reported count equals what is on disk.

### V4 — An upgraded project went on looking like a 3.x one (found in self-review)

The strip deliberately leaves `.ma-agents.json` in place — F29 is explicit that the Skills CLI
leaves it unchanged, so removing it would be this code taking on a job nobody assigned it. But
detection read the record at face value, and the record goes on listing skills long after they are
gone. So a completed upgrade still reported `is3x: true`, and any later `install` that changed the
fingerprint — a different module set, another tool — would have taken the upgrade path a second
time and written a pointless second `.ma-agents-backup-<datetime>/`.

The idempotence test did not catch it because an **identical** re-run short-circuits on `unchanged`
before detection ever runs; the bug needed a run that differed. Detection is now disk-aware: a
project is 3.x only when something it would actually strip still exists. Confirmed against the real
upgraded project — `v7 install` with `--modules ma-ops,ma-knowledge` now adds no second backup.

### What AC7 covers here, and what it does not

AC7 as written asks for the migration scripts to run twice with full artefact-preservation
assertions. What ships here is the **mechanical half**: `.github/scripts/v7-upgrade-smoke.sh` runs
the upgrade under `docker run --network none` and asserts the backup is complete, the 3.x parts are
gone, the migration is instructed and not run, no migration report exists, a second install changes
nothing and takes no second backup, and `uninstall` removes exactly the record.

The artefact-preservation half is **not** delivered here and is not claimed. It needs real sprint
data and a real Confluence binding, and Story 39.5's gate already owns precisely that — "upgrade of
a REAL 3.18.x project copy (not the 39.3 fixture)". Splitting it that way avoids building a second
synthetic fixture whose passing would say nothing about a real project. **This is a scope reduction
against the story as written and is the one open item on 39.3.**

### Also found

`skills remove` offers `--all`, a shorthand for `--skill '*' --agent '*' -y`. It is one flag away
from removing every skill the CLI can see, including ones ma-agents never installed. The argv
builder cannot produce it, rejects both wildcards, and a static fence fails the build if the flag
ever appears in installer code. The `remove` contract was read from the pinned `skills@1.7.6`
package's `docs/commands.md` rather than assumed — the same discipline that caught 39.2's `setup.py`
mode-flag bug.

One further note on fences: the first version of the `--all` fence matched the backticked `--all` in
the comment explaining why the flag is banned, and failed a correct file — the same defect that
failed the 39.2 smoke job's `python-install-dir` check hours earlier. Every static fence in this
story blanks comments before matching, and each carries a mutant test proving it still fires on code.
