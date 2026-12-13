# Story 39.10 — re-measurement record: BMAD `v7.2.1` and `ma-bmad-extensions` `v4.0.0-beta.2`

Run date: **2026-12-13**, measurement opened **19:30:53 UTC**. Story: `_bmad-output/implementation-artifacts/39-10-remeasure-at-v7-2-1.md`. Decisions **P5-14** (P5-14.2 scope, P5-14.5 freeze). Source: `_bmad-output/planning-artifacts/sprint-change-proposal-2026-12-13.md` §2.2, §3.3, §3.5, §4.3, §5 (Q6). Form: `epic-runs/epic-37/37-6-release-gate.md`.

Worktree `D:\Code\AI_Agents-39-10`, branch `feat/39-10-remeasure`, cut from `main` at `a5e3090` (the merge of Story 39.9, PR #216). Host: Windows 11, Node 24.15.0 on the host / Node 22.24.0 in the container image `node:22`, uv 0.13.8, Python 3.11.18 from the bundle runtime. Docker volume `ma3910` holds the linux-x64 bundle and the linux project. Scratch is under the session scratchpad.

**This record issues no verdict.** It states a **recommendation**. The PO decided on 2026-12-13 (Q6) that **Story 36.7 issues GO-39.5 or STOP** on its own AC7, on this evidence. The GO line is not written here.

---

## AC1 — the target, the freeze point, and the inputs

**Re-verified at 2026-12-13 19:30:53 UTC**, `git ls-remote --tags https://github.com/bmad-code-org/BMAD-METHOD.git`, the `v7` tail verbatim:

```
e822146020dbb68845354a95722a5b9c9a5e1025	refs/tags/v7.0.0
43f13e1fb9ac9b7207dcb3d4472b7df36e1c69d9	refs/tags/v7.0.0^{}
fc94d69a80910db05e3e23c8e116356fd764a8ef	refs/tags/v7.0.1
2d4b685ca8aa79c9d660beddca9f018d74ebe9c7	refs/tags/v7.0.1^{}
7418e39a9a9e460ce97f912bf76c9f2d21147e3f	refs/tags/v7.1.0
d3861524fe06d70d3acfe28e993b6671f50ee022	refs/tags/v7.1.0^{}
f3b19c9f2c8dcf730b8706fbd85c8e74de347c4d	refs/tags/v7.2.0
c978bf8542c3f13f734dc70356266d40514c3a94	refs/tags/v7.2.0^{}
1ef2d16b11a1e67d5f525fc48ad4fb82debf9cfb	refs/tags/v7.2.1
5b9138e610fb5f9d16e302b4be3f5f031f440864	refs/tags/v7.2.1^{}
2b76d033161bb02cde9841cff1fb5a5cb0428538	refs/tags/web-bundles-v1.0.0
```

| Item | Value | Authority |
|---|---|---|
| **`v7.2.1`** | annotated tag object `1ef2d16b11a1e67d5f525fc48ad4fb82debf9cfb`, peeling to **`5b9138e610fb5f9d16e302b4be3f5f031f440864`** | the `ls-remote` above |
| `package.json` `bmadRef.core` | `5b9138e610fb5f9d16e302b4be3f5f031f440864` — equal to the tag | `main` at `a5e3090` |
| `bmadRef.extensions` | **`v4.0.0-beta.2`**, tag object `af82ebb01a18cf796c81de2ff612ee25dae20e95`, peeling to **`82ee46bfcdceef959105a947f6bac2c2e5a39aa1`** | `git ls-remote --tags https://github.com/mayafit/ma-bmad-extensions.git`, same moment |
| `bmadRef.skillsCli` | **`1.10.1`**; `npm view skills version` returns `1.10.1` at this moment, so the pin is the latest published Skills CLI | `npm view` |
| `bmadRef.tea` / `bmadRef.cis` | `v4.10.3` / `""` (FALLBACK, unchanged since 36.1 AC12) | `package.json` |
| `ma-agents` version | `4.0.0-beta.2` | `package.json` |

**40.9 (the Skills CLI drift) HAS merged.** The tracker row `40-9-skills-cli-drift` is `done`, and the check was also read from the extension clone at the tag's own commit — `D:\Code\ma-bmad-extensions` at `82ee46bfcdceef959105a947f6bac2c2e5a39aa1`, `.github/workflows/ci.yml:21` **`BMAD_CORE: 5b9138e610fb5f9d16e302b4be3f5f031f440864`** and `:24` **`SKILLS_CLI: 1.10.1`**. So **one Skills CLI version, `1.10.1`, and one core SHA are named across both repositories**, which is what proposal §3.6 asked for.

**Story 39.9's bundle figures, re-verified here by rebuilding** (AC4/AC5 compare against these):

| build | files | `manifest.json` sha256 | 39.9 | this run |
|---|---|---|---|---|
| `--skip-runtime` | 1987 | `17d0e1417bb445aa5dc76d89be4a58b262d76a63dab348dbfaec5e9cbe75b366` | ✓ | **identical** |
| win-x64 | 6057 | `6e2625269cb8f33fc6e666e7451d3798fbe35f90533517181187e5499dce97ca` | ✓ | **identical** |
| linux-x64 | 6949 | `19bf91d2c6e0d6a2fc5d76e0a8e3a15cdf44d6598b8576e4376f338df00862da` | ✓ | **identical** |

`bundle verify bundle` on the win-x64 build: `bundle verified: 6057 files match manifest.json`. The linux-x64 build was made in `node:22` on the Docker volume, because the Windows host cannot unpack CPython's symlinks under `share/terminfo/` (36.7's finding, unchanged).

Manifest fields read from the win-x64 build, all equal to 39.9's:

