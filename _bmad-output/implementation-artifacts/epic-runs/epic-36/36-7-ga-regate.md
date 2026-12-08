# Story 36.7 — GA re-gate: measurement record (AC1, AC2, AC4 bind table)

Date: 2026-12-06. Scope of this run: **AC1, AC2 and the bind-table part of AC4 only.** AC3, AC5, AC6, the rest of AC4 and the AC7 verdict were not run (see "Not run").

This record cites the 36.1 to 36.6 records and does not edit them (AC8).

Evidence tags: **[READ]** = read from the tree at the named commit (git or `tomllib`). **[RUN]** = command executed. **[UNCHECKED]** = stated from docs or inference, not measured.

Scratch (`<S>` = `C:/Users/995472/AppData/Local/Temp/claude/22f0739adb12a89a/e53fef74-8cf0-4af0-83fe-a604e33f763b/scratchpad`):
- `<S>/bmad-ga-full`: full clone of `bmad-code-org/BMAD-METHOD`, all tags.
- `<S>/bmad-pin-e734d3a`: the existing pin checkout, read only, not modified.
- `<S>/bmad-v7.0.0`, `<S>/bmad-v7.2.0`: `git archive <tag>` extracts.
- `<S>/ga-scripts/slots.py`: compares the 16 bind slots. `<S>/ga-scripts/keys.py`: the `customize.toml` key matrix. Both run with `python -I`.

---

## AC1 — GA identified

| Tag | Commit | Date | Record versions (`bmod-core-tools`, `bmod-method`, `bmod-toolsmith`; single-skill `founder`, `creative`) | GitHub release |
|---|---|---|---|---|
| `v7.0.0` | `43f13e1fb9ac9b7207dcb3d4472b7df36e1c69d9` | 2026-11-29 | `7.0.0` | Not a pre-release. "BMad v7 is a ground-up rebuild on the open Agent Skills format. The legacy v6.12 line remains maintained for bug fixes on the `V6.12` branch". |
| `v7.0.1` | `2d4b685ca8aa79c9d660beddca9f018d74ebe9c7` | 2026-11-29 | `7.0.1` | Fixes and docs only |
| `v7.1.0` | `d3861524fe06d70d3acfe28e993b6671f50ee022` | 2026-11-30 | `7.1.0` | Adds workspaces, `rules.toml` and `config_defaults` |
| `v7.2.0` | `c978bf8542c3f13f734dc70356266d40514c3a94` | 2026-12-03 (tag), released 2026-12-04 | `7.2.0` (`skills/method/bmod-method/bmod.toml`) | **Latest**, not a pre-release |

At the pin, the records were `version = "6.13.0-next"` with `update_source = "github:bmad-code-org/BMAD-METHOD/skills"`. [READ]

**GA evidence — `docs/start/install-bmad.md`.** [READ]
- At `e734d3a`, lines 8 and 9: `:::caution[V7 Preview Alpha]` / "This page installs v7 of BMad, which is in preview alpha. Its skills, install path, and documentation change often, and updates can break an existing setup. …"
- At `v7.0.0` and at `v7.2.0`: the caution block is gone, and `git grep -i "preview alpha" -- docs/` returns nothing at either tag. The page opens: "Install BMad with `npx bmad-method` or directly through the Skills CLI, then run `bmad setup` inside your AI coding tool to initialize your project." The `v7.2.0` wording adds "…the Skills CLI, or native plugin marketplaces…". The prerequisites now read "Node.js (22+), npm, and Git".
- `gh release view`: `isPrerelease=false` for `v7.0.0` and for `v7.2.0`.

**Finding AC1-F1: upstream rewrote its history between `v7.1.0` and `v7.2.0`.** [RUN]
- `git merge-base e734d3a v7.2.0` and `git merge-base v7.1.0 v7.2.0` both return nothing: the histories are unrelated.
- No branch contains the tags `v7.0.0`, `v7.0.1` or `v7.1.0` (`git branch -r --contains` returns 0). `v7.2.0` is on `origin/main`.
- The pin `e734d3a` is no longer on `main` or `dev`. It survives on 65 old feature branches.
- The content is identical. The rewritten `main` holds `393ff826` (pin), `8a28253e` (v7.0.0) and `6f79ae32` (v7.1.0), with the same tree hashes as `e734d3a` (`ce2cc53c…`), `v7.0.0` (`3067300a…`) and `v7.1.0` (`fe73c289…`). The only difference in the commit objects is the parent and a stripped `gpgsig`.
- Consequences:
  - Use `git diff <tree-ish>` between the pin and a tag; it works on trees, so it is unaffected. `git log e734d3a..v7.2.0` is meaningless. Use `393ff826..v7.2.0` for the log: 142 commits.
  - A `git fetch` of a tag works for any of the four tags.
  - A fetch by commit SHA of `v7.0.0`, `v7.1.0` or the pin depends on the tag or on a stray branch keeping the commit reachable. Pinning the `v7.2.0` commit avoids that.

