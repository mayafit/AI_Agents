# Story 39.2 — Install flow: the wizard and its flags, the runtime and uv configuration, the Skills CLI `add` sequence, headless setup, the install record and the `ma-agents` block

Status: backlog
Blocked on: 39.1 (the bundle and its manifest). Needs 36.1's GO-39 line.
Wave: 1 (Epic 39; parallel with 39.3)

**FR:** FR298 (installer surface: `install`, `update`, `status`, `uninstall`, `bundle build`; the wizard questions, the flags and the install sequence; `engines.node` `>=22.20.0`; **the wizard and the `--yes` path run the same code with the same answers**; `update` never calls `npx skills update` or the Skills CLI `update`), FR283 (the Skills CLI copied to `.ma-agents/skills-cli/` and run with `node`, every skill passed with its own `--skill`, stdin closed, `DISABLE_TELEMETRY=1` and `DO_NOT_TRACK=1`, no network attempted), FR284 (headless setup: `--list-config-questions`, answer only the pending ones, a temporary `[modules."<code>"]` file, `--module-answers` under `uv run --no-cache`, then delete the file; on failure exit non-zero and print the `bmad setup <code>` instruction per module), FR282 (the runtime and the uv configuration), FR301 (the installer owns only the `<!-- ma-agents:start/end -->` block and never touches `ma-standards` or `bmad:context`), FR302 (`status`), FR304 (uv spawned only through one runner module, always `uv run --no-cache` with an argv array), FR297 (additional module sources). **NFR:** NFR84, NFR87 (the upgrade path 39.3 owns re-uses this sequence). **Decisions:** P5-11.6 (offline Python runtime), P5-11.10 (installer sequence and ownership).

## Story

As a **platform engineer installing ma-agents 4.x on an air-gapped on-prem machine**,
I want one `install` command that verifies its bundle, lays down a self-contained Python runtime, installs exactly the skills I chose through the bundled Skills CLI, answers only the config questions that are still pending, records what it did, and tells my coding tool how to find the runtime,
so that the install succeeds with no network, twice in a row, and I can see afterwards precisely what it put on my machine.

## Context

The epic brief's Story 39.2 paragraph and F29 "Installer" (`prd/capabilities/ma-agents-v7-line.md:96-215`) specify this story almost line by line: the wizard's six questions, the flag set (`--yes`, `--scope`, `--tools`, `--modules`, `--answers`, `--source`, `--bundle`, `--no-inject`), and the nine-step install sequence. This story is the heart of Epic 39 and the largest single piece of work in it.

Three constraints shape the design more than the rest:

1. **One uv runner (FR304).** The installer spawns uv only through one module, always as `uv run --no-cache` with an argv array. A test fails the build on any other uv execution site in the installer's JavaScript. This is not style — it is what makes the offline environment (`UV_OFFLINE`, `UV_FIND_LINKS`, `UV_PYTHON_INSTALL_DIR`, …) provably applied everywhere.
2. **A uv configuration file carries no Python install directory.** F29 states this explicitly. So `python-preference`, `python-downloads`, `find-links`, `offline` and `no-cache` go into `uv.toml`, but `UV_PYTHON_INSTALL_DIR` **must** come from the environment. That is why the injected `ma-agents` block names both `UV_CONFIG_FILE` and `UV_PYTHON_INSTALL_DIR` for the coding tool to set at skill activation.
3. **The wizard and `--yes` are the same code path (FR298).** An interactive install and a `--yes` install with equal answers must produce the same result. This forbids the common shape where the wizard assembles state and the headless path re-derives it separately.

The Windows finding from Story 36.2 is carried here: the runtime's interpreter is installed with `uv python install 3.11 --no-bin --no-registry` so nothing is written outside the runtime folder.