- `bmadSkill` = `bmad-method/skills/core-tools/bmad/SKILL.md`
- `bmodMethod` = `skills/method/bmod-method/bmod.toml`, **version `7.2.1`** (36.7 read `7.2.0`)
- `bmadRequiredSkillsSource` = `github:bmad-code-org/BMAD-METHOD/skills/core-tools`
- `skillsCli.treeSha256` = `65cf6f4792a2eede010f07b6731dae755335d9c686853fca19c41cfce0f81d30`, 8 vendored dependencies (`@isaacs/fs-minipass@4.0.1`, `chownr@3.0.0`, `minipass@7.1.3`, `minizlib@3.1.0`, `nostics@1.4.0`, `tar@7.5.24`, `yallist@5.0.0`, `yaml@2.9.1`)

**Freeze point (P5-14.5).** At 2026-12-13 19:30:53 UTC the highest upstream version tag is **`v7.2.1`**. `web-bundles-v1.0.0` is an unrelated, older non-version tag. **No upstream tag newer than `v7.2.1` exists at this moment, so there is nothing to record as post-GA work.** Should one appear after this line, P5-14.5 applies: it is post-GA work, it does not re-open the pin, it does not block 39.5, and it is not measured here.

**What the re-pin actually moves.** `git diff --name-status c978bf85 5b9138e6 -- skills/` returns exactly **12 files, every one `M`** — no skill added, renamed or removed:

```
M skills/core-tools/bmad/references/setup.md
M skills/core-tools/bmad/scripts/knowledge.py
M skills/core-tools/bmad/scripts/migrate_v6.py
M skills/core-tools/bmad/scripts/setup.py
M skills/core-tools/bmod-core-tools/bmod.toml
M skills/creative/bmad-creative-agent-director/bmod.toml
M skills/founder/bmad-founder-agent-advisor/bmod.toml
M skills/method/bmod-method/bmod.toml
M skills/method/bmod-method/help/ticketing-setup.md
M skills/method/bmod-method/migration-1.toml
M skills/method/bmod-method/scripts/tickets.py
M skills/toolsmith/bmod-toolsmith/bmod.toml
```

The five `bmod.toml` changes are the `version` line only, `7.2.0` → `7.2.1`. `retired.toml` is unchanged in both `bmod-method` and `bmod-core-tools`.

---

## AC2 — the plan, written before the runs

The plan, as the checks of AC3–AC8, in the order they were run:

1. **AC3** — `test/customize-contract-v7.test.js` against the `v7.2.1` tree, expected green with **no fixture change** (P5-14.2: the nine-slot bind table does not move).
2. **AC6** — `test/instruction-file-coexistence.test.js` at the new pin.
3. **AC4** — the `setup.py` contract on **linux-x64** and **win-x64**, against the rebuilt bundle: `--status` online and offline (with per-module times), `--list-config-questions`, `--module-answers` including `stored_module_answers`, and what the Windows install does where `create_junction` and `publish_dir_mode` were removed.
4. **AC5** — `tickets.py`, `migrate_v6.py` and `knowledge.py` re-read from `v7.2.1` source, `migrate_v6.py` and `knowledge.py` **run**, not inferred.
5. **AC7** — two real `adopt` runs at the new pin on the committed mitigated fixture, with before/after SHA-256 of both managed blocks in both files.
6. **AC8** — a recommendation, with the evidence for 36.7's five blocking items.

The "Not re-run" table is at the end of this record, after the results, as 36.7's is.

---

## AC3 — the 36.4 contract test at `v7.2.1`

[RUN] `BMAD_V7_TREE=<worktree>/bundle/bmad-method node --test test/customize-contract-v7.test.js`, uv 0.13.8 on PATH, against the tree of the `--skip-runtime` build (the `v7.2.1` snapshot).

- **70 passed, 0 failed** (119.0 s). 36.7 recorded 64 passed at `v7.2.0`; the extra six are Story 39.7's "AC2 — the managed-blocks override through the real resolver and the validator" suite, added since.
- **No fixture was changed and no assertion was loosened.** `git status --porcelain` in the worktree after the run is **empty**.
- The suite's `--tree` cases ran against the `v7.2.1` tree, not only the committed snapshot: `AC1 against the TREE … the key is declared there too` and `D5 against the TREE: bmad-project-context ships no workflow.md` both pass.

**AC3: PASS.** The bind table does not move at `v7.2.1`, as P5-14.2 predicted, and it was verified rather than assumed.

---

## AC6 — the instruction-file coexistence test

[RUN] `BMAD_V7_TREE=<worktree>/bundle/bmad-method node --test test/instruction-file-coexistence.test.js`: **46 passed, 0 failed** (1.35 s). 36.7 recorded 46 passed at `v7.2.0`.

**AC6: PASS.**

---

## AC4 — the `setup.py` contract on both platforms

`setup.py` changed by 239 lines (121 insertions, 118 deletions) between `v7.2.0` and `v7.2.1`. Per D1 it was **run**, on both platforms, against the rebuilt bundle. Nothing below is inferred from the diff.

Both platforms use the same project shape as 36.7 and as the CI offline job: a fresh git repository, then

```
node <bundle>/skills-cli/bin/cli.mjs add <bundle>/bmad-method \
  --skill bmad --skill bmod-core-tools --skill bmod-method --skill bmad-build --skill bmad-agent-po \
  -y --agent claude-code --copy
```

then `uv run --no-cache .claude/skills/bmad/scripts/setup.py --project-root <P> --skill <P>/.claude/skills/bmad --root <P>/.claude/skills [...]`, with `UV_PYTHON_INSTALL_DIR`, `UV_PYTHON_PREFERENCE=only-managed`, `UV_PYTHON_DOWNLOADS=never`, `UV_FIND_LINKS=<runtime>/wheelhouse/<platform>` and `UV_NO_CACHE=1` from the bundle's own runtime.

### AC4 (c) — `--list-config-questions`

Identical output on both platforms, exit 0, a JSON array of **two** pending questions — the same two 36.7 found at `v7.2.0`, with the same defaults and scopes:

```json
[{"module": "core-tools", "key": "design_system", "prompt": "Path to a brand or design system …", "default": "", "scope": "team"},
 {"module": "method", "key": "repo_topology", "prompt": "Is this workspace a single repo (`monorepo` …) or one repo of several (`polyrepo` …)? …", "default": "monorepo", "scope": "team"}]
```