**Recommendation: pin `v7.2.0` (`c978bf8542c3f13f734dc70356266d40514c3a94`).** This is a recommendation, not a decision. Reasons:
1. It is upstream's Latest GA, and its commit sits on `main`, the branch the `setup.py --status` update check reads. `v7.0.0`'s commit is on no branch (AC1-F1).
2. The bind-table verdict is **identical** at `v7.0.0` and `v7.2.0` (the slots script was run against both). Choosing `v7.0.0` would not avoid any of the breakage below.
3. `v7.2.0` carries Windows I/O hardening relevant to win-x64 on-prem: BOM and CRLF preservation, UTF-8 stdout, and MAX_PATH-safe render snapshot folders (#3327, #3385, #3387). [UNCHECKED: from the release notes; not run on Windows]
4. tea's latest record (`v4.10.3`) declares `required_skills bmad version = "7.0.2"`, which `v7.0.0` (`7.0.0`) does not satisfy and `v7.2.0` does. [READ via `gh api`]
5. The `v7.0.0`→`v7.2.0` delta inside `skills/` is small next to the `e734d3a`→`v7.0.0` delta: 211 files against 850. Within the AC2 paths it touches `bmad-agent-po` (split ticket templates), the three build and review `customize.toml` (review prompt text), `bmad-facilitate` (comment text), and the record versions and texts.

---

## AC2 — Preview → GA delta (`e734d3a` → `v7.2.0`)

Overall: 1256 files changed (`skills/` only: 859). Rename detection: `git diff -M`. [READ]

### Layout: the skills tree moved to `skills/<module>/<skill>/`

At `v7.2.0`, [READ]:
- `skills/core-tools/`: `bmad`, `bmod-core-tools`, `bmad-advanced-elicitation`, `bmad-brainstorming`, `bmad-customize`, `bmad-deep-recon`, **`bmad-facilitate`**, `bmad-forge-idea`, `bmad-ingest`, `bmad-party-mode`, `bmad-review`, `bmad-shard-pro`.
- `skills/method/`: `bmod-method`, `bmad-agent-{analyst,architect,dev,pm,po,ux-designer}`, `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-project-context`, `bmad-qa-generate-e2e-tests`, `bmad-retrospective`, `bmad-walkthrough`.
- `skills/toolsmith/`: `bmod-toolsmith`, `bmad-eval`, `bmad-toolsmith`.
- `skills/founder/bmad-founder-agent-advisor`: a **single-skill module**. `[bmod]` sits in the skill's own `bmod.toml`, and there is no `bmod-founder/` folder (at the pin, `skills/bmod-founder/` held a record and templates).
- `skills/creative/bmad-creative-agent-director`: a single-skill module, new.

The story's expected change `3cf35b6` (one folder per module) is **confirmed**, as `4d3f0eea refactor!: group skills into one folder per module (#3181)` on the rewritten history. The records declare `update_source = "github:bmad-code-org/BMAD-METHOD/skills/<module>"`. **Gone** from the tree: `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` and `bmad-prfaq` (see `retired.toml` below).

**Consequences for ma-agents** (code read in this worktree; [READ] unless marked):

| # | What changes | Where in ma-agents | Absorbed by |
|---|---|---|---|
| L1 | The `bmad` `required_skills` source becomes `github:bmad-code-org/BMAD-METHOD/skills/core-tools`. `lib/bundle.js` `bmadRequiredSkillsSource()` reads the folder that holds `bmad/SKILL.md`, so it yields this value with no code change. Upstream's own records declare `version = "7.0.0"` for `bmad`. | `lib/bundle.js:550-556`; every extension record's `required_skills` | 36.7 AC3, 37.1 (records), 37.5 sweep, 38.x (`ma-atlassian` record) |
| L2 | The `bmad-agent-po` and `bmad-build` sources become `…/skills/method`, no longer the same folder as `bmad`. P5-11.2's "from the same source" no longer holds, so the `ma-ops` and `ma-atlassian` records need a **second** source. The builder computes only the `bmad` source. | P5-11.2 text; `bmod-ma-ops`, `bmod-ma-atlassian` records | 36.7 AC3, 37.3, 38.x / 40.4 (required set) |
| L3 | `bmodMethodVersion()` reads `[bmod] version` of `bmod-method` and gets `7.2.0` (`6.13.0-next` at the pin). At GA the record's own `required_skills` names `bmad` `7.0.0`. Decide which number our `required_skills` `version` carries: P5-11.2 says "the version `bmod-method` declares", which is ambiguous at GA. | `lib/bundle.js:559-567` | 36.7 AC3 (decision for the PO / architect) |
| L4 | The local-add path stays `<bundle>/bmad-method` (the repository root; `discoverModules` uses the root as `source`). Records now sit at depth 3 (`skills/<module>/bmod-<code>`), and `findRecords` (`maxDepth = 6`) still finds them. **Open:** whether `npx skills add <bundle>/bmad-method --skill <name>` discovers skills nested two levels down. Upstream's docs say an interactive `npx skills add bmad-code-org/BMAD-METHOD` at the root lists every skill, which suggests yes. [UNCHECKED: this is 36.1 AC2 / AC4 on GA] | `lib/v7-install/modules.js:110-160` | 36.7 AC4 (36.1 AC2, AC4 re-run), 39.2 |
| L5 | `findRecords` matches only folders named `bmod-*`. The single-skill modules `founder` and `creative` (with `[bmod]` in `skills/<m>/<skill>/bmod.toml`) are invisible to it, so the wizard will not offer them. This is harmless if we do not offer them; it would be a gap if 39.2 claims "every bundled module". | `lib/v7-install/modules.js` | 39.2 (decide) |
| L6 | The bundle tree under `bundle/bmad-method/skills/` changes shape, so every path-literal test fixture changes: `test/fixtures/bundle/manifest.json`, `test/fixtures/wheelhouse/wheelhouse-manifest.json`, `test/bundle-*.test.js`, `test/customize-contract-v7.test.js`, `test/install-headless-setup.test.js`, `test/wheelhouse-coverage.test.js`. These files name `skills/bmad/scripts` or `skills/bmad-agent-po` (`git grep`). | tests | 36.7 AC3 / AC6 |
| L7 | The sparse checkout `/skills/` (`lib/bundle.js:308`) still covers the grouped tree. The installed layout stays flat: skills install side by side. `findSetupPy` looks for `<root>/bmad/scripts/setup.py` in installed roots, and that is unaffected. | — | none |
| L8 | `validate_manifests.py` at GA accepts both flat (`skills/<skill>/`) and grouped layouts (`skill_folders()`, lines 89-110). The flat `skills/` of `ma-bmad-extensions` stays valid. | P5-11.2 | none |

### Per path

**`skills/bmad/scripts/` → `skills/core-tools/bmad/scripts/`** (35 files, +11973 / −6600) [READ]
- New files: `bmod_utils.py`, `detect_env.py`, `frontmatter.py` (PyYAML), `modules.py`, `startup_check.py`. `config_utils.py` and `resolve_config.py` were substantially rewritten.
- Removed: `memlog.py`, which moved to `skills/method/bmad-agent-po/scripts/memlog.py` and now declares `pyyaml` (the story's `c67a00d`, **confirmed**). The `tests/` subfolder moved out of `skills/` to the top-level `tests/`.
- `setup.py`:
  - The flag set is **identical**: `--project-root --skill --module --module-answers --list-config-questions --status --remove-copies --remove-retired --root --source-record`. The `--module-answers` rules (only `modules.<code>` tables, string values, no duplicates) keep the same error texts.
  - **Changed:** the `--status` update check now runs **in parallel** (`ThreadPoolExecutor`, at most 8 workers) with `PARALLEL_UPDATE_TIMEOUT = 3.0` s per source. At the pin it was sequential with a 10 s timeout. It still fetches `raw.githubusercontent.com/<repo>/main/<path>`, and the states are unchanged (`newer-available`, `pinned`, `ahead`, `could-not-check`).
  - Record-level `[bmod] scripts` now install to `_bmad/<code>/scripts/`.
  - Tags: 36.1 AC5, AC7; 39.2 (`status`); P5-11.2 text ("up to 10 s per module in sequence" becomes about 3 s, in parallel).
- `resolve_config.py`: new flags `--check --for --format --harness --include-disabled --legacy-external-handoffs --legacy-external-sources --mode --no-general --no-workspace --resolve-capabilities --resolve-destinations --resolve-models --resolve-sources --root --scope --tier`. `--key` and `--project-root` are unchanged.
  - **Notable:** a central `[core.artifact_destinations.*]` / `[core.knowledge_sources.*]` routing exists, and the help text calls per-skill `workflow.external_handoffs` "legacy".
  - At `v7.2.0`, no skill calls `--resolve-destinations` (`grep` over `skills/` finds only `resolve_config.py`, `config_utils.py`, `detect_env.py` and the `bmad-customize` docs). `bmad-facilitate` still runs `{workflow.external_handoffs}` (`references/finalize.md:34`).
  - Tags: 40.3 (a future alternative bind target; nothing breaks today), 36.1 AC10.
- `resolve_customization.py`: new `--check` (reports `unknown customization key` as an error, `config_utils.py:1586`) and `--no-workspace`. New layers:
  - `_bmad/custom/rules.toml` / `rules.user.toml`: `[[rules]]` with `match` globs, merged *below* `<skill>.toml`.
  - Workspace roots: an outer `_bmad/` in a parent folder or `git config bmad.workspace`, stacked beneath the repository's own layers (v7.1.0).
  - Worktree fallback.
  - Tags: 38.3 / 40.3 (bind can validate with `--check`; a `rules.toml` or outer-workspace value is a collision source that bind's per-file check does not see); 36.4 validator.
- `render_skill.py`: the undeclared-key HALT is **unchanged** (`render_skill.py:150-152`, same message `… sets keys <skill> does not declare: …`). New flags `--no-workspace` and `--require-version`. The PEP 723 header is unchanged (`jinja2>=3.1`). Tags: 36.1 AC10, AC11; FR303.

**`skills/bmad/references/` → `skills/core-tools/bmad/references/`** (8 files, +170 / −91): `help.md`, `initiative.md`, `migrate.md` and `setup.md` were revised, and `tutorial.md` was added (the first-run tour). `initiative.md`: containers are now `program-*`, `initiative-*` or standalone `epic-*`, nested as `program-*/tickets/initiative-*`. Tags: **37.4** (`ma-knowledge-atlas` renders only `initiative-*/`), 36.1 AC9 (migrate). [READ]

**`skills/bmod-*/` records** [READ]
- `bmod-core-tools`: version and `update_source` as in AC1. New `tour_highlights`. **New config question `design_system`** (default `""`). Rewritten install messages. Tag: 36.1 AC5 (the set of pending questions for `core-tools` changes, so a `--module-answers` file must answer it or rely on its default), 39.2.
- `bmod-method`:
  - Members drop `bmad-architecture`, `bmad-prd`, `bmad-prfaq`, `bmad-product-brief` and `bmad-ux`.
  - `required_skills bmad version "7.0.0"`, source `…/skills/core-tools`.
  - **New `[bmod] scripts = ["scripts/tickets.py", "scripts/spec_lint.py", "scripts/frontmatter.py"]`**: `tickets.py` moved from `bmad-agent-po/scripts/` to the record folder and still installs to `_bmad/method/scripts/tickets.py`.
  - **New config question `repo_topology`** (default `"monorepo"`).
  - Tags: 36.1 AC5; 37.3 / 37.4 (`ma-ops-dev-epic`, the atlas, and `auto-bug-detection` check for `_bmad/method/scripts/tickets.py`: the installed path is unchanged); 39.2.
- `bmod-toolsmith`: version, source and texts.
- `bmod-founder`: replaced by the single-skill `founder/bmad-founder-agent-advisor`.
- New module `creative`.
- `migration-1.toml` and `migration-2.toml`: present at both. [Content diff not reviewed: 36.1 AC9 re-run]

**Every `customize.toml`** (38 files) [READ]
- 13 deleted at the flat path, 10 added under modules, the rest renamed. Removed with their skills: `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` and `bmad-prfaq`.
- The four planning agents (`bmad-agent-{analyst,pm,architect,ux-designer}`) now have `[workflow] template_libraries`. Their comment says: "Doc standards, reviewers, external sources and handoffs, output, mode, style, view and on_complete are bmad-facilitate's: set them in `{project-root}/_bmad/custom/bmad-facilitate.toml`."
- `bmad-facilitate` adds `mode`, `visuals`, `view` and `voice_guide`, and drops `html_view`.
- `bmad-agent-po`:
  - Adds `initiative_ticket_template`, `epic_ticket_template` and `story_ticket_template`; `ticket_template` defaults to `""` (legacy).
  - Removes `slice_to_epics`, `tickets_tracer_bullet`, `tickets_refactor_sweep` and `tickets_story_count`.
  - Rewords `communication_style`.
- `bmad-build`, `bmad-build-auto` and `bmad-code-review`: the review prompt texts gain `{verbatim_intent}`.
- Tags: AC4 bind table (below), 36.4 contract test, 37.x (any owned override naming a removed `bmad-agent-po` key now HALTs `bmad-agent-po`, which has a `workflow.md`).

**Every `retired.toml`** [READ]
- `bmod-method`:
  - `renamed` adds `bmad-quick-dev → bmad-build`, `bmad-dev-auto → bmad-build-auto` and `bmad-checkpoint-preview → bmad-walkthrough`, and **drops** `bmad-create-ux-design → bmad-ux`.
  - `removed` adds **`bmad-ux`, `bmad-architecture`, `bmad-prfaq`, `bmad-product-brief`, `bmad-prd`**, plus `bmad-create-architecture`, `bmad-sprint-status`, `bmad-create-prd`, `bmad-edit-prd`, `bmad-validate-prd`, `bmad-create-story`, `bmad-dev-story`, `bmad-document-project` and `bmad-generate-project-context`.
- `bmod-core-tools`: `removed` adds the research skills (`bmad-market-research`, `bmad-domain-research`, `bmad-technical-research`) and the review and editorial skills (`bmad-review-adversarial-general`, `bmad-review-edge-case-hunter`, `bmad-review-verification-gap`, `bmad-editorial-review`, `-prose`, `-structure`).
- `bmod-toolsmith`: unchanged.
- **No** retired entry renames any bind target. Five are **removed** outright, without a successor skill name.
- Tags: AC4, 38.3, 40.3, 37.5 (sweep: upstream names our skills reference), P5-11.5 ("repoint any skill reference that upstream renamed or retired in the same change").

**`skills/bmad-agent-po/config/` and `scripts/` → `skills/method/bmad-agent-po/…`**: see Flag (a). Scripts:
- `tickets.py` moved to `bmod-method/scripts/`. New subcommands `trace`, `body`, `note` and `add`; `next --synced` is unchanged; new `--no-workspace`; PEP 723 is unchanged (`pyyaml>=6.0.2,<7`).
- `read_store.py`: `--starters` and `--project-root` are unchanged; new `--no-workspace`; `PROJECT_FILE` is unchanged.
- New `memlog.py` and `frontmatter.py` (both PyYAML).
- Tags: 38.1, 38.2, **40.1**, 37.3 (`ma-ops-dev-epic`).

**`skills/bmad-project-context/` → `skills/method/bmad-project-context/`** (7 files, +42 / −10) [READ]
- `customize.toml` and `references/` are unchanged (R100).
- `SKILL.md`: `{project-root}` is now "the nearest folder containing `_bmad/` … (worktree fallback)". It reads `modules.method.repo_topology` and offers sibling repositories unless the topology says otherwise. The bmad install hint changes from the literal `npx skills add bmad-code-org/BMAD-METHOD --skill bmad` to "the way `{skill-root}/bmod.toml` says this skill was installed". The adopt flow's sections are otherwise unchanged.
- New `help/project-context.md`.
- Tags: 36.5 AC9 (adopt runs; behaviour likely the same, [UNCHECKED]), 36.1 AC14.

**`docs/reference/module-files.md`** (+89 / −46) [READ]
- **Help is now `help/routing.toml`** plus `help/<topic>.md` with YAML frontmatter, no longer `help/help.md`. `validate_manifests.py` demands `routing.toml` and rejects `help.md` only when it detects upstream's own repository (`strict_v7_repo` = `skills/core-tools/bmod-core-tools` exists). Elsewhere it still accepts a legacy `help.md` (`validate_manifests.py:436-452`), and `knowledge.py` falls back to `help.md`.
- New record keys: `[bmod] scripts`, `changelog_url`, `tour_highlights` and `[bmod.config_defaults]`.
- `version` must be SemVer; a `-dev` prerelease and `+build` metadata are rejected. Our `4.0.0-beta.N` is accepted.
- `[skill.help]` table (`phase`, `when`, `not_when`, `writes`, `after`, `persona`).
- A roster member gains `intro`.
- `github:` source examples now include `skills/founder`.
- Tags: 37.1 to 37.4 (our records ship `help/help.md`, legacy but valid; `routing.toml` is the forward form), 36.1 AC6.

---

## AC4 (bind table only) — the sixteen slots, `e734d3a` vs `v7.2.0`

Command: `python -I <S>/ga-scripts/slots.py <S>/bmad-pin-e734d3a <S>/bmad-v7.2.0` (`tomllib`, section and key lookup, default values compared). The same run against `<S>/bmad-v7.0.0` gives **identical** verdicts. Pin rows match 36.1 AC10 (`36-1-gate-findings.md:263-290`). [RUN]

| # | Skill | Section | Key | Pin | `v7.2.0` | Verdict |
|---|---|---|---|---|---|---|
| 1 | `bmad-prd` | `[workflow]` | `external_handoffs` | `skills/bmad-prd`, `[]` | skill gone, in `bmod-method/retired.toml` `removed` | **broken** |
| 2 | `bmad-prd` | `[workflow]` | `external_sources` | `[]` | skill gone | **broken** |
| 3 | `bmad-architecture` | `[workflow]` | `external_handoffs` | `[]` | skill gone, `removed` | **broken** |
| 4 | `bmad-architecture` | `[workflow]` | `external_sources` | `[]` | skill gone | **broken** |
| 5 | `bmad-facilitate` | `[workflow]` | `external_handoffs` | `[]` | `skills/core-tools/bmad-facilitate`, `[workflow]`, `[]` | **same** (comment unchanged: "Where finished documents go beyond local files; …") |
| 6 | `bmad-facilitate` | `[workflow]` | `external_sources` | `[]` | `[workflow]`, `[]` | **same** |
| 7 | `bmad-ux` | `[workflow]` | `on_complete` | `""` | skill gone, `removed` | **broken** |
| 8 | `bmad-product-brief` | `[workflow]` | `on_complete` | `""` | skill gone, `removed` | **broken** |
| 9 | `bmad-prfaq` | `[workflow]` | `on_complete` | `""` | skill gone, `removed` | **broken** |
| 10 | `bmad-build` | `[workflow]` | `activation_steps_prepend` | `[]` | `skills/method/bmad-build`, `[]` | **same** (other keys' texts changed; not this one) |
| 11 | `bmad-build-auto` | `[workflow]` | `activation_steps_prepend` | `[]` | `[]` | **same** |
| 12 | `bmad-code-review` | `[workflow]` | `activation_steps_prepend` | `[]` | `[]` | **same** |
| 13 | `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` | `[]` | `[]` | **same** (whole file byte-identical, R100) |
| 14 | `bmad-agent-po` | `[agent]` | `persistent_facts` | `[]` | `[agent]`, `[]` | **same** |
| 15 | `bmad-agent-po` | `[workflow]` | `board_after` | `""` | `[workflow]`, `""` | **same** |
| 16 | `bmad-agent-po` | `[workflow]` | `store_after` | `""` | `[workflow]`, `""` | **same** |

**Totals:** 9 same, 0 changed, **7 broken**. The broken slots fall on five skills (`bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief`, `bmad-prfaq`). None was renamed: all five are **removed** in `skills/method/bmod-method/retired.toml`. Removal commits on the rewritten history:
- `9998075b` (2026-11-07, one day after the pin): `bmad-prd`, `bmad-prfaq` and `bmad-product-brief`.
- `6c51411b` (2026-11-23): `bmad-architecture`.
- `276e1a47` (2026-11-24): `bmad-ux`.

**Where the work went.** Every planning, UX and architecture document now runs through `bmad-facilitate`, driven by Mary (`bmad-agent-analyst`: brief, PRFAQ, BRD), John (`bmad-agent-pm`: PRD), Winston (`bmad-agent-architect`: architecture) and Sally (`bmad-agent-ux-designer`: UX). See the v7.0.0 release notes and the agents' `customize.toml` comments. The agents expose no handoff slots; they delegate to `bmad-facilitate.toml`. [READ]
- `bmad-facilitate` `[workflow]` at GA has `external_sources`, `external_handoffs` **and `on_complete`** ("Run after close: one instruction, or an array run in order."). Its finalize runs `{workflow.external_handoffs}` (step 8) and then `{workflow.on_complete}` (step 9) (`references/finalize.md:34-35`).
- The surviving set is therefore **three slots on `bmad-facilitate`** (`external_sources`, `external_handoffs`, `on_complete`) in place of rows 1 to 9, plus rows 10 to 16 unchanged: **ten slots on six skills**.
- One `bmad-facilitate` slot now serves **every** document type (PRD, architecture, UX, brief, PRFAQ, and founder and creative templates). A per-document destination is no longer expressible by choosing the skill. It must live in the slot's text (conditioned on the template) or in a template extension under `_bmad/custom/facilitate-templates/`. [READ; the design consequence is an inference]

**`workflow.md` at GA** (P5-11.4 recorded six targets without one at the pin). [READ]
- `bmad-facilitate` still has no `workflow.md`, so `render_skill.py`'s halt still does not guard it.
- `bmad-prd`, `bmad-architecture`, `bmad-ux`, `bmad-product-brief` and `bmad-prfaq` no longer exist.
- `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` and `bmad-agent-po` have a `workflow.md`, at the pin and at GA.
- So of the eleven, five have a `workflow.md` at GA, one (`bmad-facilitate`) has none, and five are gone. `bmad-facilitate`'s unguarded case now covers every planning document.
- Mitigation available at GA: `resolve_customization.py --check` errors on an unknown key. [READ, not run]

Rows to list for 38.3 under AC4 ("any row that is no longer `defined`"): rows 1, 2, 3, 4, 7, 8, 9.

---

## Cross-track flags

### Flag (a) — Did the ticket-store starter format change? **Yes, additively. Structure, verbs, maps, project-file path and `next --synced` are the same. One new `[tickets.types]` key, `program`, was added.**

Measured at `e734d3a` vs `v7.2.0`, `jira-ticketing.toml` parsed with `tomllib`: [READ]

| Item | Pin | `v7.2.0` | Verdict |
|---|---|---|---|
| Starter folder | `skills/bmad-agent-po/config/` | `skills/method/bmad-agent-po/config/` (same six starters: github, jira, linear, notion, repo, trello) | moved with the skill; same set |
| Top-level tables | `description`, `tickets`, `verbs` | same | same |
| `[tickets]` keys | `store, key, site, access, fields, reference, types, status` | same | same |
| `[verbs]` | `setup`, `write`, `query` | same | same |
| `[tickets.status]` (jira) | `backlog=To Do, in-progress=In Progress, review=In Review, done=Done, dropped=Done` | identical | same |
| `[tickets.types]` (jira) | `initiative="", epic=Epic, story=Story, spike=Task, bug=Bug` | **adds `program = ""`** ("empty: the program stays local; its children attach to the nearest published ancestor") | **changed (additive)** |
| `[tickets.types]` (all starters) | — | every starter adds `program` (`""` except repo: `"program"`) | changed (additive) |
| Verb prose | `query` reads "the description's covers holds the source requirement ids" | "the `covers —` lines in its References hold …" | changed (text) |
| Project file | `_bmad/custom/ticketing-store-config.toml` (`read_store.py` `PROJECT_FILE`) | same constant | same path |
| How the project file is read | the one file at `--project-root`, merged over the starter | **the file at every BMad root found by `find_bmad_roots()` (outer workspace roots, then the repo), merged in order**, then over the starter. `--no-workspace` restores single-root reading. | **changed (semantics)** |
| Store with no starter | read from the project file alone | same code path (`store_config`); still true | same |
| `tickets.py next --synced` | refuses on a non-repo store without `--synced` (`tickets.py:1001-1002`) | same text (`:1993-1994`) | same |
| `tickets.py` location | `bmad-agent-po/scripts/` (member `[skill] scripts`) | `bmod-method/scripts/` (record `[bmod] scripts`); installed path `_bmad/method/scripts/tickets.py` unchanged | moved in source, same when installed |
| `tickets.py` subcommands | `next status find pull mark mirror move` | adds `trace body note add` | additive |
| Publish body | send the file minus five frontmatter lines | **send the `title` and `body` that `tickets.py body` prints** (drops `# title` and `## Description`, adds `covers —` lines) (`references/board.md`) | **changed (behaviour of `write`)** |
| Unmatched tracker leaf | hand-add an `[[entry]]` | pipe JSON to `tickets.py add <parent>` | changed (procedure) |

**What this means for 40.1** (inference from the reads above):
1. Our `jira-onprem` store has no starter in Sofia's `config/`, so its `[tickets.types]` is read from our file alone. Without a `program` key, the type is unmapped. Upstream's prose rule ("A type mapped to `""` is never sent", `board.md`) covers `""`, not a missing key; no script reads `[tickets.types]`.
   - Recommend adding `program = ""` to the Jira starter's types map.
   - **This conflicts with 40.1 AC6**, which asserts the maps are "byte-identical to the merged Epic 38 version". The PO should decide whether AC6 tolerates one additive key on a GA move.
2. A project inside a polyrepo workspace inherits an outer `_bmad/custom/ticketing-store-config.toml`. Bind (38.3 / 40.3) writes only the repository's file.
3. The `write` verb's payload is now `tickets.py body` output, not the raw file. 40.1's `write` text should say so.

### Flag (b) — Did any of the sixteen slots change? **Yes: 7 broken (5 skills removed), 9 same, 0 changed in place.**
See the AC4 table. 40.3's slot texts for rows 1 to 4 and 7 to 9 have no target at GA. Their roles fold into `bmad-facilitate` `external_sources` / `external_handoffs` / `on_complete`, which serve every document type.

---

## Other interface changes (asked for explicitly)

| Interface | Pin → `v7.2.0` | Tag |
|---|---|---|
| `setup.py --module-answers` | Flag and validation unchanged. **The pending-question set grows**: `core-tools.design_system` (default `""`) and `method.repo_topology` (default `"monorepo"`). Not exercised. [READ] | 36.1 AC5, 39.2 |
| `setup.py --list-config-questions` | Flag present. Output not compared. [READ / UNCHECKED] | 36.1 AC5 |
| `setup.py --status` | Same states. Update check is parallel (≤ 8 workers) with a 3 s timeout per source, instead of sequential at 10 s. Offline worst case drops from about 10 s per module to about 3 s overall. [READ] | 36.1 AC7, 39.2, P5-11.2 |
| `resolve_config.py` | `--key` and `--project-root` unchanged. 17 new flags. New central blocks (`models`, `capabilities`, `tooling`, `knowledge_sources`, `artifact_destinations`). Config layers up to 7 with workspaces. A `~/.bmad/config.toml` layer arrived in v7.0.0 and was removed in v7.1.0. [READ] | 36.1 AC10, 40.3 |
| `resolve_customization.py` | `--skill`, `--project-root` and `--key` unchanged. Adds `--check` and `--no-workspace`. New `rules.toml` / `rules.user.toml` layers and workspace stacking. [READ] | 36.4, 38.3, 40.3 |
| `render_skill.py` | The undeclared-key HALT is unchanged. Adds `--no-workspace` and `--require-version`. Snapshot folders shortened (MAX_PATH). [READ] | 36.1 AC10, AC11 |
| PEP 723 dependency set | **The set of distinct packages is unchanged**: `jinja2` (`render_skill.py`), `pyyaml>=6.0.2,<7`, `tiktoken`. **Many more scripts need `pyyaml`**: `frontmatter.py` in nine skills, `knowledge.py`, `list_templates.py`, `migrate_v6.py`, `validate_manifests.py`, `stamp_release.py`, `memlog.py`, `spec_lint.py`, `progress.py`. `pytest` headers left `skills/`. The five activation scripts (`render_skill`, `resolve_config`, `resolve_customization`, `tickets`, `setup`) import no `yaml` / `frontmatter` beyond their own headers (import scan). [READ] | 36.2 / AC5, 36.6 CI |
| Skills CLI | Upstream pins no Skills CLI version (docs use bare `npx skills`). npm `skills` latest is `1.10.1` (2026-12-04), `engines.node >=22.20.0` (same as our `1.7.6`). **Runtime dependencies gained `nostics ^1.4.0`** beside `tar` and `yaml` (1.7.6: `tar ^7.5.20`, `yaml ^2.8.3`). Upstream docs state "Node.js (22+)". [RUN `npm view`] | 36.1 AC1, 36.7 AC3 (re-pick), P5-11 Context ("needs its runtime dependencies (`tar`, `yaml`)") |
| Installer | `npx bmad-method` is now a v7 Skills CLI wrapper published from `bmad-code-org/bmad-installer` (v7.0.0 notes). It is not in this repository. [UNCHECKED] | none (we do not use it) |
| tea | Latest `v4.10.3` (2026-12-04) declares `required_skills bmad version "7.0.2"`, source `…/skills/core-tools`. Our pinned `v4.0.1` declares `6.13.0-next`, same source. **The story's claim that tea `v4.0.1` already declares `…/skills/core-tools` is confirmed.** [RUN `gh api`] | 36.1 AC12, 36.7 AC3 |
| cis | Latest release is `v0.3.2` (2026-08-31), unchanged since before the pin. `bmadRef.cis` is `""`. Not re-checked for a v7 record. | 36.1 AC12 |

Checks on the story's expected-change list:
- `3cf35b6` (per-module layout): **confirmed**.
- `a867e16` (`bmad-facilitate` rework): **confirmed and larger than expected**. The rework also removed five bind targets.
- `c67a00d` (PyYAML in `memlog.py`): **confirmed**. `memlog.py` also moved to `bmad-agent-po`, and the wheelhouse already carries `pyyaml`.

---

## Not run tonight

| Item | Why |
|---|---|
| AC3 (move `bmadRef`, `bundle build`, re-pick `skillsCli` / `tea` / `cis`, snapshot tests) | Out of scope by instruction. No `package.json`, `bundle/` or build was touched. |
| AC4 apart from the bind table (36.1 AC2 to AC14 re-run with commands) | Out of scope. Nothing was executed against an installed GA project, so every 36.1 AC verdict on GA is still open. |
| AC5 (wheelhouse rebuild, offline proof, Windows) | Out of scope. |
| AC6 (36.4 / 36.5 tests, two `adopt` runs) | Out of scope. |
| AC7 verdict | Only a preliminary read, below. |
| Skills CLI local-add discovery of nested `skills/<module>/<skill>` | Needs a run (36.1 AC2 / AC4). Not inferred as working. |
| `migration-*.toml` content and `migrate_v6.py` behaviour | Diff not reviewed (36.1 AC9). |
| `--list-config-questions` output, and `--status` JSON shape | Flags confirmed by reading the code; output not compared. |
| Behaviour of a missing `[tickets.types].program` key | Prose-driven (Sofia), so no script decides it. Needs an agent run to observe. |
| Windows fixes claimed in the v7.2.0 notes | Release notes only. |

---

## Preliminary GO-39.5 / STOP read (not the AC7 verdict)

**Preliminary: STOP, routed to the PO for a re-plan of the Atlassian bind. The STOP is not about the platform.** AC4's STOP rule names 36.1 AC2, AC5 (without FALLBACK), AC7 and AC11. From reading the code, none of those looks broken:
- `--module-answers` is unchanged.
- `render_skill.py` is unchanged in the parts 36.1 used.
- `--status` is faster.
- The installed `tickets.py` path is unchanged.
- AC2 (local add on the grouped tree) is the open risk.

The blocker is FR290 / P5-11.4: seven of the sixteen bound slots have no target at GA. 38.3's shipped bind would report them "not installed" and skip them (P5-11.4: "A target that is not installed is reported and skipped"), so the overlay would silently lose its planning-document publishing for PRD, architecture, UX, brief and PRFAQ. A 4.0.0 on `latest` cannot ship that unremarked.

What AC3, AC5 and AC6 will likely need on `v7.2.0` (preliminary):
- **AC3**:
  - `bmadRef.core = c978bf85…`.
  - `skillsCli` re-pick: 1.10.1 adds `nostics` to the vendored dependencies; the `engines.node` floor is unchanged at `>=22.20.0`.
  - `tea` re-pick: `v4.10.3` needs `bmad >= 7.0.2`.
  - Decide L2 (a second `required_skills` source for `bmad-agent-po` / `bmad-build`) and L3 (which version number).
  - Repoint fixtures (L6).
  - 36.3's "Re-run at GA" assertions that name `skills/bmad/...` will fail until they read paths from the snapshot.
- **AC4**: re-run 36.1 AC2 / AC4 first (nested discovery by the Skills CLI), then AC5 with the two new pending questions, then AC10 against the ten surviving slots plus the agents' new `[workflow] template_libraries`.
- **AC5**: the wheelhouse package set should come out the same (`jinja2`, `markupsafe`, `pyyaml`, `tiktoken` and its dependencies). Versions may move. More scripts depend on `pyyaml`, so the coverage test's list of headers grows.
- **AC6**: `test/customize-contract-v7.test.js` will go red on the five removed targets and on the removed `bmad-agent-po` keys. Record these as findings; do not weaken the test. The `adopt` runs should behave the same apart from `repo_topology` and sibling offers.

Stories that absorb GA deltas before 39.5 (from AC2):
- **38.3 / 40.3**: bind table re-targeted onto `bmad-facilitate` (three slots, one for all documents); `--check` validation; `rules.toml` and workspace collision sources.
- **40.1**: `program` type key; workspace-merged store file; `tickets.py body` as the `write` payload.
- **40.4**: required set with a `…/skills/method` source.
- **37.1 to 37.4**: `required_skills` sources and versions; `help.md` is legacy but valid.
- **37.4**: atlas does not render `program-*` containers.
- **37.5**: sweep for upstream names retired at GA.
- **39.2**: two new pending setup questions; `--status` timing; single-skill modules not discovered (L5).
- **P5-11 / P5-12 text**: the Context bullets are stale for the bind targets, the `--status` timing and the Skills CLI dependencies. The PRD and architecture update is the PO's and architect's call.