`--yes` has one deliberate refusal (epic brief): when `ma-atlassian` is selected and a required `ma-atlassian` answer is missing, `--yes` is refused rather than silently defaulting, because the four required answers (`jira_site`, `jira_project_key`, `confluence_site`, `planning_space`) have no sensible default and an empty one produces a module that binds to nothing.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **Wizard and flags, one code path (FR298).** (Re-run at GA: yes.) The six wizard questions and the flag set exist as specified. An interactive run and a `--yes` run **with equal answers produce byte-identical project trees** (excluding timestamps recorded in `install.json`). A tool with no Skills CLI `--agent` target is reported and skipped, not treated as fatal. PASS: a scripted interactive run and a `--yes` run compared tree-for-tree.
2. **`--yes` refusal for `ma-atlassian` (epic brief).** (Re-run at GA: yes.) With `ma-atlassian` selected and any of `jira_site`, `jira_project_key`, `confluence_site`, `planning_space` empty, `--yes` stops **before writing anything**, names every missing key, and exits non-zero. PASS: the project tree is byte-identical to before the run.
3. **Manifest first, then runtime (FR299/FR282).** (Re-run at GA: yes.) Step 1 verifies the bundle manifest (39.1's `verifyBundle()`); step 2 copies the host platform's runtime to `<project-root>/.ma-agents/runtime/` (project) or `~/.ma-agents/runtime/` (global) and writes `uv.toml` to `<project-root>/.ma-agents/uv.toml` (project) or the uv user config file (global) with `python-preference = "only-managed"`, `python-downloads = "never"`, `find-links = [<runtime>/wheelhouse/<platform>]`, `offline = true`, `no-cache = true`. On Windows the interpreter is installed with `uv python install 3.11 --no-bin --no-registry` and **nothing is written outside the runtime folder** (36.2 finding). PASS: the file contents; on Windows, a before/after diff of the user profile and registry-adjacent paths showing no new entries.
4. **One uv runner, `uv run --no-cache`, argv arrays (FR304).** (Re-run at GA: yes.) A static test over the installer's JavaScript fails on any uv execution outside the single runner module, on any uv invocation without `--no-cache`, and on any shell-string (rather than argv-array) spawn. The installer's own uv calls carry `UV_PYTHON_INSTALL_DIR`, `UV_PYTHON_PREFERENCE=only-managed`, `UV_PYTHON_DOWNLOADS=never`, `UV_FIND_LINKS`, `UV_OFFLINE=1`, `UV_NO_CACHE=1`. PASS: the static test plus a mutant adding a second `spawn('uv', …)` site, which must turn it red.
5. **Skills CLI `add` sequence (FR283).** (Re-run at GA: yes.) `bundle/skills-cli/` is copied to `<scope>/.ma-agents/skills-cli/` and run on Node ≥ 22.20 as `node <that>/<bin entry> add <bundle path> --skill <name> … -y --agent <tool>` with `DISABLE_TELEMETRY=1`, `DO_NOT_TRACK=1` and **stdin closed**. The module record **and every member** are each passed with their own `--skill` (a record alone installs no member; an `add` without `--skill` installs every skill of the source). The same runs for each additional module source. **No network access is attempted** at any point. PASS: a recorded argv per `add`; a `--network none` run; a mutant that drops the per-member `--skill` leaves members uninstalled and turns a test red.
6. **Headless setup, pending questions only (FR284).** (Re-run at GA: yes.) `setup.py --list-config-questions` runs with one `--root` per active skills folder. Each pending question is answered from `--answers`, the wizard, or its declared default — **and only pending questions are written**, as `[modules."<code>"]` tables to a temporary file passed to `setup.py --module-answers` under `uv run --no-cache`, after which the file is **deleted**. On failure the installer exits non-zero and prints, per selected module, the instruction to ask `bmad` to run `bmad setup <code>` and its scripted form. PASS: the temp file is absent after both the success and the failure path; an answer for a non-pending question is never sent.
7. **Install record (FR298).** (Re-run at GA: yes.) `<scope>/.ma-agents/install.json` records **every** skill, agent target and source the installer added — enough for 39.3's uninstall to remove exactly those and nothing else. PASS: the record's skill set equals the set the Skills CLI actually installed, compared against the project tree.
8. **`ma-agents` block injection and the import rule (FR301).** (Re-run at GA: yes.) The installer writes only the `<!-- ma-agents:start/end -->` block, listing the installed modules, the `bmad` entry point and the `UV_CONFIG_FILE` / `UV_PYTHON_INSTALL_DIR` settings. It never touches the `ma-standards` or `bmad:context` markers or user prose. It follows F29's `CLAUDE.md` import rule: a `CLAUDE.md` whose every non-blank line is an `@<file>` import gets **no** block, `AGENTS.md` carries it, and **the skip is reported**. `--no-inject` suppresses injection entirely. PASS: the three-writer coexistence cases of Story 36.5 re-run with the installer as the third writer.
9. **`update` re-runs the sequence from the bundle, never `npx skills update` (FR298).** (Re-run at GA: yes.) `update` re-runs the install sequence for the modules in `install.json` from the package's bundle, asks **only** pending questions, and prints "ask `bmad` to run `bmad migrate`" with the modules whose version changed. A static test fails on any occurrence of `skills update` or `npx skills` in the installer. PASS: the static test; an `update` run offline.
10. **`status` (FR302).** (Re-run at GA: yes.) `status` prints the installer version, `bmadRef.extensions`, `bmadRef.core`, `bmadRef.skillsCli`, the install scope, the installed modules from `install.json`, the output of `setup.py --status`, and `ma-atlassian-bind status` when `ma-atlassian` is installed. Offline, `setup.py --status` reports `could-not-check` and that is **not** an error. PASS: an offline `status` exits 0 with `could-not-check` per module.
11. **Idempotence and the post-install check.** (Re-run at GA: yes.) A second `install` with the same answers changes no file (bytes and mtimes), as Story 38.5's idempotence cases assert for the migration. A post-install uv/Python check warns on a problem **without changing the exit code**. PASS: the two-run byte comparison; a broken-runtime fixture producing a warning and exit 0.
12. **CI (NFR84).** (Re-run at GA: yes.) An install smoke runs in CI on linux-x64 and win-x64; the `--network none` proof is 39.5's, but a no-network install of at least one module runs here.

## Tasks / Subtasks

- [x] T1 Read F29 "Installer" in full, FR282/283/284/298/301/302/304, Decisions P5-11.6 and P5-11.10, Story 36.2's runtime findings and 36.3's Skills CLI plumbing, and 36.5's three-writer cases
- [x] T2 Answer model shared by the wizard and `--yes` (AC1), with the `ma-atlassian` refusal (AC2)
- [x] T3 The single uv runner module and its static test (AC4) — **before** anything that spawns uv
- [x] T4 Runtime copy, `uv.toml`, Windows `--no-bin --no-registry` (AC3)
- [x] T5 Skills CLI copy and the `add` sequence, per-member `--skill` (AC5)
- [x] T6 Headless setup: list, filter to pending, temp file, `--module-answers`, delete, failure instructions (AC6)
- [x] T7 `install.json` (AC7)
- [x] T8 Block injection with the import rule and the skip report (AC8)
- [x] T9 `update` (AC9) and `status` (AC10)
- [x] T10 Idempotence and the post-install check (AC11); CI (AC12)
- [x] T11 Tracker rows, this file; commit, push `feat/39-2-install-flow`, self-review, PR

## Dev Notes

- **D1 Build the uv runner first.** AC4's static test is what makes AC3's offline environment trustworthy. If uv call sites appear before the runner exists, they will have to be found and rewritten later; T3 is ordered first for that reason.
- **D2 `UV_PYTHON_INSTALL_DIR` cannot live in `uv.toml`.** It is the one setting that must travel in the environment, which is exactly why it appears in the injected block (AC8) as well as in the installer's own calls (AC4). A design that writes it into `uv.toml` will pass a naive test and fail at skill activation.
- **D3 Scope changes which steps run where.** With `--scope global`, steps 3–4 install at user level (Skills CLI global mode) while steps 5–8 run for the project in the current directory. Expect the scope to be a parameter of the path resolution, not a branch duplicated per step.
- **D4 "Stdin closed" is load-bearing.** The Skills CLI prompts when it can. `-y` plus a closed stdin is the belt and braces; the gate observed in ma-agents' own offline install work is that a CLI which can read stdin will eventually block CI.
- **D5 The post-install check must not fail the install.** AC11 says it warns. An install that succeeded and then exits non-zero on a diagnostic is worse than one that prints a warning, because the caller cannot distinguish it from a real failure.

## Testing

- `test/install-flow-parity.test.js` — AC1 interactive vs `--yes` tree equality.
- `test/install-yes-refusal.test.js` — AC2, including the unchanged-tree assertion.
- `test/uv-runner-single-site.test.js` — AC4 static test plus its mutant.
- `test/install-add-sequence.test.js` — AC5 recorded argv, per-member `--skill` mutant.
- `test/install-headless-setup.test.js` — AC6 pending-only, temp-file deletion on both paths.
- `test/install-record.test.js` — AC7.
- `test/install-block-injection.test.js` — AC8, re-using 36.5's coexistence cases.
- `test/install-idempotent.test.js` — AC11.

## Out of scope

- Uninstall and the 3.x upgrade (39.3); the npm `files` allowlist (39.4); the GA gate (39.5).
- `bundle build` itself (39.1).
- Running migrations: the installer never runs one; it prints the instruction (FR294).

## Verification record

In progress; landing in slices, each its own PR.

| Slice | ACs | PR | State |
| --- | --- | --- | --- |
| part 1 | AC1, AC2 (answer model and the `--yes` refusal), AC3 (runtime, `uv.toml`, scope paths) | #189 | merged |
| part 2 | AC5 (module discovery, the `add` sequence), AC7 (`install.json`) | #190 | merged |
| part 3 | AC6 (headless setup), AC8 (block injection) | #192 | merged |
| part 4 | AC1 (both producers), AC9 `update`, AC10 `status`, AC11 idempotence, AC12 CI, and the CLI wiring | this PR | — |

AC4 was already satisfied by Story 36.3: `lib/runtime/uv.js` is the single uv
execution site and `test/uv-transition-resilience.test.js` enforces it. Part 3's
two `setup.py` calls go through it, which is what keeps that true.

### Part 3 evidence

- `test/install-headless-setup.test.js` — 22 cases. The two that carry AC6 are
  the temporary answers file being absent after the SUCCESS path and after the
  FAILURE path; the fake runner asserts the file exists while `setup.py` reads
  it, so the deletion cannot be passing by never writing the file at all.
- The answers file is built from the listing, never from the answers we hold: a
  `--answers` entry for a question that is not pending is reported by
  `unusedAnswers()` and never written. That is upstream's rule, read from
  `setup.py` at `bmadRef.core` — `validate_module_answers` raises both on a key
  that is not pending and on a pending question with no answer, which is why a
  question's declared `default` is a mandatory last resort rather than a
  convenience.
- `--answers` keys may now be dotted (`tickets.site`), because `setup.py`
  reports pending keys as dotted paths; part 1's strict parser would have made
  such a question unanswerable headlessly.
- `test/install-block-injection.test.js` — 17 cases, including Story 36.5's
  three-writer coexistence in both LF and CRLF, asserted on the bytes OUTSIDE
  the `ma-agents` block rather than on a whole-file comparison.

### Part 4 evidence

- `test/install-flow-parity.test.js` — 11 cases, running the whole sequence
  against a bundle fixture. AC1 is asserted as a comparison between the two
  RESULTS: a scripted wizard run and a `--yes` run with equal answers, compared
  tree for tree. A test that checked each path against its own expectation
  would stay green while the two drifted, as long as both expectations were
  updated together, which is how this class of bug survives.
- `test/install-update-status.test.js` — 10 cases. AC9's real requirement is a
  negative — `update` must never reach `npx skills update` — and a behavioural
  test cannot prove a negative about code it did not reach, so that is a static
  assertion over `lib/v7-install/`, with comments stripped first because the
  modules explain the rule in prose.
- `.github/workflows/offline-install.yml` gains `v7-install-smoke`, a two-
  platform matrix. The Linux leg installs `ma-ops` under
  `docker run --network none`; the Windows leg proves the same flow where the
  runner has no container to take the network away in. Both assert the install
  record against the project tree, that the block names
  `UV_PYTHON_INSTALL_DIR`, that `uv.toml` does NOT carry `python-install-dir`,
  and that a second install changes no file.

### Part 4 decisions and findings

- **The v7 commands sit under `v7` until the GA cutover.** FR298 gives the 4.x
  package the bare `install`, `update` and `status`. This package is still the
  3.x installer, and 3.18.x is the shipping on-prem release until Story 39.5's
  gate says otherwise. Repointing the bare commands now would take that release
  away from everyone depending on it, before its replacement had ever run
  against a real project. The cutover is one rename and belongs with the
  removal of the 3.x handlers, in 39.5. Recorded in the PRD at the Commands
  table.
- **`ma-atlassian-bind` carries no script** at `bmadRef.extensions` — the skill
  is `SKILL.md`, `bmod.toml`, `customize.toml` and `workflow.md`, nothing else.
  So AC10's bind-status line cannot be a process this installer spawns. It
  prints the instruction to ask the agent instead, which is what FR294 already
  does for migrations and what every Epic 40 skill will be. Also recorded in
  the PRD.
- **A real bug from part 2, found by AC1's test.** `runAdd` returned
  `{ argv, stdout }` with no `skills`, so `buildInstallRecord` read a field
  that was never set and `installedSkills` came out EMPTY. Story 39.3's
  uninstall reads exactly that field, so an uninstall would have removed
  nothing. Part 2's own test missed it because it built its `runs` by hand;
  this one asserts the record against what the sequence actually did.
- **Idempotence is a property of the sequence, not of its steps.**
  `installRuntime` and `copySkillsCli` each remove and rewrite their tree,
  which is right for a repair and wrong for a re-run, so the sequence decides
  whether they run at all by comparing a fingerprint of what the install would
  produce against the one the previous install recorded. The install record is
  then left untouched when nothing changed — including its timestamp, the one
  field that could not be compared — so a second install changes no file rather
  than merely no content.
