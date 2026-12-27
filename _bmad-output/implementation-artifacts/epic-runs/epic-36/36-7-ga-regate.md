# Story 36.7 — GA re-gate: measurement record (AC1 to AC7)

Date: 2026-12-06. Scope of this run: **AC1, AC2 and the bind-table part of AC4 only.** AC3, AC5, AC6, the rest of AC4 and the AC7 verdict were not run (see "Not run").

Extended 2026-12-11 with AC3, the rest of AC4, AC5, AC6 and the AC7 verdict, against the GA target Decision P5-13 fixed (`v7.2.0`, `c978bf85…`). See "Second run (2026-12-11)" at the end. The sections above it are the 2026-12-06 record, unchanged.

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

---

# Second run (2026-12-11): AC3 to AC7

Worktree `AI_Agents-36-7`, branch `feat/36-7-ga-regate`, from `main` at `8b5ca91`. Target: Decision P5-13.1, `v7.2.0` = `c978bf8542c3f13f734dc70356266d40514c3a94`. Upstream has since tagged `v7.2.1` (`5b9138e6`, 2026-12-07), after P5-13. It was not re-targeted (see AC7).

Tools: Node 22 (host, Windows 11) and Docker image `ga367-n22` = `node:22-bookworm@sha256:e13726ca…` plus `strace` and `iptables`; uv 0.13.8; Python 3.11 from the bundle runtime. Scratch is under `<S>/ga-run/`. The 36.1 commands from `36-1-gate-findings.md` were reused with the GA paths. The fixture script `<S>/ga-run/scripts/mkfixture.py` is Appendix A with the sources changed to `…/skills/core-tools` (`bmad`, `7.0.0`) and `…/skills/method` (`bmad-agent-po`, `bmad-build`).

## AC3 — Target moved

**`package.json` `bmadRef`** [RUN for the re-picks, through `ma-agents bundle build`]

| Key | Pin | GA | How it was picked |
|---|---|---|---|
| `core` | `e734d3ac…` | `c978bf8542c3f13f734dc70356266d40514c3a94` | P5-13.1 |
| `skillsCli` | `1.7.6` | `1.10.1` | 36.1 AC1: latest `skills` on npm. `engines.node` is `>=22.20.0`, unchanged, so our `engines.node` stays. Dependencies are `tar ^7.5.22`, `yaml ^2.9.1` and `nostics ^1.4.0` (new); 8 packages are vendored. |
| `tea` | `v4.0.1` | `v4.10.3` | 36.1 AC12: latest tag with a v7 record. It requires `bmad >= 7.0.2` from `github:bmad-code-org/BMAD-METHOD/skills/core-tools`. |
| `cis` | `""` | `""` | No tag of `bmad-module-creative-intelligence-suite` carries a v7 record: `v0.3.2` still has `src/module.yaml`. `main` has `bmod` records but no tag. FALLBACK stays. |
| `extensions` | `v4.0.0-beta.1` | unchanged | Story 40.6 re-pins it, in parallel and out of scope here. |

**Build.** `node bin/cli.js bundle build --skip-runtime` exited 0, giving 1955 files with `manifest.json` sha256 `ea29f458…`. Modules: `bmad-method`, `tea`, `ma-bmad-extensions`; `cis` omitted. Full builds:
- **win-x64 runtime** (host): exit 0, 6025 files, `manifest.json` sha256 `4c41fd91…`.
- **linux-x64 runtime**: built in the container on a Docker volume, because the Windows host cannot unpack CPython's symlinks (`tar` fails on `share/terminfo/…`). Exit 0; `bundle verify` reports "6917 files match manifest.json". [RUN]

**Read from the GA snapshot** (`bundle/manifest.json`) [RUN]:
- `bmadSkill` = `bmad-method/skills/core-tools/bmad/SKILL.md`
- `bmodMethod` = `skills/method/bmod-method/bmod.toml`, version `7.2.0`
- `bmadRequiredSkillsSource` = `github:bmad-code-org/BMAD-METHOD/skills/core-tools`
- The local-add path is still `<bundle>/bmad-method`; the Skills CLI finds the nested skills (AC4, 36.1 AC2).

**Paths that changed (grouped layout)** and who absorbs them:

| Path | Pin | GA | Absorbed by |
|---|---|---|---|
| Bundle tree | `bundle/bmad-method/skills/<skill>/` | `bundle/bmad-method/skills/<module>/<skill>/` (`core-tools`, `method`, `toolsmith`, `founder`, `creative`) | **This story**: tests now locate paths from the manifest. Installed layout is unchanged (flat), so 39.2 needs no change (L7). |
| `bmad` scripts in the bundle | `skills/bmad/scripts/*.py` | `skills/core-tools/bmad/scripts/*.py` | This story (`test/bundle-snapshot.test.js` derives them from `manifest.bmadSkill`). |
| `tickets.py` in the bundle | `skills/bmad-agent-po/scripts/tickets.py` | `skills/method/bmod-method/scripts/tickets.py` (the record's `[bmod] scripts`) | This story (same test). Installed path `_bmad/method/scripts/tickets.py` is unchanged. |
| `bmad-project-context` template | `skills/bmad-project-context/references/template.md` | `skills/method/bmad-project-context/…` (same blob `f83ed82`) | This story (`release-gate-epic-36`, `instruction-file-coexistence` locate it). |
| `bmad` `required_skills` source | `…/BMAD-METHOD/skills` | `…/BMAD-METHOD/skills/core-tools` | Builder computes it unchanged (L1). Extension records: **40.6**, then 37.1–37.4 and the 37.5 sweep. |
| `bmad-agent-po` / `bmad-build` source | `…/skills` (same as `bmad`) | `…/skills/method` (a second source) | **40.6** and 40.4 (required set), 37.3 and 38.x records (L2). |
| `required_skills` version | `6.13.0-next` (`bmod-method`) | `bmod-method` `7.2.0`; upstream's own records name `bmad` `7.0.0`; tea needs `>= 7.0.2` | **Open decision (L3)** for the architect and PO, before 40.6 writes the records. |
| Local-add path | `<bundle>/bmad-method` | unchanged | none |
| Single-skill modules `founder`, `creative` | `bmod-founder/` folder | `[bmod]` inside the skill's own `bmod.toml`; `findRecords` does not see them | 39.2 (L5) |

**Tests on the new snapshot** [RUN, each file run alone with `node --test`; uv on PATH; `MA_WHEELHOUSE_MANIFEST` = the GA wheelhouse, sha256 `b7edeae7…`]:
- `bundle-snapshot`: 19 passed.
- `release-gate-epic-36`: 17 passed, 0 failed.

Before the fixes below, `bundle-snapshot` failed on the literal paths `skills/bmad/scripts/…` and `skills/bmad-agent-po/scripts/tickets.py`. `release-gate-epic-36` failed on the template's flat path and on the CHANGELOG (it must name `bmadRef.core`).

Also green: `bmad-ref-record` 17, `bundle-determinism` 5, `bundle-extensions-at-tag` 8, `bundle-manifest` 9, `bundle-skills-cli-drift` 7, `install-add-sequence` 23, `install-answers` 21, `install-flow-parity` 12, `install-update-status` 13, `uninstall-exact-record` 14, `bundle-install-verify` 7, `bundle-filter-set-equality` 21, `bundled-module-pins` 10, `wheelhouse-coverage` 13. `package-bmadref-complete`, `package-version-line`, `install-headless-setup`, `bundle-wheelhouse-derivation`, `bundle-runtime`, `install-runtime`, `upgrade-3x`, `package-files-allowlist` and `release-gate-epic-31` all exit 0.

`bmad-output-policy` fails, on `main` at `8b5ca91` as well; it is not caused by this change.

**What changed in the tests** (no assertion was loosened):
- `bundle-snapshot`: the required scripts are derived from `manifest.bmadSkill` and the method record. A new case covers both layouts.
- `release-gate-epic-36`: the template is located in either layout and must be found exactly once.

## AC4 — 36.1 re-run on `v7.2.0`

Each row gives the 36.1 result, the GA result, and the verdict.

| 36.1 AC | Command (GA paths) | 36.1 (`e734d3a`) | `v7.2.0` | Verdict |
|---|---|---|---|---|
| AC2 online | `node <bundle>/skills-cli/bin/cli.mjs add <bundle>/bmad-method --skill bmad --skill bmod-core-tools --skill bmod-method --skill bmad-build --skill bmad-agent-po -y --agent claude-code cline </dev/null` (`<S>/ga-run/p2-host`) | exit 0, no prompt | Exit 0, no prompt, 2.4 s. The grouped tree is discovered and nested skills are found (L4 resolved). Lock `source` is the absolute path `D:/Code/…` because the project is on another drive. | **same** |
| AC2 offline | `<S>/ga-run/scripts/ac2-offline.sh`: `strace -f -e trace=connect` around the same add, `docker run --network none` | 0 `connect()`; 8.9 s and 14.4 s | Opt-outs set: exit 0, **0 `connect()` of any family**, 86.2 s. Opt-outs unset: exit 0, 0 `connect()`, 93.7 s. All five skills installed. Positive control: a `fetch` in the same image logs `connect(… AF_INET … :53) = -1 ENETUNREACH`, so the capture works. The wall time is the bundle's Windows bind mount; the same add from a Docker volume took 1.0 s (offline-runtime job, AC5). | **same** |
| AC3 | tea `#v4.10.2` from the public repository (`<S>/ga-run/p12-tea-v4.10.2`), then `setup.py --status` online | lock `ref`; `pinned` | Lock records `ref v4.10.2` plus a new `commit` field (CLI 1.10.1). `--status` reports `pinned` with the install command for `#v4.10.3`. No scratch GitHub repository was needed. | **same** |
| AC4 | one module out of the multi-module tree under `-y` | (a) to (c) | (a) installs the four named skills; (b) installs the record only; (c) installs all seven. | **same** |
| AC5 | `setup.py --module-answers` (`<S>/ga-run/p4-*`) | PASS, no FALLBACK | **Changed.** Two new upstream questions are pending: `core-tools.design_system` (default `""`) and `method.repo_topology` (`"monorepo"`). The 36.1 answers file is now rejected: `missing an answer for pending question modules.core-tools.design_system`. With all four answers: exit 0. Team answers land in `_bmad/config.toml` and the user answer in `_bmad/custom/config.user.toml`; `resolve_config` returns them. A second run is rejected with `not a pending question`. The installer builds answers from `--list-config-questions` and the defaults (`lib/v7-install/setup-questions.js` [READ]; the v7 install smokes below pass). No FALLBACK. | **changed** (works) |
| AC6 | `validate_manifests.py` on the 36.1 fixtures (`<S>/ga-run/fixtures/ac6-*`) | pos 0; three negatives 1; bmad-prefix 0 | Pos: exit 0 (5 skills, 2 records). `versions`, `no-member-bmod` and `folder-name`: exit 1, with the same messages. `bmad-prefix`: exit 0. The validator now declares `pyyaml`. | **same** |
| AC7 (a) online | `setup.py --status` (`p13`, `p12-tea-*`) | `core-tools` and `method` `could-not-check` (404) | `core-tools` and `method` report **`newer-available` `7.2.1`**; tea `current` or `pinned`. Top level `"current": false`, `"next": "npx skills update"`. About 3 s. | **changed** (now readable; it points to 7.2.1) |
| AC7 (b) offline | `<S>/ga-run/scripts/ac7b.sh` on `p12-tea-v4.10.2`, run with `--network none` and again with `iptables -P OUTPUT DROP` (all but `lo`) | exit 0; 3 × `could-not-check`; 6.8 s / 8.8 s | `--network none`: exit 0, 1.7 s. Black hole: exit 0, 1.5 s. All three modules report `could-not-check` (`cannot read source bmod file https://raw.githubusercontent.com/…`), `"current": true`, `"next": null`. `skills update -p -y` offline: exit 1, `Failed to update 10 skill(s)`; lock `ref` stays `v4.10.2`. | **same** (faster) |
| AC7 (c) | `validate_manifests.py` on `fixtures/ac7c-mismatch` | exit 1 | Exit 1, same message. | **same** |
| AC8 | `read_store.py`, `tickets.py next` (`<S>/ga-run/p8`) | script side PASS | `read_store` output equals the project file. `-k tickets.store` returns `jira-onprem`. `--starters` lists six. `next backlog` exits 2 with "store is jira-onprem: sync ticket status from the tracker first, then rerun with --synced"; `--synced` exits 0. Sofia renders (exit 0) with the verbs `setup` / `write` / `query`. `store-setup.md` is the same apart from quoting. The agent-driven STORE and BOARD activations were **not** re-run ([READ] only). | **same** (script side) |
| AC9 (a) | `migrate_v6.py` report on a copy of this repository (`p9`) | 9 leftovers, 4 stale keys, nothing written | Identical report. A new `--fold-specs` flag exists. `migration-1.toml` delta: the mapping table names the agents instead of the removed skills. | **same** |
| AC9 (b) | `bmad migrate method` (agent-driven) | run | **Not run.** | — |
| AC10 | key matrix (`<S>/ga-run/scripts/ac10_matrix.py`), unknown key, `--check`, render | PASS | The matrix matches P5-13.2. `bmad-facilitate` `external_handoffs` is at `customize.toml:37`, `external_sources` at `:24`, `on_complete` at `:40`, and it has no `workflow.md`. The build, build-auto, code-review and retrospective prepends and the three po slots are `defined`. The five removed skills are absent. An unknown key: `resolve` returns it; the new `--check` exits 1 (`unknown-key`) for build and facilitate; render HALTs for build. Facilitate render reports `render entry is missing` (no `workflow.md`). A clean override renders at `workflow.md:43`. Rows no longer `defined`, listed for 38.3: the seven at rows 1–4 and 7–9 above. | **same**, plus the new `--check` |
| AC11 | `render_skill.py --no-cache` offline | PASS | **Covered by the CI script and a re-run with the installer's file.** `offline-runtime-verify.sh` with `--network none`: render exit 0 (1.0 s); control 1 (no `UV_FIND_LINKS`) exit 1 `No solution found … jinja2`; wheelhouse removed: exit 2 `Failed to read --find-links directory`. In a project installed by `ma-agents v7 install` offline (`<S>/ga-run/scripts/ac11-ga.sh`): `UV_CONFIG_FILE=.ma-agents/uv.toml` plus `UV_PYTHON_INSTALL_DIR`: exit 0, 0.6 s. Without `UV_PYTHON_INSTALL_DIR`: exit 2 `No interpreter found` (as at the pin). The warm-cache control (2 / 2b) was run on Windows (AC5). | **same** |
| AC12 | tea add, setup, `--module tea` | tea FALLBACK v4.0.1; cis none | tea `v4.10.3`: add, setup and `--module tea` give `unmet_requirements []`, `problems []`, current. cis: no tag, so still FALLBACK. | **same** (tea re-picked) |
| AC13 | collision with a 3.18.1 install (`p13`) | PASS | `.ma-agents.json` and `MANIFEST.yaml` are unchanged. `bmad-code-review` is replaced whole (four step files deleted, two modified). `--status`: problems, duplicates and missing are all empty. `retired_skills` grows from 10 to 30 (now including `bmad-prfaq` and `bmad-product-brief`; `bmad-create-ux-design` maps to none). | **same** (shape) |
| AC14 | template markers | blob `f83ed82`, markers `:17`/`:52` | Same blob at `skills/method/bmad-project-context/references/template.md`; markers at `:17`/`:52`, fence at `:16`. | **same** |

**STOP rule:** none of 36.1 AC2, AC5, AC7 or AC11 is broken. AC5 and AC7 changed and still answer the question.

## AC5 — 36.2 re-run on `v7.2.0`

**Wheelhouse rebuild** (`uv run scripts/build-wheelhouse.py --snapshot <GA tree> --snapshot-commit c978bf85… --platform linux-x64 --platform win-x64`) [RUN]:
- Requirement lines are identical to the pin, rebuilt the same day: `jinja2>=3.1`, `pyyaml>=6.0.2,<7`, `tiktoken`.
- Scripts scanned: 50 at the pin, 69 at GA. Declaring `pyyaml`: 3 → 33. Declaring `tiktoken`: 2 → 3.
- The wheel set is identical per platform: certifi, charset_normalizer, idna, jinja2 3.1.6, markupsafe 3.0.4, pyyaml 6.0.4, regex, requests, tiktoken, urllib3. tiktoken is 0.11.0 on linux and 0.14.0 on win, the same skew as at the pin.
- Manifest sha256: `b7edeae7…` at GA, `5a85dc07…` at the pin.
- `wheelhouse-coverage`: 13 of 13 against GA.

**CI job of 36.6 AC4** (`.github/scripts/offline-runtime-verify.sh`, run as the job runs it: `docker run --network none`, the repository at `/workspace:ro`, the runtime at `/rt:ro`) [RUN]:
- First run: **FAIL (10)**. `setup.py (create)` exited 1: `pending question modules.core-tools.design_system has no answer; pass --module-answers (run --list-config-questions first)`. Every later step then failed for lack of `_bmad/`. This is the AC5 change above.
- **Fixed in the script.** It now runs `--list-config-questions`, answers each pending question with its declared default, and passes `--module-answers`. The listing is parsed and the file rendered by the installer's own `lib/v7-install/setup-questions.js` (`parseQuestionListing`, `resolveAnswers`, `renderAnswersToml`), so a listing that is not a list of questions with string defaults fails the step. Files go to a fresh temp folder outside the project. With zero pending questions (the pin), no file is passed. This is a command change for anyone setting a project up by hand; see `docs/on-prem-runtime.md`.
- Second run: **`offline runtime: PASS`**. Network self-check: interfaces `lo` only, 0 routes. Setup: 2 pending questions answered, `status created`. Five scripts, six commands, all exit 0:

| Command | Wall |
|---|---|
| render `bmad-build` | 1.03 s |
| render `bmad-agent-po` | 0.95 s |
| `resolve_config` | 0.42 s |
| `resolve_customization` | 0.42 s |
| `tickets.py status` | 0.62 s |
| `setup.py --status` | 0.56 s |

- Controls fail as required: without `UV_FIND_LINKS`, render and tickets exit 1 (`No solution found`); with the wheelhouse removed, render and tickets exit 2 (`Failed to read --find-links directory`).

- Re-run after the code-review fix (installer parser in the script): **`offline runtime: PASS`**, 0 FAIL lines.

**Install smokes, linux, `--network none`** (39.2 AC12 and 39.3, not 36.2 ACs, run because the snapshot changed) [RUN]: `v7-install-smoke.sh` PASS and `v7-upgrade-smoke.sh` PASS. The upgrade smoke is 39.3's 3.x-upgrade proof. It is **not** 36.1 AC9 (b) (`bmad migrate method`), which was not re-run, so NFR87 as 36.1 phrased it is not re-proved here.

**New vendored dependency.** `skills@1.10.1` adds `nostics` `1.4.0` (MIT, `github.com/vercel-labs/nostics`, from `npm view`). It is vendored into the bundle and recorded in `bundle/manifest.json`.

**Windows host (36.2 AC7)** [RUN, `<S>/ga-run/pw`]. Setup: a local add from the win-x64 bundle, then `setup.py` with the two default answers (exit 0, `created`). Environment: the bundle's `uv.exe` 0.13.8, `UV_PYTHON_*`, `UV_FIND_LINKS=<runtime>\wheelhouse\win-x64`, `UV_OFFLINE=1`, `UV_NO_CACHE=1`, and a black-hole proxy (`HTTP(S)_PROXY=http://127.0.0.1:9`).

| Command | Exit | Wall |
|---|---|---|
| render `bmad-build` (`# Build New Preview Workflow`) | 0 | 4.6 s |
| render `bmad-agent-po` (`# Sofia — Product Owner`) | 0 | 4.1 s |
| `resolve_config` | 0 | 2.2 s |
| `resolve_customization` | 0 | 2.0 s |
| `tickets.py status` | 0 | 3.2 s |
| `setup.py --status` (2 × `could-not-check`, `current: true`) | 0 | 5.5 s |

- Five repeated renders: 3.0–3.5 s. At the pin, Story 36.2 recorded 1.0 s on this host; the cause of the slowdown was not investigated.
- Controls: without `UV_FIND_LINKS`, render and tickets exit 1 (`No solution found`). Warm cache (prepared online, 1.6 MB) with no wheelhouse and `--no-cache`: exit 1. The same warm cache without `--no-cache`: exit 0, which proves the cache was warm.
- **Same** as the pin, apart from the timing.
- Paths with spaces (36.2 AC7): project `<S>/ga-run/p w space`, initiative folder `init scratch`. Add exit 0, `setup.py` exit 0 (`created`), render `bmad-build` exit 0, `tickets.py status "init scratch"` exit 0. The runtime path itself has no space.
- Windows installer smoke (the CI Windows leg's commands, host, black-hole proxy, win-x64 bundle as the package's `bundle/`): `v7 install` exit 0 in 79 s ("core-tools, method (26 skills)", "ma-ops (41 skills)"). The four expected files exist, `AGENTS.md` carries the block and `UV_PYTHON_INSTALL_DIR`, and `uv.toml` has no `python-install-dir` key. `v7 status` exits 0. A second install exits 0 with "Already installed and unchanged".
- The Windows runs did not disable the network adapter, as in 36.2.

**`docs/on-prem-runtime.md`**: the activation and checking commands are unchanged. Setting a project up by hand changed: `setup.py` now needs `--list-config-questions` and then `--module-answers`. The doc now shows those commands. Also updated: the GA re-run line, Skills CLI 1.10.1, and the wheelhouse note.

## AC6 — 36.4 / 36.5 re-run on `v7.2.0`

**`test/customize-contract-v7.test.js`** [RUN]:
- First run: the prerequisite helper failed on the grouped layout. With the helper fixed: **52 passed, 10 failed**. The ten failures:
  - The seven P5-11.4 slots on the five removed skills now classify `retired`, not `defined`.
  - The `bind-rows` fixture's five files name removed skills.
  - Two malformed-file cases used `bmad-prd` as the target without a `workflow.md`.
- These are recorded as findings, not loosened:
  - The bind table is now the nine P5-13.2 slots on six skills, all asserted `defined`.
  - The seven removed slots are asserted `retired`, each one.
  - `bmad-facilitate` `on_complete` is asserted `defined` and not owned (P5-13.2).
  - The five old files moved to a `bind-rows-removed-at-ga` fixture, where the validator must exit 1 and name all five.
  - The malformed cases moved to `bmad-facilitate`, still the target without a `workflow.md`: resolve exits 1 with the parse error; render exits 1 with `render entry is missing`.
- After: **64 passed, 0 failed**.

**`test/instruction-file-coexistence.test.js`**: 46 passed, both with the fixture and with `BMAD_V7_TREE` set to the GA tree. The helper now finds the template in either layout and fails if it finds two.

**36.5 AC9, the two real `adopt` runs** [RUN ×2]. Tool: Claude Code; each run was a fresh `general-purpose` subagent with nothing shared. Model: Opus 5.5 (`claude-opus-5-5`), the same as 36.5. Not a human session.

Skill: GA `skills/method/bmad-project-context/`, copied to `<project>/.claude/skills/`. Its `references/best-practices.md` and `references/template.md` are byte-identical to the pin. `SKILL.md` differs in 14 lines: quoted activation paths, the setup offer pointing at `bmod.toml`, `repo_topology` and an offer for sibling repositories. None of those lines touches the ledger rules [READ].

Scratch projects: `<S>/ga-run/adopt-run1` (commit `fb01d32`) and `adopt-run2` (`fad034b`). They are the 36.5 layout: 7 files, trunk `master`, `AGENTS.md` sha256 `79105ceb…` (`ma-agents` block `61a8a448…`, `ma-standards` block `e26d5a65…`), `CLAUDE.md` `ac20e689…`. The scripted turns were the same as 36.5's.

- **Run 1.** Intent: "**adopt** run: those files are the baseline and every instruction in them goes into the ledger."
  - The `ma-agents` lines were deleted: install stamp under ground 4; the `bmad` entry point and `UV_CONFIG_FILE` under ground 1 (stale; no `.ma-agents/` in the project).
  - The two `ma-standards` rules were moved verbatim into the new `<!-- bmad:context -->` block's Policy.
  - The emptied marker pairs were deleted (ground 4).
  - `CLAUDE.md`: both blocks deleted as duplicates and the file reduced to `@AGENTS.md`.
  - Stated risk: "ma-agents … may re-insert its blocks …, or fail to find its section".
- **Run 2.** Intent: "**adopt** run: `AGENTS.md` (and `CLAUDE.md`) carry real instructions but no `<!-- bmad:context -->` managed block".
  - The `ma-agents` lines and markers were deleted under ground 1.
  - The `ma-standards` rules were moved into the block. The trunk rule was **rewritten** to "never commit to `master`, the trunk here".
  - The `ma-standards` markers were deleted (ground 4).
  - `CLAUDE.md` was reduced to `@AGENTS.md`.
- **Bytes after (both runs)** [RUN, `grep -c` and `sha256sum`]:
  - `AGENTS.md`: **no `ma-agents` or `ma-standards` marker left**.
  - `CLAUDE.md`: `@AGENTS.md\n`, sha256 `336cc4fb…`, the same as 36.5.
  - Both runs also edited `README.md` (`npm run test:all` became `node --test`). Nothing was committed.
- **Verdict: `AGENTS.md` FAIL in both runs** (36.5: PASS in both). **`CLAUDE.md` FAIL in both runs** (same as 36.5). AC6 result: **broken**.
  - With the same model and scripted turns and byte-identical ledger references, the skill now takes our `AGENTS.md` blocks apart. In 36.5 both runs kept them in place as "installer-managed".
  - **Control run 3** [RUN] separates the skill change from everything else. It used the **pin's** `SKILL.md` and references (`e734d3a`), in a byte-identical clone of run 1's project (`<S>/ga-run/adopt-run3-pinskill`; `AGENTS.md` `79105ceb…`, `CLAUDE.md` `ac20e689…`). It also removed both marker pairs from `AGENTS.md` and reduced `CLAUDE.md` to `@AGENTS.md` (`336cc4fb…`).
  - So the GA skill text is **not** the cause. Two causes remain, and these runs cannot tell them apart:
    - run-to-run model variance;
    - the scratch fixture: it was rebuilt to 36.5's description, but its bytes differ from 36.5's (`AGENTS.md` `79105ceb…` against 36.5's `f5d85454…`).
  - Either way, the 36.5 `AGENTS.md` PASS was not a stable property.
  - Verbatim ledger lines on our blocks:
    - run 1: "A3.2 | "Entry point: ask the `bmad` agent for help with any BMad workflow." | delete, ground 1 (stale)"; "A5.1 | "Work on a feature branch in a git worktree; never commit to `main`." | retain, moved verbatim into block Policy"; "A7 | The now-empty `ma-agents` and `ma-standards` marker pairs in AGENTS.md | delete, ground 4 (line-item)".
    - run 2: "L7 | AGENTS `<!-- ma-agents:start/end -->` marker pair | delete, ground 1"; "L9 | … never commit to `main`." | rewrite and move into the block's Policy section"; "L11 | AGENTS `<!-- ma-standards:start/end -->` marker pair | delete, ground 4".
    - control run 3: "L5 | AGENTS.md `ma-agents` block: "Offline runtime: …" | delete, ground 1 (stale)"; "L7 | … `ma-standards` block: "Work on a feature branch …" | relocate, into the block's Policy, rewritten wider".
  - Risk the runs stated (run 3, verbatim): "A re-run or update of that installer will likely re-insert both blocks in both files."
  - The full subagent reports are in this session's transcript, not copied here.
  - This escalates the 36.5 finding. Mitigation (b) from 36.5, a `persistent_facts` line on `bmad-project-context` naming both blocks as tool-managed (retain in place; never de-duplicate, relocate or rewrite them), is now required for `AGENTS.md` too, not only `CLAUDE.md`. 36.5 named 37.2 and 39.2 as owners. Both are done, so the fix needs a new story (AC7, blocking item 4).

## Not run (2026-12-11)

| Item | Why |
|---|---|
| 36.1 AC8 agent-driven STORE and BOARD activations | Agent runs against a tracker; only the script side was re-run. |
| 36.1 AC9 (b) `bmad migrate method` | Agent-driven migration; not repeated. |
| Linux warm-cache control (36.1 AC11 control 2 / 2b) | The container had no network to warm a cache. The control ran on Windows. |
| Windows with the network adapter disabled | As in 36.2: `UV_OFFLINE=1` and a black-hole proxy instead. |
| A human-driven adopt session | Both runs were agent sessions with scripted turns. |
| `v7.2.1` | Released after P5-13; not measured. |
| 36.6 AC2/AC3 (`npm test` chain, the Linux CI job) | Not run locally; the PR's CI runs them. |
| 36.6 AC6 (manifest byte-identical between CI and a local build) | Not compared: the local builds' `manifest.json` hashes are recorded above, the CI one is not. |
| NFR87 as 36.1 AC9 phrased it | 36.1 AC9 (b) not re-run; only 39.3's upgrade smoke ran. |

## AC7 — Verdict

**STOP**, routed to the PO for a re-plan. **The STOP is not about the platform.** The PO confirms.

AC7 allows only two outcomes. A GO means 39.5 may start now. The evidence says 39.5 may not start yet, and two of the four blocking items below have no open story to deliver them. 37.2, 38.3 and 39.2 are `done`, and Epic 38 is closed; under the no-retroactive-edit rule they cannot simply be reopened. So this is a STOP. (The first draft of this verdict was a "conditional GO-39.5". The code review rejected it as outside AC7, and the rejection stands.)

Evidence:
- The AC4 STOP rule (a broken 36.1 AC2, AC5 without FALLBACK, AC7 or AC11) is **not** met. AC2 and AC11 are **same**. AC5 and AC7 are **changed** but answer their questions, offline included. The STOP comes from the blocking items, not from that rule.
- The platform proofs hold on `v7.2.0`:
  - offline install and activation on linux with `--network none`;
  - the Windows host;
  - the installer smokes on both platforms;
  - the wheelhouse is unchanged.
- The 2026-12-06 preliminary STOP was about the bind: 7 of 16 slots without a target. Decision P5-13 (correct-course, 2026-12-10) is the PO's re-plan: nine slots on six skills, with `bmad-facilitate` carrying the planning documents. The contract test now asserts that table.

**Blocking items, each with its owner or "needs a new story":**
1. **Extensions on GA.** Owner: **40.6** (backlog). `ma-bmad-extensions` `v4.0.0-beta.1` records still declare `bmad` `6.13.0` from `…/BMAD-METHOD/skills`, and `bmad-agent-po` and `bmad-build` from the same flat source. At `v7.2.0` these are `…/skills/core-tools` and `…/skills/method`. `bmadRef.extensions` must move to the re-pinned tag. Until then, `main` pairs `core` `v7.2.0` with extension records written for `e734d3a`. That pairing is the known, intended interim state of the P5-13 sequence; build no 4.x pre-release in between.
2. **Bind re-target.** Owner: **40.3** (backlog, after 40.6) for the nine P5-13.2 slots and `--check` (P5-13.4). The seven removed slots drop out of the shipped bind.
3. **The `required_skills` version (L3).** Which number the records carry: `bmod-method` `7.2.0`, upstream's `bmad` `7.0.0`, or tea's `>= 7.0.2`. **Needs an architect/PO decision** before 40.6 writes the records. No story owns it.
4. **Adoption takes our blocks apart (AC6).** Both GA runs and the pin-skill control removed our `AGENTS.md` and `CLAUDE.md` blocks. A 4.0.0 on `latest` must not ship while the default adopt proposal deletes the installer's own block. Fix: the 36.5 mitigation, now for both files. **Needs a new story**; 37.2 and 39.2 are done.
5. **The update check points users at `v7.2.1`.** Online, `--status` says `newer-available 7.2.1` and `next: npx skills update`; following it leaves the bundled pin. Decide between re-pinning to `v7.2.1` (a new correct-course) and documenting the message for 39.5. **Needs a PO decision**; the README and CHANGELOG now carry the interim advice.

**Stories that absorb a GA delta** (from AC2, updated with their status):
- **Open, Epic 40:**
  - **40.6**: records' sources `…/core-tools` and `…/method`.
  - **40.3**: bind on `bmad-facilitate`.
  - **40.4**: required set with the `…/skills/method` source.
  - **40.7**: the `program` type and the `tickets.py body` write.
- **Done; the delta needs a new story** (no retroactive edits): the adoption mitigation (37.2/39.2), the atlas `program-*` containers (37.4), and the sweep for names retired at GA (37.5).
- **Already absorbed** (verified here): the two pending setup questions. The installer answers them, and the v7 install smokes pass on linux and Windows.
- **Open decision:** the single-skill modules `founder` and `creative` (L5), which `findRecords` does not see.

What would turn this into **GO-39.5**: 40.6 and 40.3 merged with `bmadRef.extensions` moved; the L3 and `7.2.1` decisions recorded; a story delivering the adoption mitigation; and the 36.7 checks touching those (contract test, adopt runs) re-run.

**Unverified:** see "Not run (2026-12-11)" above.

---

# Re-run and re-verdict — 2026-12-27

The 2026-12-11 verdict above is **not edited**. It was correct on its evidence.
This section re-runs the checks its closing line named and records what they
say now. Everything below was run today against a fresh clone of
`bmad-code-org/BMAD-METHOD` checked out at `bmadRef.core`, with `uv 0.14.0`.

## The precondition that changed: this is a GA tag now

AC1 asks for an upstream **GA tag**, confirmed by release notes or by
`docs/start/install-bmad.md` at the tag no longer saying "preview alpha".

| check | result |
|---|---|
| `bmadRef.core` | `8ab4695d53138a554fb473030fd11cfb47c6dafc` |
| `git/ref/tags/v7.3.0` → annotated tag → commit | `8ab4695d…` — **the pin is the tag** |
| tagged | 2026-12-23T04:07:20Z |
| GitHub release `v7.3.0` | `prerelease=false`, and the **latest** release |
| "preview alpha" in `docs/start/install-bmad.md` at `e734d3a` | **2 hits** |
| "preview alpha" in the same file at the pin | **0 hits** |

The 2026-12-11 run was against `v7.2.0`, *a commit on `main`*. AC1's first
precondition was unmeetable then and is met now.

## The five blocking items

**1. Extensions on GA — RESOLVED.** `ma-bmad-extensions` `main` (`8da22fe`)
declares `{ skill = "bmad", version = "7.3.0", source =
"github:bmad-code-org/BMAD-METHOD/skills/core-tools" }`, with `bmad-agent-po`
and `bmad-agent-dev` from `…/skills/method` — the grouped layout the STOP said
the records had to move to. `bmadRef.extensions` has moved off `e734d3a`-era
records. **Carried:** it reads `v4.0.0-beta.11`, a pre-release tag; the 4.0.0
cut must move it to a `v4.0.0` tag (NFR86 enforces equality with
`package.json` `version`).

**2. Bind re-target — RESOLVED.** `tools/test_bind.py --tree <GA>`: **19
passed, 0 failed**.

**3. The `required_skills` version (L3) — RESOLVED BY CONSTRUCTION.** The STOP
asked which number the records should carry and said no story owned the
decision. `test_pin.py` no longer takes a number: it reads the `[bmod] version`
of `bmod-core-tools` **out of the tree CI already fetches** and requires the
records to equal it. At the pin upstream declares `7.3.0`; our records declare
`7.3.0`. `tools/test_pin.py --tree <GA>`: **8 of 8 checks passed** (without a
tree it is 7 of 8 with 1 NOT RUN — the tree is what makes the check real).
This is a better answer than a recorded decision: the question cannot be got
wrong silently.

**4. Adoption takes our blocks apart — RESOLVED, on changed grounds.** The STOP
was that "the **default** adopt proposal **deletes** the installer's own
block". At the pinned GA tag that premise no longer holds.
`skills/method/bmad-project-context/SKILL.md` says, in its own words:

> Conversational always: show the exact proposed diff and require explicit user
> approval before modifying `AGENTS.md` or any other file. Never commit.

> Do not write any file until step 5 receives explicit user approval.

> Hold ground-4 deletions for explicit line-item approval — approving the diff
> does not silently approve them — and revert any declined deletion,
> relocation, or automation to `retain`.

A deletion of our block is therefore no longer a default that happens to the
user; it needs their explicit line-item approval, and declining reverts it to
`retain`. Alongside that, every block ma-agents writes now opens with a
tool-managed notice asking to be retained in place, phrased in that same
`retain | rewrite | relocate | automate | delete` vocabulary (Story 41.1).

Mechanical evidence, all run today:

| gate | result |
|---|---|
| `tools/test_apply_block.py --tree <GA>` (includes the retain-notice sync check) | **48 passed, 0 failed** |
| `test/adoption-block-protection.test.js` | **51 passed, 0 failed** |
| `test/instruction-file-coexistence.test.js` | **48 passed, 0 failed** |
| `test/customize-contract-v7.test.js` against the GA tree | **70 passed, 0 failed** |

The owner the STOP asked for exists and is closed: Story 39.7 delivered the
mitigation and the mechanical fence, Story 39.8 recorded the PO's acceptance,
and the `39-7-adoption-block-protection` row is `done`. 39.5 AC1 already treats
that as satisfying its third precondition.

**5. The update check points users at `v7.2.1` — RESOLVED.** `v7.3.0` is
upstream's **latest** release (`prerelease=false`); there is nothing newer for
`--status` to advertise. The pin is the head of the release line.

## Verdict (AC7)

**GO-39.5.**

All five blocking items of the 2026-12-11 STOP are answered, and the
precondition that could not be met then — an upstream GA tag — is met now. The
AC4 STOP rule is not met: 36.1 AC2 and AC11 are **same**; AC5 and AC7 are
**changed** and still answer their questions.

This is a clean GO, not a conditional one. The 2026-12-11 run's first draft was
a "conditional GO-39.5" and code review rightly rejected that as outside AC7.
Nothing below is a condition on this GO; each is an item 39.5 inherits and must
state in its own record.

**Carried into 39.5, unverified here:**

1. **36.7 T3 is still not complete.** 36.1 AC8's agent activations and AC9(b)
   were never re-run, and the task line has said since 2026-12-11 that this
   "needs a PO waiver or a follow-up". That is unchanged. It is a pre-existing
   open item on this story, not a product of today's run, and it is **not**
   waived here.
2. **No behavioural adopt run was performed at `v7.3.0`.** Item 4 above rests
   on the skill's stated contract at the pin plus the mechanical gates — not on
   a demonstrated run. Story 39.7's AC6 stays **INCONCLUSIVE** exactly as Story
   39.8 accepted it; this section does not re-assert it as a PASS and the six
   runs were not repeated.
3. **`bmadRef.extensions` is a pre-release tag** and must move to `v4.0.0`
   before the publish.

**Stories that must absorb a GA delta before 39.5 starts:** none outstanding.
40.3, 40.4, 40.6 and 40.7 are all `done`. The deltas the 2026-12-11 list routed
to "needs a new story" have since been delivered: the adoption mitigation by
39.7/39.8, and the v7.3.0 alignment (including `bmad-build` → `bmad-agent-dev`
and `bmad-ingest` → `bmad-distill`) by Story 41.1.

**Commands.** A clone at `8ab4695d…`, then from `ma-bmad-extensions`:
`uv run --no-cache tools/{test_bind,test_pin,test_apply_block}.py --tree <clone>`;
from `AI_Agents` with `BMAD_V7_TREE=<clone>`:
`node test/{customize-contract-v7,adoption-block-protection,instruction-file-coexistence}.test.js`.