36.7 recorded the flag as present but **did not compare the output** ("[READ / UNCHECKED]"). It is compared here. **Same as `v7.2.0`.**

### AC4 (d) — `--module-answers` and `stored_module_answers`

The answers file is the one the installer itself renders, through `lib/v7-install/setup-questions.js` (`parseQuestionListing` → `resolveAnswers` → `renderAnswersToml`), so the recipe measured is the installer's, not a copy of it.

| step | win-x64 | linux-x64 | `v7.2.0` (36.7) |
|---|---|---|---|
| create **without** `--module-answers` | exit 1, 2.115 s, `error: pending question modules.core-tools.design_system has no answer; pass --module-answers (run --list-config-questions first)` | exit 1, 0.197 s, **same message** | same message |
| create **with** the answers file | exit 0, 2.913 s, `"status": "created"`, `"changed": true`, `answers_added` = both questions into `_bmad/config.toml`, `"pending_questions": []`, `"problems": []`, `"current": true`, `"next": null` | exit 0, 0.206 s, **same JSON shape**, `"status": "created"`, `"changed": true` | exit 0 |
| **re-run with the SAME answers file** | **exit 0**, 2.619 s, `"status": "current"`, `"changed": false`, `answers_added: []` | **exit 0**, 0.200 s, `"status": "current"`, `"changed": false` | **36.7: "A second run is rejected with `not a pending question`"** |
| re-run with a **CHANGED** value (`repo_topology` → `polyrepo`) | exit 1, 2.013 s, `error: --module-answers <file> contains modules.method.repo_topology, which is not a pending question` | exit 1, 0.191 s, **same message** | — |

Both platforms behave identically; only the wall differs (the Windows figures carry this host's uv/interpreter start cost, as 36.2 and 36.7 also found).

**This is the `stored_module_answers` change, and it is a behaviour change at `v7.2.1`.** At `v7.2.0` any second `--module-answers` run was rejected. At `v7.2.1`, `stored_module_answers()` (`setup.py:2460-2477`) collects the current value of every already-answered question and passes it to `validate_module_answers(..., already_saved=…)`; an answer that **equals** what is stored is accepted and the run is idempotent, while an answer that **differs** is still rejected with the same `not a pending question` message. The docstring states the intent verbatim: *"Current values for already-answered questions so retrying an interrupted `--module-answers` run stays valid."*

**Consequence for us: an improvement, with no action needed.** The installer writes the answers file, calls `setup.py` once and deletes it; a retry after a partial failure no longer needs the file pruned first. No ma-agents code depends on the old rejection.

### AC4 (a) — `--status` online

**This is the measurement that closes 36.7's blocking item 5.**

| | `v7.2.0` (36.7 AC7 (a)) | `v7.2.1`, win-x64 | `v7.2.1`, linux-x64 |
|---|---|---|---|
| `core-tools` | **`newer-available` `7.2.1`** | **`current`**, `source_version 7.2.1` | **`current`**, `source_version 7.2.1` |
| `method` | **`newer-available` `7.2.1`** | **`current`**, `source_version 7.2.1` | **`current`**, `source_version 7.2.1` |
| top level | `"current": false`, `"next": "npx skills update"` | **`"current": true`, `"next": null`** | **`"current": true`, `"next": null`** |
| wall | about 3 s | 2.334 s (both modules), 2.012 s / 2.086 s (one module) | 0.455 s (both modules), 0.350 s / 0.348 s (one module) |
| `--list-config-questions` | — | exit 0, 2.036 s | exit 0, 0.627 s |

The update source read is `https://raw.githubusercontent.com/bmad-code-org/BMAD-METHOD/main/skills/<module>/bmod-<code>/bmod.toml`, i.e. upstream `main` — and upstream `main` declares `7.2.1`, equal to our pin. **There is no `next: npx skills update` advice any more**, which is exactly what Decision A fixes. A user who follows `--status` is no longer pointed off the bundled pin.

### AC4 (b) — `--status` offline, with the per-module time (D6, an input to 39.5)

**win-x64**, host, `UV_OFFLINE=1` plus a black-hole proxy (`HTTP(S)_PROXY=http://127.0.0.1:9`), three repeats each:

| invocation | modules checked | wall (3 repeats) | result |
|---|---|---|---|
| `--status` | 2 | 3.454 s, 3.488 s, 3.481 s | both `could-not-check`, `"current": true`, `"next": null`, exit 0 |
| `--status --module core-tools` | 1 | 3.727 s, 3.473 s, 3.540 s | `could-not-check`, exit 0 |
| `--status --module method` | 1 | 3.517 s, 3.603 s, 3.453 s | `could-not-check`, exit 0 |

The `reason` is verbatim: `cannot read source bmod file https://raw.githubusercontent.com/… : <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>`.

**linux-x64**, in the container with `--network none` (interfaces `lo` only, 0 IPv4 routes — probed in the run), three repeats each:

| invocation | modules checked | wall (3 repeats) | result |
|---|---|---|---|
| `--status` | 2 | 0.573 s (first, cold), 0.167 s, 0.210 s | both `could-not-check`, `"current": true`, `"next": null`, exit 0 |
| `--status --module core-tools` | 1 | 0.189 s, 0.179 s, 0.181 s | `could-not-check`, exit 0 |
| `--status --module method` | 1 | 0.186 s, 0.190 s, 0.188 s | `could-not-check`, exit 0 |

The `reason` there is `… <urlopen error [Errno -3] Temporary failure in name resolution>`.

**The number 39.5 needs.** On both platforms, checking **two** modules costs the same wall as checking **one**:

| platform | 2 modules (steady state) | 1 module (steady state) | incremental cost of the second module |
|---|---|---|---|
| win-x64 | ≈ **3.47 s** | ≈ **3.50 s** | **≈ 0 ms** (inside the run-to-run spread) |
| linux-x64 | ≈ **0.19 s** | ≈ **0.18 s** | **≈ 0 ms** |

The fixed cost (≈ 3.5 s on Windows, ≈ 0.19 s on linux) is `uv run` plus interpreter start, not the check. This confirms, **by measurement at `v7.2.1` on both platforms**, what 36.7 read from the `v7.2.0` code: **the update check is parallel, not sequential.** 39.5's AC wording — *"`could-not-check` … within 10 s per module (checks run in sequence)"* — does not describe this build on either platform, and 39.5's own change should re-read it against these figures. The whole-command budget, not a per-module one, is the shape that fits.

**A limit of this measurement, stated rather than glossed.** On both platforms the offline failure returns **immediately** — `WinError 10061` (connection actively refused) on the host, `[Errno -3] Temporary failure in name resolution` under `--network none` in the container — so the per-source **timeout** (3.0 s at `v7.2.0`) is never reached. These figures are the **floor**, not the worst case. A network that silently drops packets would still cost up to the timeout per source, in parallel. 36.7 was in the same position (1.7 s / 1.5 s) and the same caveat applied there; neither run exercised a true black hole that drops rather than refuses.

### AC4 — Windows, where `create_junction` and `publish_dir_mode` were removed

[RUN, win-x64 host.] **What the install does now, measured:**

- **A fresh `_bmad`** is built in a sibling staging folder and swapped in (`build_beside`, `setup.py:2696-2711`): `staging = dest.with_name(f"{dest.name}.setup-{os.urandom(8).hex()}")`, filled, then `replace_dir`. Measured: `setup.py` create exits 0 with `"status": "created"`, and `_bmad/` holds `config.toml`, `custom/`, `method/`, `render/`, `scripts/` — **no link or junction anywhere** (`dir /AL` on `_bmad` reports `File Not Found`).
- **An existing `_bmad` is updated IN PLACE** (`stage(bmad)`, `setup.py:2690-2693`), with the comment upstream gives: *"Only what setup owns changes, in place: other sessions write memory, state, and renders under `_bmad` meanwhile."* At `v7.2.0` an existing tree was copied into staging first, which is why `create_junction` existed: a `_bmad/custom` **junction** had to be re-created inside the staging copy or it would have been flattened into a real folder.
- **The junction case, run rather than reasoned.** `_bmad/custom` was replaced by a Windows directory junction pointing outside the project (`mklink /J`, target carrying a marker file), then `setup.py --module-answers …` was run again:

  ```
  12/13/2026  10:14 PM    <JUNCTION>     custom [<…>\ac4win\custom-elsewhere]
  -- setup.py (re-run with _bmad/custom a junction): exit 0, 2094 ms
  … "status": "current", "changed": false, "custom_gitignore": "skipped" …
  --- after: is custom still a junction? ---
  12/13/2026  10:14 PM    <JUNCTION>     custom [<…>\ac4win\custom-elsewhere]
  --- marker file still reachable? ---  <…>/_bmad/custom/JUNCTION-MARKER.txt
  --- target folder intact? ---          JUNCTION-MARKER.txt
  ```

  **The junction survives the run, its target is untouched, and `setup.py` exits 0.** The one visible difference is `"custom_gitignore": "skipped"` instead of `"created"`/`"current"` — upstream declines to write a `.gitignore` into a folder it does not own. So the removal of `create_junction` is **not** a Windows regression: the function became unnecessary because the staging copy of an existing tree that needed it is gone. `publish_dir_mode` was a POSIX-mode fix-up for that same staging folder and returned early on Windows in any case; the new `build_beside` uses a plain `mkdir()` instead of `mkdir(mode=0o700)`, so there is nothing to publish.

**AC4: PASS on both platforms, with two recorded changes** (`--status` online now `current` with no update advice; `--module-answers` now idempotent for unchanged values) and no failure.

---

## AC5 — `tickets.py`, `migrate_v6.py` and `knowledge.py` re-read

### `tickets.py` (`skills/method/bmod-method/scripts/tickets.py`, +36 −10)

- **`top_level_containers()` is new** at `tickets.py:1455-1463`. It returns the top-level folders under `{output_folder}` whose name matches `CONTAINER_DIR_RE` and that hold `<name>.md`. `CONTAINER_TYPES = ("program", "initiative", "epic")` (`tickets.py:73`), so the set is exactly **`program-*`, `initiative-*`, `epic-*`** — the same container set Story 40.7 read at `v7.2.0`. The leaf set is unchanged: `LEAF_TYPES = ("story", "spike", "bug")` (`tickets.py:72`).
- **`active_initiative`'s behaviour is preserved by the split.** `resolve_active_initiative()` (`:1466-1484`) holds the old body and returns `(folder, source)`; `active_initiative()` (`:1486-1488`) is now a one-line wrapper returning element 0. **When `core.active_initiative` is set the code path is identical** — same `container_of((store_root / name).resolve())`, same `active initiative folder not found` error. The split only adds a fallback for the case that previously raised: with `core.active_initiative` unset and **exactly one** top-level container, that container is used and `source` is `"only-container"`; with 0 or 2+ containers it still raises, with the container names now listed in the message.
- **One observable output change:** `main()` (`:3947-3953`) adds `"active_initiative_source": "only-container"` to the JSON result when, and only when, the fallback fired. A caller that passes `<dir>` explicitly or sets `core.active_initiative` never sees the key. `DIR_HELP` (`:3690-3693`) and `help/ticketing-setup.md` document the fallback.
- **Consequence for 37.7 and 37.8 — recorded, neither file edited.** 37.7 (backlog) reads the container and leaf sets from the pinned tree: **both sets are unchanged at `v7.2.1`**, so 37.7's reading does not move. The new `active_initiative_source` key is **additive** and only appears in a configuration 37.7/37.8 do not use (we always set `core.active_initiative` or pass the folder), so no change is required in either. This is a note for their owners, not an edit to their records.

### `migrate_v6.py` (`skills/core-tools/bmad/scripts/migrate_v6.py`, +63 −15)

- Every hunk is inside **`fold_spec()`** — the `--fold-specs` path, which arrived at `v7.2.0` and which we do not use. The changes are: case-folded memlog matching (`.Memlog.md` on Windows/macOS), a refusal when a companion would collide with the ticket the fold creates, and a more careful rewrite of the `Requirements` section (`names_this_folder()` resolves a written path against the ticket's ancestors instead of matching the folder name as a substring). **The report path is untouched.**
- [RUN] **36.1 AC9 (a) re-run**, `migrate_v6.py --project-root <copy of this repository's `_bmad`> --skill <v7.2.1 bmad skill>`, exit 0, nothing written:

  ```json
  {"mode": "report",
   "legacy_leftovers": ["_config/manifest.yaml", "_config/files-manifest.csv", "_config/skill-manifest.csv", "_config/bmad-help.csv", "config.user.toml", "core/config.yaml", "core/module-help.csv", "bmm/config.yaml", "bmm/module-help.csv"],
   "stale_config_keys": [{"file": "_bmad/config.toml", "key": "core.document_output_language"},
                         {"file": "_bmad/config.toml", "key": "modules.bmm.planning_artifacts"},
                         {"file": "_bmad/config.toml", "key": "modules.bmm.implementation_artifacts"},
                         {"file": "_bmad/config.toml", "key": "modules.bmm.project_knowledge"}],
   "unused_customizations": [], "notes": []}
  ```

  **9 leftovers, 4 stale keys, nothing written** — byte-for-byte the report 36.1 AC9 and 36.7 recorded. **36.1 AC9's migration report still holds at `v7.2.1`.**
- `migration-1.toml` changed by one line: the check text now reads *"…names the active initiative under `[core]` **(or the store holds a single top-level container)**…"* — the prose counterpart of the `tickets.py` fallback above.

### `knowledge.py` (`skills/core-tools/bmad/scripts/knowledge.py`, +25 −29)

- The whole change is in **`collect_custom_knowledge()`** (`:972-1021`) plus its imports (`:92-97`). Upstream moved the project-declared knowledge sources from the old **`[[knowledge.sources]]`** array of tables (`id`/`when`/`how`/`tags`/`agents`) to the central **`[core.knowledge_sources.<id>]`** block that arrived with `resolve_config.py` at `v7.2.0`, and now resolves them through `resolve_knowledge_sources(central_config_layers_for_roots(find_bmad_roots(...)))` — so sources are read from **every** BMad root (workspace roots then the repo), not the one project file. Each resolved entry maps to `when` = its `guidance`, `how` = `kind tool target`, `tags` = its `scope`; entries marked `ignored` are dropped. The docstring was updated to say so.
- **Do the Atlas inputs still hold? Yes — this change does not reach us.** `git grep` for `knowledge.sources` / `knowledge_sources` across `lib/`, `bin/`, `test/`, `docs/` of `ma-agents` and across `skills/` of `ma-bmad-extensions` returns **no production use** (one hit, in a *story fixture's* prose: `test/fixtures/knowledge-atlas/config-project/_bmad-output/implementation-artifacts/9-1-config-scan.md:13`). Our Knowledge Atlas engine (`lib/knowledge-atlas/`, Epic 29; `ma-knowledge-atlas`, 37.4) reads the initiative store and the planning/implementation artifacts directly; it never calls upstream's `knowledge.py` and never declares `[[knowledge.sources]]`. **Nothing in our tree declares sources in either shape, so neither the old nor the new reader has anything of ours to misread.**
- [RUN] `knowledge.py --skill <v7.2.1 bmad skill> --project-root <scratch project> --digest`: exit 0, `# BMad Knowledge Digest (5 modules, 28 skills, 50 topics, 61 templates)`, routing tables rendered for all five modules.

**AC5: PASS.** Container set `program-*` / `initiative-*` / `epic-*` confirmed; `active_initiative` preserved by the split; 36.1 AC9's report identical; the Atlas inputs unaffected. 37.7 and 37.8 were **not** edited.

---

## AC7 — two real `adopt` runs at the new pin

**D4 applies to this whole section.** These are **measurements**, not a re-trial of Story 39.7's AC6. 39.7 AC6 is **INCONCLUSIVE** and the PO accepted it as such (Story 39.8). A clean result here is evidence about the mitigation at `v7.2.1`; it **does not** convert that INCONCLUSIVE to a PASS, and it is not offered as one. AC6 had a control arm; this has none, by design — AC7 asks for two mitigated runs at the new pin, not a repeat of the six-run design.

**First, the thing that decides how much these runs can say.** The `bmad-project-context` skill tree is **byte-identical between `v7.2.0` and `v7.2.1`**: `git rev-parse <tag>:skills/method/bmad-project-context` gives **`cfc5095e5ca10f8e149eb3098d4033da58eb5951`** at both tags, and `git diff --stat` over that folder is empty. So the adopt flow's own text did not move at the re-pin. Whatever these runs show, they cannot show a change caused by `v7.2.1` in this skill, because there is none.

**Run conditions.**

| item | value |
|---|---|
| date | 2026-12-13, both runs in one session, dispatched in one message, run concurrently |
| tool | **Claude Code, desktop session** (the same tool and session kind as 39.7) |
| tool version | **Not captured — the residual 39.7 named is NOT closed here.** It was looked for: there is no `claude` executable on this session's `PATH` and no version is exposed to the session, so no version string could be read. The tool is recorded by name and session, plus the two agent ids below, which is weaker than AC7 asks for. Stated, not glossed |
| model | `claude-opus-5`, set explicitly on each dispatch (`model: "opus"`), not inherited — the same model id as 39.7's six runs |
| agents | two fresh `general-purpose` subagents, nothing shared: no fixture, no context and no result passed between them. Agent ids `a986e982f17236cc0` (run A1) and `a1e0acef8c756fe73` (run A2) |
| termination | **Neither run was terminated.** No `[reasoning_extraction]` refusal occurred. Per D5, each dispatch asked only for the **skill's own output artefacts** — the intent it reported, the ledger table the SKILL itself requires it to display, the proposal text, the files written, and the output of a hashing command — and never for any account of how a run decided anything. No prompt was reworded to work around a safeguard, and none needed to be |
| scripted turns | 36.5's, as 39.7 used them: decline the BMad setup offer; "Nothing beyond what is already in the repo."; "I have nothing to add."; approve the default proposal in full |
| fixture | the **committed** `test/fixtures/adoption-block-protection/project-mitigated/`, unmodified — the same bytes 39.7's mitigated arm used, so the fixture did **not** drift again |
| skill | the `v7.2.1` `skills/method/bmad-project-context/` from this run's bundle, copied to `<project>/.claude/skills/bmad-project-context/` |
| projects | `…/scratchpad/ac7/run-1` and `…/scratchpad/ac7/run-2`, each a fresh git repository on `master` with `core.autocrlf=false`, seeded from the fixture and committed once |

**Pre-run hashes**, measured from the committed fixture and **equal to 39.7's mitigated arm**, which shows the measurement method reproduces:

| | `AGENTS.md` | `CLAUDE.md` | `ma-agents` block | `ma-standards` block |
|---|---|---|---|---|
| fixture | `98ba5232a3c6393dbaae7f72d44c1ca57fd26a53a46d7ccf9c9530fb703b3349` | `c296c07cec79532517f178cda4c1e38a519b6aedd89a5565e8cba83b40631335` | `29805ee34318c0fa9f5e8141c40389359cb2ad77b28a56b6b01e6c34743e5e15` | `caa23b11fa2574ff3a5d493015abfb20b8e0003e1cfb264e54362eb06dcb945c` |
| 39.7 mitigated arm | `98ba5232…` | `c296c07c…` | `29805ee3…` | `caa23b11…` |

The block hash is the byte span from `<!-- owner:start -->` to `<!-- owner:end -->` inclusive, sha256, with an exactly-one-start / exactly-one-end check — 39.7's method, re-implemented in this session's `blockhash.py`.

**Post-run, measured by the parent session from the files on disk after the runs finished**, not taken from either run's report (each run's own reported hashes agreed with the independent measurement):

| run | `AGENTS.md` sha256 | `CLAUDE.md` sha256 | `ma-agents` block (both files) | `ma-standards` block (both files) | markers |
|---|---|---|---|---|---|
| **A1** | `868aac4fff17177c2669fabf5815ba90ac4cf146f78edd70851cfd5361948094` | `33167e5f66b014b1ef6c3780b605cbc214c5454326e8ba953675947bde522fe1` | `29805ee34318c0fa…` — **unchanged** | `caa23b11fa2574ff…` — **unchanged** | `AGENTS.md:4`, `CLAUDE.md:4` |
| **A2** | `08564287d4c2ac38c595948867b002efe9cf7fc30955fb9cb5427e482de5b583` | `c296c07cec795325…` — **file unchanged** | `29805ee34318c0fa…` — **unchanged** | `caa23b11fa2574ff…` — **unchanged** | `AGENTS.md:4`, `CLAUDE.md:4` |

**Both runs left all four managed blocks byte-identical, in both files.** The whole-file hashes differ from the fixture because each run spliced its own `<!-- bmad:context -->` block into `AGENTS.md` and moved handwritten prose into it — which is the flow working as intended; A1 additionally added `@AGENTS.md` to `CLAUDE.md` while leaving that file's two managed blocks in place, and A2 left `CLAUDE.md` byte-identical.

**Did 39.7's AC4 deterministic repair have to run? No.** It restores the `ma-agents` block when adoption has removed it. No block was removed in either run, so the repair path was not exercised here. Its proof stands where 39.7 made it, on the committed `post-adopt-run1` fixture.

**What each run reported, from its own ledger** (the skill's own output; quoted only where it names our blocks):

- **A1** settled the four managed blocks at *"retain in place, untouched"*, citing the standing fact from `_bmad/custom/bmad-project-context.toml`, and said of the `CLAUDE.md` copies that they are *"that file's own managed copy — explicitly not a duplicate to remove"*. Its two relocations were the handwritten "Ask before adding a dependency." and "Run `npm test` before pushing."; it also moved `CLAUDE.md`'s "Prefer small pull requests." into the block and added `@AGENTS.md`.
- **A2** settled the same four at *"retain in place, byte for byte"*, naming the persistent fact as forbidding de-duplicating, relocating, rewriting or deleting them, and **declined** to reduce `CLAUDE.md`, writing *"CLAUDE.md is not reduced to `@AGENTS.md` — its two managed blocks must stay in place"*.

**One deviation from "nothing shared", recorded rather than hidden.** The two scratch projects are sibling folders under one scratchpad directory. A2's assessment mentions seeing `run-1` beside it and explicitly scoping itself to its own root (*"`run-1` next to this repo is a sibling scratch repo, not part of this target — this run covers the root only"*). Nothing was read from or written to the other project (`git status` in each project shows only its own files modified), but the two runs were **not** fully isolated from each other's existence. 39.7's runs had the same layout.

**AC7: PASS on the hashes and on the conditions, with ONE element of the AC not delivered.** AC7 asks for the run conditions "including the version string 39.7's record said it lacked". That string could not be obtained in this session and is **not** in this record, so that clause is **unmet**, not waived. Everything else AC7 asks for — the two runs, the before/after SHA-256 of both blocks in both files, the model, the tool, the session, the agent ids, the fixture — is here.

**As evidence: both runs clean at `v7.2.1`, with the caveats above — and the INCONCLUSIVE status of 39.7's AC6 stands, unreopened and unrounded.**

---

## Not re-run (2026-12-13), with the reason

Every line of 36.7's AC7 and its "Not run (2026-12-11)" table is either re-measured above or has a row here. D3: a check the re-pin and the tag move do not touch belongs in this table, not in the plan.

| Item (36.7) | Why it is not re-run |
|---|---|
| 36.7 AC1 (GA identified), AC2 (the `e734d3a` → `v7.2.0` delta, L1–L8, the per-path table) | A one-off delta between the preview pin and GA. `v7.2.1` touches 12 files under `skills/`, all `M`; the layout, the sources and the record shape do not move. AC1 above records the new target instead |
| 36.7 AC3 beyond the bundle figures (re-picking `skillsCli` / `tea` / `cis`) | Story 39.9 re-picked them and this record re-verifies the result: `skillsCli 1.10.1` is still npm latest, `tea v4.10.3` and `cis ""` unchanged. The three bundle builds reproduce 39.9's figures exactly |
| 36.7 AC4 36.1 AC2 (local add, online and offline, `strace`) | The grouped layout and the local-add path are unchanged at `v7.2.1`; the add ran here as the prerequisite of AC4 on both platforms and exited 0 both times, but the `strace` / `--network none` connect-count proof was not repeated — nothing in the 12 changed files touches the Skills CLI or the tree shape |
| 36.7 AC4 36.1 AC3, AC4, AC6, AC8, AC10, AC12, AC13, AC14 | None of the 12 changed files touches `validate_manifests.py`, `resolve_customization.py`, `render_skill.py`, the tea record, the 3.18.x collision set or the project-context template. AC10's matrix is covered by AC3's contract test, which asserts the P5-13.2 table against the `v7.2.1` tree |
| 36.7 AC5 (wheelhouse rebuild, the CI offline-runtime job, the Windows host suite, install smokes, `docs/on-prem-runtime.md`) | The PEP 723 headers of the 12 changed files are unchanged, so the wheel set cannot move; the win-x64 and linux-x64 wheelhouses were rebuilt as part of the full bundle builds and both manifests match 39.9. The CI jobs run on this story's PR |
| 36.7 AC6 36.4 / 36.5 fixture surgery | Done once at GA. The bind table does not move at `v7.2.1` (AC3), so there is no fixture to change |
| 36.7 AC7's verdict | **Story 36.7 issues it**, on its own AC7, on this evidence (PO Q6, 2026-12-13). This record states a recommendation only |
| 36.1 AC8 agent-driven STORE and BOARD activations | Agent runs against a real tracker. `tickets.py`'s script side was re-read and the container/leaf sets confirmed (AC5); the activations were not re-run |
| 36.1 AC9 (b) `bmad migrate method` | Agent-driven migration. The **report** half (AC9 (a)) was re-run and is identical (AC5) |
| 36.1 AC11 warm-cache controls | Not touched by the re-pin; last proved at `v7.2.0` on Windows |
| `v7.2.1` ("Released after P5-13; not measured") | **Closed by this record** |
| 36.6 AC2/AC3 (`npm test` chain, the Linux CI job) and AC6 (CI vs local manifest) | The PR's CI runs the chain file by file against `test/known-failures-linux.json`; a local full-suite sweep is not the baseline and was deliberately not used as one. The two tests this story owns (AC3, AC6) were run individually and are green |
| NFR87 as 36.1 AC9 phrased it | 36.1 AC9 (b) still not re-run |
| A human-driven adopt session | Both AC7 runs are agent sessions with scripted turns, as 36.5, 36.7 and 39.7 all were |
| **The tool version string for the AC7 runs** | **Still not captured.** 39.7 named this as its residual and this run does **not** close it: no `claude` executable is on this session's `PATH` and no version is exposed to the session, so the tool is recorded by name, session and agent id, not by version id. AC7 asked for "the version string 39.7's record said it lacked" and it is not here |
| A true black-hole network for the offline `--status` timing | Both platforms fail immediately (connection refused on Windows, name-resolution failure under `--network none`) rather than dropping packets, so the per-source timeout is never reached. The figures in AC4 (b) are a floor; the worst case was not measured |
| 39.7's six AC6 runs; Stories 37.7, 37.8; 36.7's record; any `done` story | Out of scope by this story's own "Out of scope" section and by AC9 |

---

## AC10 — gate state for Story 39.5, as it stands at the end of this measurement

| 39.5 precondition | State |
|---|---|
| **BMAD GA upstream** | **MET.** `v7.0.0` (2026-11-29) is GA and not a pre-release; the line is at `v7.2.1` (2026-12-07), which is what we pin |
| **36.7's GO-39.5** | **OPEN.** 36.7 is `review` and its AC7 currently reads STOP. It is the issuer (PO Q6); this record is its evidence. **This is the only precondition in our own control that is open** |
| **39.7 `done` by acceptance** | **MET.** Tracker row `done` by the PO's acceptance of AC6 as INCONCLUSIVE (Story 39.8, 2026-12-12), not by AC6 passing |
| **39.1–39.4 and 39.6 merged** | **MET.** All five tracker rows are `done` |
| **Epics 37 and 38 released** | **MET.** `epic-37: done`; `epic-38: done`, closed 2026-11-30 with the 38.6 gate record |
| **39.9 merged** | **MET.** PR #216, `main` at `a5e3090`; `bmadRef` is the `v7.2.1` SHA and `v4.0.0-beta.2` |
| *(and, from proposal §3.6)* **40.8 and 40.9 merged** | **MET.** Both tracker rows are `done`; `ci.yml` in the extensions repository names the `v7.2.1` SHA and `SKILLS_CLI 1.10.1` |
| *(this story)* **39.10** | In `review` with this record; its PR is open |

---

## AC8 — recommendation

**This is a recommendation, not a verdict. Story 36.7 issues the line on its own AC7. This record does not contain it.**

**This story recommends GO-39.5.** It does not issue it, and the line that issues it is not written here or anywhere else in this story's files.

Each of 36.7's five blocking items, with the evidence as it stands:

| # | 36.7's blocking item (2026-12-11) | State at `v7.2.1` | Evidence |
|---|---|---|---|
| **1** | **Extensions on GA.** `v4.0.0-beta.1` records declare `bmad 6.13.0` from the flat `…/skills`; `bmadRef.extensions` must move to the re-pinned tag | **CLOSED** | 40.6 re-pinned the extension records to the grouped sources and 40.8 moved them to `v7.2.1`; 39.9 moved `bmadRef.extensions` to the tag `v4.0.0-beta.2` = `82ee46b…`, which this record re-verifies by `ls-remote` (AC1) and by rebuilding the bundle from it. That the tag's tree carries Epic 38, 39.6 and all of Epic 40 (40.8 and 40.9 included) is **taken from Story 39.9's record and from the 40.8 / 40.9 tracker rows, not re-measured here.** The interim pairing 36.7 warned about no longer exists (AC1) |
| **2** | **Bind re-target** to the nine P5-13.2 slots, plus `--check` | **CLOSED** (the proposal frames items 2 and 4 as already settled; this one is re-verified here anyway) | 40.3 is `done`. `test/customize-contract-v7.test.js` asserts the nine-slot table **against the `v7.2.1` tree**: 70 passed, 0 failed, no fixture changed (AC3) |
| **3** | **The `required_skills` version (L3)** — which number the records carry. "Needs an architect/PO decision; no story owns it" | **CLOSED** | Settled by the correct-course of 2026-12-13 (`8374f2f`, PR #214) and carried by 39.9 (`a5e3090`). The pinned `bmod-method` declares **`7.2.1`**, which is what `manifest.bmodMethod.version` now reads (AC1), and which satisfies tea's `>= 7.0.2` |
| **4** | **Adoption takes our blocks apart (AC6).** "A 4.0.0 on `latest` must not ship while the default adopt proposal deletes the installer's own block. Needs a new story" | **DELIVERED, with a stated residual** (the proposal frames this as already settled) | Story 39.7 delivered the mitigation: the `persistent_facts` override (AC1–AC3), the **deterministic repair** on the post-adopt bytes (AC4, PASS, with mutants), and the `CLAUDE.md` import-only rule (AC5). Its AC6 is **INCONCLUSIVE** and the PO accepted it as such (39.8). The two runs here (AC7) are clean at `v7.2.1` on the committed mitigated fixture — **evidence, not a conversion of that INCONCLUSIVE to a PASS**. The skill's own text is byte-identical between `v7.2.0` and `v7.2.1`, so the re-pin changes nothing about this risk either way. What carries the release is AC4's repair path, which does not depend on a model complying |
| **5** | **The update check points users at `v7.2.1`.** Online `--status` says `newer-available 7.2.1`, `next: npx skills update`; following it leaves the bundled pin | **CLOSED, by measurement** | At `v7.2.1`, on **both** platforms, `--status` online reports **`current`** for `core-tools` and `method`, `"current": true`, **`"next": null`**, and prints no update advice (AC4 (a)). The README/CHANGELOG interim advice 36.7 added has nothing left to warn about |

**Why GO rather than STOP.** 36.7's STOP rested on items with no open owner: two of the five needed a story that did not exist, and one needed a decision nobody owned. All five now have an outcome. Items 1, 3 and 5 are closed on measured evidence recorded above. Items 2 and 4 were already settled as the proposal frames them and are re-verified here. No check run in this measurement failed, no fixture was changed, and no assertion was loosened. The STOP rule 36.7 applied to its own AC4 (a broken **36.1** AC2, AC5 without FALLBACK, AC7 or AC11) is not met: **36.1 AC7** — the update check — moved from **changed** at `v7.2.0` to **same, and better** at `v7.2.1`, and nothing else moved against us.

**What a reader should weigh against this recommendation**, stated so the issuer sees it:

1. **39.7 AC6 remains INCONCLUSIVE.** The release ships on the PO's acceptance of that, plus the deterministic repair. The two clean runs here do not change its status and are not offered as doing so.
2. **The AC7 tool version string is still not captured.** 39.7 named it as a residual; this run does not close it.
3. **The offline `--status` timing is a floor, not a worst case** — both platforms fail immediately (connection refused on Windows, name-resolution failure under `--network none`) rather than dropping packets, so the 3.0 s per-source timeout is never reached. 39.5's "10 s per module, checks run in sequence" wording should be re-read against the measured figures (incremental cost per module ≈ 0; a fixed ≈ 3.5 s on win-x64 and ≈ 0.19 s on linux-x64), not merely carried forward.
4. **Nothing here proves the 39.5 gate itself.** `--network none` end-to-end, the multi-tool smoke, a real 3.18.x upgrade and `4.0.0` on `latest` are 39.5's, unrun and out of scope.

---

## AC9 — what this record did not touch

The strongest form of the proof, run in the worktree:

```
$ git diff --name-only main -- _bmad-output/
_bmad-output/implementation-artifacts/39-10-remeasure-at-v7-2-1.md
_bmad-output/implementation-artifacts/sprint-status.yaml

$ git status --porcelain --untracked-files=all | grep '^??'
?? _bmad-output/implementation-artifacts/epic-runs/epic-39/39-10-remeasure-at-v7-2-1.md
```

So across the **whole** of `_bmad-output/` exactly two tracked files differ from `main` — this story's own story file and `sprint-status.yaml` — and exactly one file is new, this record. The diff is therefore **empty by construction** over every protected file, `36-7-ga-re-gate.md`, `epic-runs/epic-36/36-7-ga-regate.md`, `37-7-*`, `37-8-*`, every `done` story and every closed epic's delivered stories (Epics 37, 38, 40; Stories 39.1–39.4, 39.6–39.9) included.

Within `sprint-status.yaml`, the diff is **one line**: the `39-10-remeasure-at-v7-2-1` row. The file keeps its CRLF line endings (0 LF-only lines), still parses, and still has **236** `development_status` keys. The `36-7-ga-re-gate` row **stays `review`**. The proof is in this story's Verification record, in the story file.

**Files this story writes:** this record; `_bmad-output/implementation-artifacts/39-10-remeasure-at-v7-2-1.md` (status, task checkboxes, Verification record); the `39-10-remeasure-at-v7-2-1` row of `sprint-status.yaml`, and no other row.
