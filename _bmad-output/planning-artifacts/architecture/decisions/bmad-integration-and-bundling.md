# BMAD Integration & Offline Bundling — Architecture Decisions

> **Shard** of the [Architecture index](../../architecture.md). Content is verbatim from the
> pre-split document, except P5-11; the index carries the front matter, registers and reading order.
>
> Constrains prd/capabilities/bmad-integration-and-bundling.md.

---

## Decisions

### Decision P2-3: BMAD Extension Module Structure (FR52, NFR16-NFR17) **[SUPERSEDED by P2-9]**

**Decision:** Consolidated extension module in `lib/bmad-extension/`

All BMAD extension content ships as a single module:

```
lib/bmad-extension/
  module.yaml                         — extends-module: bmm, module identity
  module-help.csv                     — phase registration for extension workflows
  workflows/
    create-bug-story/                 — bug story generation from bug report (FR61)
      workflow.md
    add-sprint/                       — add sprint with capacity (FR68)
      workflow.md
    modify-sprint/                    — change/modify sprint (FR70)
      workflow.md
    add-to-sprint/                    — add stories/bugs to sprint (FR69)
      workflow.md
  agents/
    # Custom agents (full customization: persona + menu + critical_actions)
    bmm-sre.customize.yaml
    bmm-devops.customize.yaml
    bmm-cyber.customize.yaml
    bmm-mil498.customize.yaml
    # Built-in BMM agents (critical_actions only — no persona/menu override)
    bmm-pm.customize.yaml
    bmm-architect.customize.yaml
    bmm-dev.customize.yaml
    bmm-qa.customize.yaml
    bmm-sm.customize.yaml
    bmm-tech-writer.customize.yaml
    bmm-ux-designer.customize.yaml
```

**Deployment:** `bmad.js` copies `lib/bmad-extension/` to the BMAD installation directory as a registered extension module. The existing `lib/bmad-customizations/` content migrates into this structure.

**Survival:** The `extends-module: bmm` declaration in `module.yaml` gives the extension an independent identity. BMAD updates (`npx bmad-method install --action update`) preserve extension modules (NFR16).

**Affects:** `bmad.js` (extension deployment), `lib/bmad-extension/` (new directory), `lib/bmad-customizations/` (migrated into extension)

### Decision P2-6: Bundled BMAD Installation with Explicit Parameter Passing (FR74-FR76, FR123-FR127, NFR20-NFR21)

**Decision:** Bundle bmad-method as npm dependency, pre-clone external modules, and invoke bmad-method with explicit CLI parameters instead of silent mode

**Problem (original):** bmad-method's external module installation uses `git clone` to fetch modules (bmb, cis, tea, gds, wds) from GitHub into `~/.bmad/cache/external-modules/`. This fails in air-gapped environments. Additionally, `npx bmad-method` itself requires npm registry access.

**Problem (updated — FR123-FR127):** The current silent install (`--yes` flag) skips critical configuration: selected tools/platforms are not passed to bmad-method (OpenCode not configured even when selected in ma-agents), and paths with spaces break due to improper quoting in `execSync` calls. The fix is not to invoke setup skills programmatically — bmad-method already supports full parameterized invocation via CLI flags.

**Architecture — Bundling (unchanged):**

```
lib/
├── bmad-cache/                     — pre-cloned external module repos
│   ├── bmb/                        — bmad-builder module (full git repo snapshot)
│   │   ├── src/
│   │   ├── package.json
│   │   └── node_modules/           — pre-installed production dependencies
│   ├── cis/                        — bmad-creative-intelligence-suite
│   ├── tea/                        — bmad-method-test-architecture-enterprise
│   ├── gds/                        — bmad-game-dev-studio
│   └── wds/                        — bmad-whiteport-design-studio
```

**Architecture — Invocation (revised):**

ma-agents maps its collected installation answers to bmad-method CLI parameters:

```javascript
// In bmad.js — buildBmadArgs() constructs the full parameter list
function buildBmadArgs(installContext) {
  const bmadPath = require.resolve('bmad-method/tools/bmad-npx-wrapper.js');
  const args = [
    'node', `"${bmadPath}"`, 'install',
    '--directory', `"${installContext.projectRoot}"`,           // FR123: project path (quoted for spaces)
    '--modules', installContext.selectedModules.join(','),      // FR123: default bmm+tea+bmb+cis; gds/wds bundled but opt-in; override via --bmad-modules
    '--tools', installContext.selectedTools.join(','),          // FR123: e.g., "claude-code,cursor,opencode"
    '--user-name', `"${installContext.userName}"`,              // FR123: from ma-agents wizard
    '--communication-language', installContext.commLang,        // FR123: default "English"
    '--document-output-language', installContext.docLang,       // FR123: default "English"
    '--output-folder', installContext.outputFolder,             // default "_bmad-output"
    '--custom-content', `"${installContext.extensionPath}"`,    // path to lib/bmad-extension/
    '--yes',                                                    // FR126: skip prompts for params already provided
  ];
  if (installContext.isUpdate) {
    args.push('--action', 'update');                            // FR107: upgrade detection
  }
  return args;
}
```

**Parameter mapping table (FR123):**

| ma-agents collects | bmad-method flag | Source |
|---|---|---|
| Project path | `--directory` | Detected from cwd / package.json / .git |
| Selected platforms (claude-code, cursor, opencode...) | `--tools` | Interactive wizard or `--yes` defaults |
| BMAD modules to install | `--modules` | Default: `bmm,tea,bmb,cis`. The two design-studio modules `gds` and `wds` are **bundled but not installed** as part of an ma-agents installation — they ship in the offline cache and install without network access, but only when the user asks for them. (`automator` is `type: experimental` and is excluded from the bundle entirely.) Override: `--bmad-modules <csv>` for an explicit subset; `--bmad-modules` (bare) opens a multiselect prompt offering the bundled modules, `gds` and `wds` included. `bmm` is force-included in every path |
| User name | `--user-name` | Wizard prompt or system username |
| Communication language | `--communication-language` | Wizard prompt or "English" default |
| Document output language | `--document-output-language` | Wizard prompt or "English" default |
| Output folder | `--output-folder` | Always "_bmad-output" |
| Extension module | `--custom-content` | Always `lib/bmad-extension/` path |
| Fresh vs upgrade | `--action` | Detected: "install" if no `_bmad/`, "update" if exists |

**How this solves the three bugs:**
1. **OpenCode not configured** → `--tools` explicitly lists all selected platforms including opencode
2. **Spaces in paths** → all path arguments are quoted: `--directory "d:\My Projects\agents"`
3. **Silent install skips config** → `--yes` only suppresses prompts for parameters already supplied via flags — it doesn't skip configuration

**Default handling (FR125):** When bmad-method introduces new CLI parameters that ma-agents hasn't mapped, the `--yes` flag causes bmad-method to apply its own defaults for those parameters. No configuration is ever skipped — it's either explicitly provided by ma-agents or defaulted by bmad-method.

**Single wizard UX (FR126):** The user interacts only with ma-agents' wizard. bmad-method runs non-interactively with full explicit parameters. No second wizard prompt ever appears.

**CI/CD mode (FR127):** `npx ma-agents install --yes --force` → ma-agents uses its own defaults for all parameters → passes those defaults to bmad-method via the same `buildBmadArgs()` function → identical code path, just with pre-determined answers.

**Mechanism — 2 steps in `bmad.js` (cache + invoke):**

1. **Pre-populate cache:** Before calling bmad-method, copy `lib/bmad-cache/*` to `~/.bmad/cache/external-modules/` (only if target directory doesn't exist or `--force`). bmad-method's `cloneExternalModule()` checks `fs.pathExists(moduleCacheDir)` — if the cache directory exists, it skips git clone and uses the cached copy.

2. **Invoke bmad-method with explicit params:** `execSync(buildBmadArgs(installContext).join(' '))` — bmad-method is a direct npm dependency, resolved via `require.resolve()`. No `npx` download at runtime.

**Pre-cloned cache creation (build step):**
A new `npm run build:bmad-cache` script:
1. For each external module in BMAD's bundled module registry: `git clone --depth 1 <url> lib/bmad-cache/<code>/`. **The registry's PATH has moved across BMAD versions, but it has stayed YAML throughout** — `tools/cli/external-official-modules.yaml` (≤6.2.x) → `tools/installer/modules/registry-fallback.yaml` (6.3.0–6.6.x) → package-root `bmad-modules.yaml` (6.8.0; the in-package `registry-fallback.yaml` was retired in 6.7.0). The reader for the current pin is defined by Architecture Decision **P5-5**; modules are classified by a `type` field (include `type: bmad-org`, exclude `type: experimental`), `bmm`/`core` are built-in (absent from the registry) and never cloned, and `wds` is an active `bmad-org` module that is bundled
2. Run `npm install --omit=dev` in each cloned directory
3. Remove `.git/` directories to reduce package size
4. This script runs on a connected machine; the output is committed to the repo

**npm package size impact:**
- bmad-method: ~555 KB (v6.2.0 optimized — 91% smaller than 6.0.x)
- External modules: estimated 2-5 MB each with node_modules
- Total package size increase: ~10-20 MB — acceptable for enterprise/air-gapped use case

**Version pinning (NFR20):**
- `package.json` pins `bmad-method` to exact version: `"6.2.0"`
- `lib/bmad-cache/` modules are pinned at clone time
- Upgrading is a deliberate operation: update version pin, re-run `npm run build:bmad-cache`, test, release

**Affects:** `bmad.js` (cache pre-population + parameterized invocation), `package.json` (dependency pinned to 6.2.0), `lib/bmad-cache/` (5 modules incl. wds), build script

### Decision P5-9 (install-scope half) — see [project-knowledge-and-repository-layout.md](project-knowledge-and-repository-layout.md)

F26's install-scope thread (FR248–FR253, NFR76–NFR78) is decided in P5-9 alongside the binding architecture it depends on, because the two cannot be settled independently: a global install is only workable if a project can carry its own knowledge bindings. The install-scope rules are **P5-9.8**, with **P5-9.1–P5-9.4** supplying the binding mechanism they rely on.

Key consequence for this capability: the FR250 spike gates *how much* of global install ships, not *whether* the architecture holds. If bmad-method v6.10.0 cannot install user-level, ma-agents skills still install globally, BMAD stays project-scoped, and no part of P5-9.1–P5-9.7 changes.

### Decision P5-11: ma-agents 4.x: BMAD v7 modules, Atlassian overlay, thin offline installer (FR280–FR305, NFR84, NFR86, NFR87) (2026-11-07)

**Context — the platform.** ma-agents 4.x is a set of BMAD v7 modules plus a thin offline installer. BMAD v7 (upstream `bmad-code-org/BMAD-METHOD`) provides these mechanisms, and 4.x uses no others:

- **Module records.** A multi-skill module is a `bmod-<code>/` record folder holding `bmod.toml` (`[bmod]`: `code`, `version`, `update_source`, `skills`, `required_skills`, `recommended_skills`, install messages, `[[bmod.config_questions]]`), `help/help.md`, a stub `SKILL.md` that redirects to `bmad setup <code>`, and, where needed, `roster.toml` (agents and groups), `retired.toml` (`renamed`, `removed`) and `migration-<n>.toml`. Each member skill carries a `bmod.toml` with a `[skill]` table (`bmod`, `source`, optional `scripts`, `required_skills`, `recommended_skills`). `validate_manifests.py` checks manifests, membership, versions, retired names, help topics and the roster, and requires every record in one repository to carry the same version.
- **Install and setup.** Skills install with the Skills CLI (npm `skills`): `npx skills add <source> --skill <name>… -y --agent <tool>`, where `<source>` is a Git repository, a tag (`#<tag>`) or a local folder. `add` installs exactly the skills named with `--skill` (a module record alone pulls no member) and, without `--skill`, every skill of the source; it replaces a same-named skill folder whole and leaves other files in the target folder unchanged. The Skills CLI runs on Node ≥ 22.20 and needs its runtime dependencies (`tar`, `yaml`) installed beside it; `DISABLE_TELEMETRY` and `DO_NOT_TRACK` switch its telemetry off. `bmad setup <code>`, `bmad status` and `bmad migrate` are requests to the `bmad` skill inside a coding tool, not shell commands. `bmad setup <code>` asks the module's config questions and writes the answers; its scripted form is `uv run --no-cache <bmad>/scripts/setup.py --project-root … --skill <bmad> --module <code>`; `--list-config-questions` lists the pending questions and `--module-answers <file>` answers them without prompts, accepting only `[modules."<code>"]` tables and only pending questions. `--status` reports each module's version, scope and update state (`current`, `newer-available`, `pinned`, or `could-not-check`); the update check is an anonymous fetch of the record's `bmod.toml` from the `main` branch of its `github:` `update_source`, one module at a time with a 10 s timeout, so a private repository and a machine without network both report `could-not-check`. `bmad migrate` is an agent following a `migration-<n>.toml` (`detect`, `guide`) after the user approves its plan; it has no scripted form. Setup installs a member's declared `scripts` to `_bmad/<code>/scripts/`.
- **Configuration and customization.** Setup writes team answers to `_bmad/config.toml` and user answers to `_bmad/custom/config.user.toml`; `_bmad/custom/config.toml` holds human-authored team overrides; a skill reads them with one `resolve_config.py --key …` call (`core.*`, `modules.<code>.<key>`). Every config question has a mandatory `default` string. A skill's `customize.toml` is overlaid by `_bmad/custom/<skill>.toml`, parsed as one TOML document, and read through `resolve_customization.py`. `resolve_customization.py` returns a key the skill's `customize.toml` does not declare, while `render_skill.py` halts the skill's activation on it.
- **Activation.** Every skill activates through `uv run --no-cache … render_skill.py`; Python scripts declare their dependencies in PEP 723 headers.
- **Planning and tracking.** Work lives in the initiative store under `core.output_folder`: initiative, epic and story files indexed by `tickets.toml`, read and written by Sofia (`bmad-agent-po`) and `tickets.py`. `_bmad/custom/ticketing-store-config.toml` selects an external store through a starter TOML with `[tickets.types]` and `[tickets.status]` maps and the three verbs `setup`, `write` and `query`; a store with no starter is read from that file alone. On a tracker store `tickets.py next` refuses to run until ticket status is synced from the tracker and the call passes `--synced`. `bmad-build` writes `story-<slug>-plan.md`, and the plan owns story status.
- **Migration.** `bmad migrate` runs every module's `migration-<n>.toml` in `<n>` order; `bmad migrate method` moves a v6 project into the initiative layout and archives its tracking sources unchanged under `archive-v6/`.
- **Names.** A retired skill name, ours or upstream's, is never reused.

**Context — product constraints.** No package depends on another of our packages. A full install works with no network on linux-x64 and win-x64 hosts. ma-agents ships its own agents (Alex, Yael, Amit, Gadi) and workflows, including MIL-STD-498. Jira Server/Data Center and Confluence on-prem are first-class. An agentic epic orchestrator ships. One BMAD core commit is supported at a time.

**Decision.**

**P5-11.1 — Package map (FR285, FR286, FR287, FR295, FR305).** One repository, four modules, one installer. Every skill tracked in the repository belongs to exactly one module; a CI test fails on an unassigned or doubly assigned skill. The package map (`tools/package-map.toml`) is also the authority on what ships: every package-map skill is shipped by its module or the module carries `pending = "<epic>"` naming the epic that ships the rest; the test's `--complete` run fails on an unshipped skill without a marker, on an empty marker, and on a marker whose module ships every skill (stale), so the marker expires with the epic that removes it. `ma-knowledge-atlas` reads `initiative-*/` envelopes, `tickets/**/tickets.toml` entries and each `*-plan.md` `status` under `core.output_folder`, and no v6 key (FR305); it renders the `initiative-*/` folders and `backlog/` only — documents elsewhere under the output folder are not rendered — and an absent `tickets.py` is reported while the build continues with the `initiative-*/` folders present. The engine is Epic 29's bundle, copied unchanged as `assets/atlas.cjs` and run with `node` by the member's PEP 723 entry script `scripts/build_atlas.py`, which stages the store for it; the engine is an asset, not a `[skill] scripts` entry.

| Module (code) | Member skills | Config questions | `retired.toml` at first release |
|---|---|---|---|
| `bmod-ma-ops` (`ma-ops`) | **Agents** (in `roster.toml`, group `ops`): `ma-agent-sre` Alex, `ma-agent-cyber` Yael, `ma-agent-devops` Amit, `ma-agent-sqa` Gadi. **Workflows:** `sre-check-deployment-status`, `sre-check-secrets`, `sre-check-system-status`, `sre-day-2-ops`, `sre-deployment-strategies`, `sre-fix-deployments`, `sre-gitops-status`, `cyber-generate-certs`, `cyber-immunity-estimation`, `cyber-security-audit`, `cyber-vault-secrets`, `cyber-verify-docker-users`, `cyber-verify-image-signature`, `cyber-vulnerability-scan`, `devops-configure-infrastructure`, `devops-disconnected-deployment`, `devops-docker-compose-setup`, `devops-manage-helm`, `devops-sign-docker-image`, `sqa-audit`, `sqa-ieee12207`, `sqa-requirements-quality`, `mil498-ocd`, `mil498-requirement-quality`, `mil498-sdd`, `mil498-sdp`, `mil498-srs`, `mil498-ssdd`, `mil498-sss`, `mil498-std`, `create-hardened-docker-skill`, `docker-hardening-verification`, `docker-image-signing`, `verify-hardened-docker-skill`, `self-signed-cert`, `ma-ops-dev-epic` | none | `renamed = [{ from = "bmad-dev-epic", to = "ma-ops-dev-epic" }]` |
| `bmod-ma-standards` (`ma-standards`) | `cpp-best-practices`, `cpp-concurrency-safety`, `cpp-const-correctness`, `cpp-memory-handling`, `cpp-modern-composition`, `cpp-robust-interfaces`, `csharp-best-practices`, `python-best-practices`, `python-dependency-mgmt`, `python-security-skill`, `js-ts-dependency-mgmt`, `js-ts-security-skill`, `vercel-react-best-practices`, `cmake-best-practices`, `logging-best-practices`, `opentelemetry-best-practices`, `code-documentation`, `code-review`, `test-generator`, `test-accompanied-development`, `git-workflow-skill`, `commit-message`, `auto-bug-detection`, `ai-audit-trail`, `document-revision-history`, `skill-creator`, `project-context-expansion`, `open-presentation` (training deck under its `assets/`; the 3.x deck ships unchanged in 4.0.0-beta, a 4.x deck is a later content change), `ma-standards-apply` | none | empty |
| `bmod-ma-knowledge` (`ma-knowledge`) | `ma-knowledge-atlas` | `atlas_output` (default `""` = `{output_folder}/knowledge-atlas`, resolved at activation; scope `team`) | `renamed = [{ from = "bmad-knowledge", to = "ma-knowledge-atlas" }]` |
| `bmod-ma-atlassian` (`ma-atlassian`) | `ma-atlassian-bind`, `ma-atlassian-confluence-plan`, `ma-atlassian-confluence-record-root-page` | the nine questions of P5-11.9 | empty |

> *Revised 2026-12-06 by Decision P5-12: the `ma-atlassian` row's config questions are the **five** of P5-12.6, not the nine of P5-11.9.*

`ma-agents` (npm, 4.x) is the installer of P5-11.10 and ships no skill content of its own.

Owned skill names never start with `bmad-`; that prefix belongs to upstream. Each module's `retired.toml` records every later rename or removal in the same release that makes it. Known deviation, kept: `project-context-expansion` edits `project-context.md`, a file upstream `bmad-project-context` calls retired; the skill hands off to `bmad-project-context` when the file is absent, and the sweep does not flag the name. `help/help.md` in each record describes the module's skills and their entry points; `bmod-ma-ops/roster.toml` gives each agent `code`, `skill`, `name`, `icon`, `title` and a two-sentence `persona`, and group `ops` holds all four.

**P5-11.2 — Repository and versioning (FR285, FR297, FR302, NFR84, NFR86).** The repository `ma-bmad-extensions` is a public GitHub repository, `github:mayafit/ma-bmad-extensions`: the upstream update check is an anonymous fetch, so only a public repository yields `current`, `newer-available` and `pinned` online, and the NFR84 `current` gate depends on it. It holds a flat `skills/` folder: the four `bmod-<code>/` record folders and every member skill side by side, each member with its `[skill]` table. All four records carry one version (one semver line for the repository); a change to any module bumps it, and a tag marks each release. `update_source` and every member `source` are `github:mayafit/ma-bmad-extensions/skills`, in the repository and in the bundle alike; `bundle build` copies the tag's files unchanged and re-runs `validate_manifests.py` on the snapshot. Offline, `setup.py --status` reports the update state `could-not-check` for every module, taking up to 10 s per module in sequence where name resolution or a proxy stalls, and the installer's `update` command works from its own record and the bundle. An organisation that mirrors the repository on its own Git host installs from that host's URL with the Skills CLI; the recorded source stays `github:` (FR297). Each record declares `required_skills = [{ skill = "bmad", version = "6.13.0", source = <core source> }]`, the version `bmod-method` declares at `bmadRef.core`; `bmod-ma-ops` and `bmod-ma-atlassian` add `bmad-agent-po` and `bmad-build` from the same source. `<core source>` is tied to `bmadRef.core`: it is the BMAD-METHOD folder that holds `bmad` in the snapshot, `github:bmad-code-org/BMAD-METHOD/skills` at the initial `bmadRef.core`. Upstream `main` groups `skills/` into one folder per module (`skills/<module>/…`, records declaring `update_source = "github:bmad-code-org/BMAD-METHOD/skills/<module>"`); a move of `bmadRef.core` onto that layout changes the bundle layout, every `required_skills` source and the local-add path in one release, and the builder reads the path from the snapshot, never from a literal.

Three version lines exist and `package.json` `bmadRef` ties them: the installer's own semver (4.x), the extension repository's semver and tag (`bmadRef.extensions`; `""` until the installer bundles a tag, then `v4.0.0-beta.1`, the first tag of the line), and upstream (`bmadRef.core` commit, `bmadRef.skillsCli` npm `skills` version, `bmadRef.tea`, `bmadRef.cis` tags). The 4.x line is a public beta since 2026-11-15: the installer's `package.json` and every extension record carry `4.0.0-beta.1`, beta pre-releases are `4.0.0-beta.N`, a beta may be published to npm under dist-tag `beta` (nothing is published at `beta.1`), and `4.0.0` on `latest` follows the GA gate (P5-11.5). The installer repository `mayafit/AI_Agents` is public, like the extension repository, and `Test chain (Linux, uv)` is a required status check on its `main`. `ma-agents status` prints installer version, extension version, core commit and Skills CLI version, then the output of `setup.py --status`.

**P5-11.3 — Inter-module independence (FR288, FR303, NFR84).** `required_skills` names only upstream skills: `bmad` core for every module, plus `bmad-agent-po` and `bmad-build` for `ma-ops` and `ma-atlassian`, whose skills call `tickets.py` and `bmad-build`. `ma-knowledge-atlas` and `auto-bug-detection` check for `_bmad/method/scripts/tickets.py` at activation and report its absence. A CI validator resolves every owned `customize.toml` and every file bind writes through the pinned `resolve_customization.py`, checks that every bound slot exists at `bmadRef.core`, and fails on any key a target's `customize.toml` does not declare, because `render_skill.py` halts the target skill on it (FR303). Its placeholder check (a bare `{name}` other than `{project-root}` / `{skill-root}` in a rendered `.md`) exempts fenced code: a brace inside a code sample is literal text, not a placeholder. The validator shipped by 36.4 flags those braces, so the ported standards skills escape them as `{{ '{' }}`; the fence exemption is a pending ma-agents fix, after which the escapes go. Cross-module references between our modules are declared: a skill of one module that calls a skill of another names it in its record's `required_skills` or `recommended_skills` with an explicit `source`, and the sweep fails on an undeclared one. References to upstream skills shipped at the pin need no declaration beyond the `required_skills` entries above. `bmod-ma-ops` recommends `git-workflow-skill`, `code-review`, `js-ts-security-skill` and `python-security-skill` from `ma-standards`: `ma-ops-dev-epic` uses the first two, `cyber-vulnerability-scan` delegates to the last two and, when one is absent, says so once and scans with its own tools. Setup reports a missing recommendation and never insists. A skill that uses a recommended skill checks for it at run time, and when it is absent says so and continues without that step. Modules share no files: any reference text a module needs is authored in that module. A script never loads code from another skill or from an npm package by path; JavaScript and Python scripts resolve only files under their own skill or `_bmad/<code>/scripts/`. Every skill reads configuration only through `resolve_config.py` and customization only through `resolve_customization.py`. Skill names are unique across `ma-bmad-extensions` and the bundled upstream snapshot.

> *Revised 2026-12-10 by Decision P5-13: the target table below is nine slots on six skills at BMAD v7.2.0; the five skills it names that upstream removed are dropped.*

> *Revised 2026-12-06 by Decision P5-12. The bind mechanism, the target table and the Jira type/status maps below stay in force. What P5-12 replaces: every verb's REST form and the `*_mcp_server` switch (P5-12.1, P5-12.4), the unconditional Atlassian text each slot carries (P5-12.2, P5-12.7), and the `site` / `mcp_server` keys of the store file, whose answers FR300 deletes.*

**P5-11.4 — Atlassian overlay (FR289, FR290, FR291).** `ma-atlassian` changes other skills only through their customization slots. Its bind targets are fixed for the pinned core:

| Target skills | Section | Key | Role |
|---|---|---|---|
| `bmad-prd`, `bmad-architecture`, `bmad-facilitate` | `[workflow]` | `external_handoffs` | publish the output to the planning destination |
| `bmad-prd`, `bmad-architecture`, `bmad-facilitate` | `[workflow]` | `external_sources` | read the matching Confluence pages before drafting |
| `bmad-ux`, `bmad-product-brief`, `bmad-prfaq` | `[workflow]` | `on_complete` | publish the output to the planning destination |
| `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` | read the ticket's Confluence page |
| `bmad-agent-po` | `[agent]` | `persistent_facts` | Jira identity clause and the type/status map |
| `bmad-agent-po` | `[workflow]` | `board_after`, `store_after` | publish ticket pages to the tickets destination after a board or store change |

`ma-atlassian-bind bind` parses `_bmad/custom/<skill>.toml`, inserts each owned key into its existing `[workflow]` or `[agent]` table (creating the table header only when absent), and brackets each owned key line with the comment lines `# ma-atlassian:start <table>.<key>` and `# ma-atlassian:end`; the file stays valid TOML after every operation. When a key already holds a value the user wrote, it leaves the file unchanged and lists the collision in its report. Bind never writes a key the target's installed `customize.toml` does not declare; such a slot is reported as missing and left unwritten. Six targets — `bmad-prd`, `bmad-architecture`, `bmad-facilitate`, `bmad-ux`, `bmad-product-brief`, `bmad-prfaq` — have no `workflow.md` at the pin: they are `SKILL.md` plus resolver skills, so `render_skill.py`'s halt does not guard them and an undeclared key or an unparsable override passes silently (`resolve_customization.py` returns it, or the skill falls back to its defaults). Bind therefore validates its own output on every target, with or without a workflow file, and never writes into a file that does not parse: it reports and leaves it unchanged. A target that is not installed is reported and skipped. `unbind` removes only the lines it wrote. `status` lists both Confluence destinations, every target with its state (bound, collision, not installed), every required answer that is empty ("unbound: missing answer <key>"), and re-checks that each slot exists in the installed skill's `customize.toml`; a missing slot is reported by skill, section and key. Bind and unbind are idempotent. The user re-runs `bind` after installing a module or running `bmad setup`.

**Jira** is a Sofia ticket store. `ma-atlassian-bind` ships the starter `config/jira-onprem-ticketing.toml`. Sofia reads a store that has no starter in her own `config/` folder from the project file alone, so bind writes the whole starter into `_bmad/custom/ticketing-store-config.toml`, writing only keys the file does not yet define, each bracketed as above. The store file carries `[tickets] store = "jira-onprem"`, `site` (`jira_site`), `key` (`jira_project_key`), `mcp_server` (`jira_mcp_server`), the `[tickets.types]` and `[tickets.status]` maps below, and `[verbs]` `setup`, `write`, `query` (Sofia's verb set; `write` covers create, transition, assign and link), each with a REST form and an MCP form; the MCP form is used when `mcp_server` is non-empty, otherwise the REST form with the credentials already present in the user's environment; ma-agents stores no credential. Default maps, which a project changes key by key in its store file:

| BMAD type | Jira issue type |  | BMAD state | Jira status |
|---|---|---|---|---|
| initiative | (stays local) |  | backlog | To Do |
| epic | Epic |  | in-progress | In Progress |
| story | Story |  | review | In Review |
| spike | Task, label `spike` |  | done | Done |
| bug | Bug |  | dropped | Done, resolution Won't Do |

The identity clause (in `persistent_facts`) states: "my work" means `assignee = currentUser()`; when the authenticated account is a shared or service account, stop and ask for a personal identity.

**P5-11.5 — Target commit and GA gate (FR280, FR281, NFR84, NFR87).** 4.x targets exactly one upstream commit, `bmadRef.core` (initial value `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6`). Changing it is a deliberate release step: update `bmadRef`, rebuild the bundle, re-run the qualification gate, and repoint any skill reference that upstream renamed or retired in the same change, never carrying both names. The qualification gate runs per commit and records its verdict per commit: the NFR84 per-module gates, the offline runtime proof of P5-11.6 and the NFR87 upgrade test. Packages built on a commit that is not an upstream GA tag carry the beta pre-release suffix `4.0.0-beta.N` and may publish on the npm dist-tag `beta` (none is published at `beta.1`); `4.0.0` publishes on `latest`, as the on-prem release, only after the gate passes on a commit that upstream tags as GA.

**P5-11.6 — Python runtime offline (FR282, FR304).** The bundle carries, for linux-x64 and win-x64, the `uv` binary, a python-build-standalone 3.11 interpreter and a wheelhouse of every PEP 723 dependency declared by a bundled script, upstream's and ours, with the packages those dependencies require; `bundle build` derives the set by reading every header of the snapshot and of our extension scripts (`--extra-skills`), never from a fixed list. At the initial `bmadRef.core` the set is `jinja2` and `markupsafe` (`render_skill.py`), `pyyaml` (`tickets.py`, `scan_legacy_module.py`, our `migrate_v6_backlog.py`), and `tiktoken` with `requests`, `regex`, `charset-normalizer`, `certifi`, `idna`, `urllib3` (`bmad-toolsmith`'s `count_tokens.py` and `prepass.py`; `tiktoken` still falls back offline because it fetches its encoding at first use). Pins may differ per platform. The Windows interpreter is installed into the runtime with `uv python install 3.11 --no-bin --no-registry`, so no shim lands in `~/.local/bin` and nothing is written to the registry. The installer copies the host platform's runtime to `<project-root>/.ma-agents/runtime/` (project scope) or `~/.ma-agents/runtime/` (global scope). For its own uv calls it exports `UV_PYTHON_INSTALL_DIR`, `UV_PYTHON_PREFERENCE=only-managed`, `UV_PYTHON_DOWNLOADS=never`, `UV_FIND_LINKS`, `UV_OFFLINE=1` and `UV_NO_CACHE=1`, and it spawns uv only through one runner module, always as `uv run --no-cache` with an argv array (FR304). For later skill activations it writes `python-preference = "only-managed"`, `python-downloads = "never"`, `find-links = [<runtime>/wheelhouse/<platform>]`, `offline = true` and `no-cache = true` to `<project-root>/.ma-agents/uv.toml` (project scope), selected through `UV_CONFIG_FILE`, or to the uv user configuration file (global scope). uv has no configuration-file setting for the Python install directory, so `UV_PYTHON_INSTALL_DIR` stays an environment variable for activations too: the injected `ma-agents` block tells the coding tool to set `UV_CONFIG_FILE` and `UV_PYTHON_INSTALL_DIR`. `uv run --no-cache` ignores any uv cache, so the wheelhouse is the only package source offline. Proof, run in CI with no network and from a fresh shell per activation: `render_skill.py`, `resolve_config.py`, `resolve_customization.py`, `tickets.py` and `setup.py` activate from the bundle on both platforms.

**P5-11.7 — Epic orchestration via the ticket tree (FR292).** `ma-ops-dev-epic` orchestrates one epic of the initiative store: it reads the epic and its stories with `tickets.py` (on a tracker store it first asks `bmad-agent-po` to sync ticket status from the tracker, then calls `tickets.py next --synced`), orders them into dependency waves from `tickets.toml` `after`, asks `bmad-agent-po` to start each story, runs it through `bmad-build` (or `bmad-build-auto`), `bmad-code-review` and `bmad-review` with configurable model tiers, prepares a `bmad-walkthrough` for the user (attached to the story's result; a walkthrough is a human review and is not run unattended), asks `bmad-agent-po` to mark it done so the configured store moves its card, then runs an epic-level adversarial review gate followed by `[workflow] on_epic_complete` (default empty; a user instruction). It never edits a plan's status line and publishes nothing by default. Worktree handling and self-review use `git-workflow-skill` and `code-review` from `ma-standards` when installed (P5-11.3); without them it reports the gap and runs without those steps. It never bundles or invokes `bmad-loop`.

**P5-11.8 — Sprint functions via Sofia (FR296, FR294).** 4.x ships no sprint-file skills. Each 3.x sprint skill's function maps to the ticket tree:

| 3.x skill | 4.x equivalent |
|---|---|
| `my-next-issue` | Sofia "what's next" (with the Jira store: the identity clause applies) |
| `create-bug-story` | Sofia "file a bug" |
| `sprint-status-view`, `story-status-lookup` | Sofia's board; `tickets.py status`; the story's plan status |
| `generate-backlog`, `prioritize-backlog` | Sofia writes and orders entries in `tickets.toml` and `backlog/` |
| `add-sprint`, `modify-sprint`, `add-to-sprint`, `remove-from-sprint`, `close-sprint` | none; work is ordered by `tickets.toml` build order and `after`, and the board shows it |
| `cleanup-done` | none; done tickets stay in the tree and their plans hold status |

`auto-bug-detection` (in `ma-standards`) classifies code as delivered or in progress from the ticket store (`tickets.py`, plan status) and files a confirmed defect through Sofia "file a bug" when `bmad-agent-po` is installed; it checks for `_bmad/method/scripts/tickets.py` at activation and otherwise writes the report and says that no store is available.

`bmod-ma-ops/migration-1.toml` (3.x → 4.x). `detect`: `archive-v6/sprint-status.yaml` exists under an initiative, which is true only after `method`'s migration has archived the 3.x file unchanged under the initiative's `archive-v6/`. `guide`: run `uv run --no-cache _bmad/ma-ops/scripts/migrate_v6_backlog.py` (declared in `ma-ops-dev-epic`'s `[skill] scripts`). The script reads the archived copy and:

- writes each `backlog:` item that is not already a ticket-tree entry (matched by `v6_key`) to `{output_folder}/backlog/<type>-<slug>.md` carrying its `v6_key`, and the `sprints:` section to `archive-v6/sprints.yaml`; a 3.x tracker may hold only `development_status:`, and an absent `backlog:` or `sprints:` section is reported, not an error;
- maps the 3.x statuses `cancelled`, `wont-fix` and `optional`, which `method`'s status table does not map, to `dropped` on the matching entry's plan;
- resolves each (epic, id) collision deterministically and reports it: a `<N>-<M>-validation-report.md` file is a review record, archived under `archive-v6/` and never merged into a story plan; a tracking key and a story file that share `<N>-<M>` with different slugs are one story, joined by (N, M), `v6_key` keeping the tracking key; an epic with no `## Epic N:` heading in the epics file takes its story ids from the tracking keys; a story number with a letter suffix (`30-6a`, `30-6b`) keeps the suffix;
- sets the plan `status` of each moved 3.x bug file to a value `tickets.py` accepts;
- moves `_bmad/ma-skills/`, which `migrate_v6.py` does not report, to the initiative's `archive-v6/ma-skills/` when present;
- backs up under a short-named folder at the project root, so a backup path on Windows stays within MAX_PATH whenever its source path does.

It writes its report to `{output_folder}/migration-v6-v7/ma-ops-migration-1.md` listing every item moved, skipped (with the matching entry) or not mapped, every status mapped, every collision and its resolution, and each removed sprint skill with the Sofia request that replaces it. A re-run writes nothing already present; CI runs it twice on the NFR87 fixture.

> *Revised 2026-12-06 by Decision P5-12. The two destinations and `migration-1.toml`'s detect/guide shape stay in force. What P5-12 replaces: the nine config questions below, of which four are no longer asked (P5-12.6); the JavaScript publish engine, page tree and collision check, which are deleted, their page layout recorded as instruction text in P5-12.5; the installer's four required answers, now two; and `migration-1.toml`'s references to the removed answers, repaired under P5-12.8.*

**P5-11.9 — Confluence model (FR300, FR293, FR294).** Two Confluence destinations: **planning** (PRD, architecture, UX, brief, PRFAQ, facilitate outputs) and **tickets** (initiative, epic and story files, build plans). The module's config questions:

| Key | Default | Required | Scope |
|---|---|---|---|
| `jira_site` | `""` | yes | team |
| `jira_project_key` | `""` | yes | team |
| `jira_mcp_server` | `""` (REST with ambient credentials) | no | user |
| `confluence_site` | `""` | yes | team |
| `confluence_mcp_server` | `""` (REST with ambient credentials) | no | user |
| `planning_space` | `""` | yes | team |
| `planning_root_page` | `""` | no | team |
| `tickets_space` | `""` (same as `planning_space`) | no | team |
| `tickets_root_page` | `""` | no | team |

Every question declares `default = ""`, as setup requires. A required key left empty leaves the module unbound and `ma-atlassian-bind status` names it; the installer refuses `--yes` without the four required answers when `ma-atlassian` is selected. Setup writes the team keys to `_bmad/config.toml` and the user keys to `_bmad/custom/config.user.toml`. Store locations come from `core.output_folder` and `modules.ma-atlassian.*` only. The publish engine, page tree, override generator, collision check and `migrate_binding.js` are JavaScript scripts of `ma-atlassian-bind`, declared in its `[skill] scripts`, installed by setup to `_bmad/ma-atlassian/scripts/` and run with `node`. `ma-atlassian-confluence-plan` previews the page tree an initiative would publish, without writing. `ma-atlassian-confluence-record-root-page` records a created root page's id as the `planning_root_page` or `tickets_root_page` answer.

`bmod-ma-atlassian/migration-1.toml` (3.x → 4.x). `detect`: `_bmad-output/project-layout.yaml` exists, or a `_bmad/custom/*.toml` contains the 3.x `MA-AGENTS-START` marker. `guide`: run `node _bmad/ma-atlassian/scripts/migrate_binding.js`. The script reads `project-layout.yaml` and the 3.x override blocks, writes the module answers through `setup.py --module-answers` (team keys to `_bmad/config.toml`, user keys to `_bmad/custom/config.user.toml`), deletes the 3.x marker blocks, runs `ma-atlassian-bind bind`, and reports every key it mapped, asked for or could not map, under `{output_folder}/migration-v6-v7/ma-atlassian-migration-1.md`. When the 3.x binding names two requirement stores, it asks which becomes the planning destination. A re-run changes nothing on a migrated project; CI runs it twice on the NFR87 fixture.

**P5-11.10 — Installer sequence and ownership (FR283, FR284, FR297, FR298, FR299, FR301, FR302, NFR87).** `ma-agents` 4.x is a Node CLI (Node ≥ 22.20, the floor the bundled Skills CLI declares; `engines.node` `>=22.20.0`) with the commands `install`, `update`, `status`, `uninstall` and `bundle build` (maintainer).

- **Wizard** (each question has a flag, so `--yes` runs without prompts): install scope (`project` | `global`); coding tools, each mapped in `lib/agents.js` to a Skills CLI `--agent` value (a tool with no Skills CLI target is reported, not installed); modules (`core-tools` and `method` always; `toolsmith`, `founder`, `ma-ops`, `ma-standards`, `ma-knowledge`, `ma-atlassian` selectable; `tea` and `cis` only when `bundle/manifest.json` lists them, otherwise the recorded omission is printed; default selection `core-tools`, `method`, `ma-ops`, `ma-standards`, `ma-knowledge`); each selected module's pending config answers; additional module sources (a local folder or a Git URL, repeatable); IDE instruction injection (yes/no).
- **Flags:** `--yes`, `--scope`, `--tools a,b`, `--modules a,b`, `--answers <toml>` (the installer's own format: one `[<code>]` table per module), `--source <path|url>` (repeatable), `--bundle <dir>` (default: the package's own `bundle/`), `--no-inject`. With `--yes`, a pending question with no answer takes its declared default; when `ma-atlassian` is selected, `--yes` without its four required answers stops the install naming the missing keys.
- **Install sequence:** verify every item of `bundle/manifest.json` against its SHA-256 → copy the runtime, export the P5-11.6 environment and write the scope's `uv.toml` → copy `bundle/skills-cli/` (the `skills` package with its runtime dependencies) to `<scope>/.ma-agents/skills-cli/` and run `node <that>/<bin entry> add <bundle>/bmad-method --skill <name> … -y --agent <tool>` with `DISABLE_TELEMETRY=1` and `DO_NOT_TRACK=1` set and stdin closed, naming the module record and every member with its own `--skill` → the same for each selected module source → `setup.py --list-config-questions` (one `--root` per active skills folder), answer only the pending questions and write them as `[modules."<code>"]` tables to a temporary file → `uv run --no-cache <bmad>/scripts/setup.py --project-root . --skill <bmad> --module-answers <file>`, then delete the file → record every skill, agent target and source added in `<scope>/.ma-agents/install.json` → inject the `<!-- ma-agents:start -->` / `<!-- ma-agents:end -->` block, which lists the installed modules, the `bmad` entry point and the `UV_CONFIG_FILE` and `UV_PYTHON_INSTALL_DIR` settings → `status`. When `setup.py` rejects `--module-answers`, the installer prints, per module, the instruction to ask `bmad` to run `bmad setup <code>` and its scripted form, and exits non-zero. `update` re-runs the sequence for the modules in `install.json` from the bundle and ends by printing "ask `bmad` to run `bmad migrate`" with the modules whose version changed; the installer never runs a migration and never calls `npx skills update` or the Skills CLI `update` command (offline, `npx skills update` fails on name resolution after about 70 s).
- **Additional modules:** any v7 module installs the same way, offline from a local folder and online from a Git URL; the installer never inspects or rewrites its content.
- **Bundle** (`bundle/manifest.json` records each item with its SHA-256 and `bmadRef`): BMAD-METHOD `skills/` at `bmadRef.core` (records `core-tools`, `method`, `toolsmith`, `founder`); the tea and cis repositories at `bmadRef.tea` / `bmadRef.cis`, omitted when no tag carries a bmod record and the omission recorded; `ma-bmad-extensions` at `bmadRef.extensions`, files unchanged; the Skills CLI at `bmadRef.skillsCli` with its runtime dependencies (`tar`, `yaml` and the packages they require), as the tree `npm install --omit=dev --ignore-scripts` produces under `bundle/skills-cli/`, recorded with its SHA-256; the P5-11.6 runtime and wheelhouse. `bundle build` is deterministic: the same `bmadRef` produces the same manifest. `bundle/` is git-ignored and listed in the npm package's `files`.
- **Uninstall** removes exactly the skills `install.json` lists, through the Skills CLI `remove` command, and the `ma-agents` block. On a 3.x project it also removes the `ma-skills` module (`_bmad/ma-skills/`), the 3.x `bmad-*` skill folders and the tool directories listed in `.ma-agents.json` (read only on a 3.x project), and nothing else.
- **Upgrade from 3.x:** `install` on a 3.x project copies `_bmad/`, the 3.x output folder, `.ma-agents.json` and every instruction file the 3.x installer wrote (`AGENTS.md`, `CLAUDE.md`, `.clinerules`, `.roomodes`, `.github/copilot-instructions.md`) to `.ma-agents-backup-<datetime>/`, uninstalls the 3.x parts — the 3.x `bmad-*` skill folders and `_bmad/ma-skills/` included — before the first Skills CLI `add`, installs 4.x, then prints the instruction to ask `bmad` to run `bmad migrate`, which runs `method`'s migration followed by our module migrations (P5-11.8, P5-11.9). The removal comes first because the Skills CLI replaces a same-named folder whole (fourteen 3.x `bmad-*` folders share a name with a v7 skill) and `setup.py --status` counts a leftover 3.x `bmad-*` folder as a member of an upstream module; the Skills CLI leaves `.ma-agents.json`, `MANIFEST.yaml` and the ma-agents skills unchanged. NFR87 tests this on a 3.18.x fixture, running each migration script twice.
- **IDE injection ownership:** the installer owns the `ma-agents` block; `ma-standards-apply` owns the `<!-- ma-standards:start -->` / `<!-- ma-standards:end -->` block (idempotent; `remove` sub-command): it always writes `AGENTS.md` (created when absent) and writes `CLAUDE.md`, `.clinerules` and `.github/copilot-instructions.md` only when they exist or are named (`--file`, `--all`); a `CLAUDE.md` whose every non-blank line is an `@<file>` import gets no block, because v7 keeps instructions in `AGENTS.md` and the import loads it, and the skip is reported; `.roomodes` gets a structural JSON `customModes` entry (slug `ma-standards`) when it exists as JSON, a YAML `.roomodes` is reported and left untouched (a parse-and-dump writer drops comments), and `.roomodes` is never created. The installer's `ma-agents` block follows the same `CLAUDE.md` import rule. Upstream `bmad-project-context` owns its `<!-- bmad:context -->` / `<!-- /bmad:context -->` block (markers read from `skills/bmad-project-context/references/template.md` at `bmadRef.core`, lines 17 and 52 at the initial commit, inside a fenced example). The upstream writer is an agent, not a script: on approval it splices between its markers and touches nothing outside them, and it may propose, for the user's approval, edits to instructions elsewhere in the file, the `ma-agents` block included. None writes inside another's markers; an integration test runs the three writers on one `AGENTS.md` in all six orders, re-runs each, and asserts every block and the user prose survive byte-identical (FR301).
- The installer never writes `_bmad/custom/` and never edits skill content.

> *Revised 2026-12-06 by Decision P5-12: `ma-atlassian`'s required answers are **two** (`jira_project_key`, `planning_space`), not the four named above. Everything else in P5-11.10 stays in force.*

**Rejected alternatives.** One repository per module (install is already per skill; one repository keeps one validator run and one version line). A Python port of the Confluence engine (Node is required on every host by the Skills CLI). An on-prem release on an upstream pre-release commit (the `next` channel carries those; the on-prem release waits for a GA tag). A sprint-capacity module over the ticket tree (Sofia's build order, `after` links and board cover the need). A `file:` rewrite of update sources in the bundle (the bundle's install path is unknown at build time; `could-not-check` is the recorded offline state). A private `ma-bmad-extensions` repository (the update check is anonymous, so a private repository reports `could-not-check` online and never `current` or `pinned`). A Node floor below the Skills CLI's own (`>=22.20.0`; an older Node cannot load it). A Python install directory in `uv.toml` (uv accepts no such key; the install directory is environment-only).

**Risks.**

- Upstream changes slots, `setup.py` options or the store format between commits. Mitigation: one commit at a time, a per-commit gate verdict, `ma-atlassian-bind status` re-checks every slot, and the installer falls back to printed `bmad setup <code>` instructions.
- The Jira Server/Data Center starter is our design; upstream starters target cloud services. Mitigation: the starter's maps are overridable per project, and the gate exercises it against a Server/Data Center instance.
- A user's own `uv.toml` or `pyproject.toml` `[tool.uv]` at the project root is not read for skill activations when `UV_CONFIG_FILE` points at `.ma-agents/uv.toml`; the installer reports an existing project `uv.toml` at install.
- Bundle size grows with two platforms' interpreters and wheelhouses; `bundle build` reports the size per item.

**Affects:** `package.json` (`bmadRef`, `engines.node`, `files`), `bin/cli.js` (commands and wizard), `lib/installer.js` (install sequence), `lib/runtime/uv.js` (the uv runner), `lib/agents.js` (tool → Skills CLI agent map, `ma-agents` block), `lib/uninstall.js`, the `bundle build` command and `bundle/`, the `ma-bmad-extensions` repository (four records, member skills, migrations), CI (NFR84 per-module gates, offline proof, NFR87 upgrade test), README, QUICK_START and the training deck.

### Decision P5-12: Atlassian through MCP, with default BMAD as the fallback (FR289, FR290, FR300 as amended; FR291 unchanged) (2026-12-06)

**Revises P5-11.4 (Atlassian overlay) and P5-11.9 (Confluence model).** Recorded as a new decision, not an edit: P5-11 stays in force as written except where this decision names a replacement, and the Epic 38 shape stays readable as the history of what shipped. Every other sub-decision of P5-11 — the package map, the repository and version lines, inter-module independence, the target commit and GA gate, the Python runtime, epic orchestration, the sprint functions and the installer sequence — is untouched.

**Context.** P5-11.4 and P5-11.9 gave every Atlassian verb two forms: a REST form against Jira and Confluence Data Center with the host's ambient credentials, and an MCP form selected by a `*_mcp_server` config answer, REST being the default when that answer was empty. Delivering that shape put inside ma-agents an HTTP client, a personal-access-token flow with its "never print it, never write it to a file" clauses and its 401/403/400/404 guidance, and ~1,200 lines of Confluence JavaScript (`confluence_publish.cjs` 636, `confluence_page_tree.cjs` 377, `confluence_collision_check.cjs` 173).

Two things are now known about that shape, and both are structural rather than incidental:

- **The REST half cannot be qualified.** It targets Data Center, and no Data Center instance is reachable from this project. The Epic 38 gate recorded two live items with no instance to run against and no prospect of one. A code path that ships and is never exercised is a liability the per-commit gate (P5-11.5) cannot discharge.
- **The no-MCP path was a second Atlassian integration, not an absence of one.** A project without an MCP server still got Atlassian instructions, Atlassian credentials and Atlassian failure modes. The product had no shape in which it simply stayed out of the way.

This decision reduces the surface instead of extending it.

**Decision.**

**P5-12.1 — ma-agents carries no code that talks to Jira or Confluence (FR289, FR290).** No HTTP client, no endpoint, no credential, no authentication flow, in a script or in instruction text. The three Confluence scripts, the REST halves of `references/jira-onprem-verbs.md` and `references/confluence-verbs.md`, and the Data Center mocks and tests that exist only to exercise them (`tools/jira_dc_mock.py`, `tools/confluence_dc_mock.py`, `tools/test_confluence_engine.py`, `tools/test_jira_starter.py`, `tools/test_jira_verbs.py`) leave the product. `JIRA_PERSONAL_TOKEN`, `CONFLUENCE_PERSONAL_TOKEN`, the basic-authentication fallback and the REST-specific failure guidance go with them. **An Atlassian MCP server holds its own endpoint and its own credentials; that is the reason for using one.** ma-agents consumes an MCP server and never ships, hosts or configures one. `migrate_binding.js` is the one remaining JavaScript script of `ma-atlassian-bind`; it is a local migration script and makes no network call.

**P5-12.2 — The conditional is instruction text, not a mechanism.** A skill is instructions to an agent, and the agent knows which tools it has. The wiring is therefore a conditional sentence in the bound text — *with Atlassian MCP tools available, use them; with none, follow the default BMAD flow* — and **not** a probe, a config answer, a capability file or a file scan. Nothing in the installer, in `bind`, or in any script asks whether an MCP server exists; no answer records it. Both branches of every conditional are complete instructions: a branch that reads "otherwise continue" is a defect, because it leaves the agent unable to tell *skip the step* from *do the local equivalent*.

**P5-12.3 — The fallback is stock BMAD (FR289, FR290).** With no Atlassian MCP tools available:

- ticketing falls back to the ticket store BMAD configures by default — `bind` writes **no** `_bmad/custom/ticketing-store-config.toml` at all, because a store file that merely says it needs MCP has still configured a Jira store for `bmad-agent-po`;
- publishing and reading fall back to the local initiative store under `core.output_folder`.

There is no local Confluence mirror, no queued write, no retry, no "when Confluence comes back" and no offline mode. A project with no MCP server behaves exactly as stock BMAD, with no Atlassian text in its way.

**P5-12.4 — Jira as a ticket store, MCP form only (FR289).** `ma-atlassian-bind` still ships `config/jira-onprem-ticketing.toml` and `bind` still writes it whole into `_bmad/custom/ticketing-store-config.toml` (P5-11.4 unchanged in mechanism), but the file carries only the MCP form of the three verbs `setup`, `write` and `query` (`write` covering create, transition, assign and link). The `[tickets.types]` and `[tickets.status]` maps of P5-11.4 and the identity clause in `persistent_facts` are unchanged. The store key `site` and the key `mcp_server` lose their source — FR300 deletes the `jira_site` and `jira_mcp_server` answers that filled them — and are removed with it; `key` continues to come from `jira_project_key`.

**P5-12.5 — Confluence without an engine (FR290).** Publishing and reading run through the MCP server's own tools, driven by the bound instruction text. Two consequences are decided here rather than discovered later:

- **The page layout survives as instruction text.** It was written down only in `confluence_page_tree.cjs`, so this decision records it as the invariant it always was. One Confluence page per Markdown file of the initiative store, nested under the destination's root page so the pages mirror the store's folders. A folder is a page titled with the folder name; a file is a page titled with its name without `.md`; inside a planning run the title is prefixed with the run's folder name (`ux-checkout - DESIGN`). A file named after its own folder (`epic-cart/epic-cart.md`) **is** that folder's page: the file gives the body, the folder gives the children. `tickets/` folders are not pages — their content hangs under the container that owns them, so an epic is a child of its initiative and a story a child of its epic. A folder page with no file of its own carries no body, and nothing else is generated. Hidden paths (`.memlog.md`, `.working/`), non-Markdown files (`tickets.toml`) and Markdown files that are neither a ticket nor inside a planning run (`glossary.md`) are left out, each reported with its reason. Page identity is (space, title), because Confluence titles are unique within a space.
- **Publishing is no longer idempotent, and the product says so.** The REST form recorded a body hash in the page's `version.message` and reported an unchanged document page as `unchanged`. The MCP form has no recorded hash to compare, so it updates every document page it finds: a second publish of an unchanged store rewrites the pages and bumps their versions. This is accepted as the price of carrying no client of our own, and it is stated where a user reads it rather than left to be found in a page history.

`ma-atlassian-confluence-plan` and `ma-atlassian-confluence-record-root-page` become instruction-only skills driving the MCP tools, or are retired through `retired.toml` if the bound publish wiring covers their function wholly. The two are not symmetric: `confluence-plan` is a thin wrapper around the deleted page-tree script, while `record-root-page` writes the `planning_root_page` and `tickets_root_page` answers, which survive FR300. The choice is made per skill, with the reason recorded.

**P5-12.6 — Five config questions (FR300), replacing the nine of P5-11.9.** The questions name only what an MCP server cannot know — the destinations:

| Key | Default | Required | Scope |
|---|---|---|---|
| `jira_project_key` | `""` | yes | team |
| `planning_space` | `""` | yes | team |
| `planning_root_page` | `""` | no | team |
| `tickets_space` | `""` (same as `planning_space`) | no | team |
| `tickets_root_page` | `""` | no | team |

`jira_site`, `jira_mcp_server`, `confluence_site` and `confluence_mcp_server` are no longer asked: the MCP server available to the agent carries the site, the server identity and the credentials alike. No answer holds a credential. All five are **team**-scoped, so the module writes nothing to `_bmad/custom/config.user.toml` — both user-scoped questions were the MCP server names. The installer's required set (P5-11.10, Story 39.2) falls from four answers to two: `--yes` with `ma-atlassian` selected still refuses, naming the missing key, when `jira_project_key` or `planning_space` is empty. The reasoning for refusing rather than defaulting is unchanged — a refusal is recoverable, a module that silently binds to nothing is discovered weeks later — and two of its four members simply stop existing.

> *Revised 2026-12-10 by Decision P5-13: the table's membership at BMAD v7.2.0 is nine slots across six skills, not sixteen across eleven.*

**P5-12.7 — Bind is unchanged in mechanism (FR291).** Key-level overrides inserted into the target's existing `[workflow]` or `[agent]` table, bracketed by `# ma-atlassian:start <table>.<key>` / `# ma-atlassian:end`; a user-authored value is a reported collision and never an overwrite; a key the target's installed `customize.toml` does not declare is never written; every file stays valid TOML; `unbind` removes only the lines it wrote and restores the tree byte for byte; bind and unbind are idempotent. The bind target table of P5-11.4 keeps its membership: sixteen slots across eleven upstream skills, fixed for `bmadRef.core`. **What changes is the text each slot carries**, which now names both branches of P5-12.2. The six targets with no `workflow.md` at the pin still pass an undeclared key silently, so bind still validates its own output on every target — that validation matters more under this decision, not less, because the conditional text is longer.

**P5-12.8 — Migration (FR294).** `bmod-ma-atlassian/migration-2.toml` carries a project bound under the Epic 38 shape forward: it drops the four removed answers from `_bmad/config.toml` and `_bmad/custom/config.user.toml`, clears the overrides written from the removed texts, re-runs `bind`, and reports under `{output_folder}/migration-v6-v7/`. A second run reports "nothing changed (already migrated)" and changes no byte; a project never bound under Epic 38 passes through unharmed. It runs after `migration-1.toml` in `<n>` order. `migration-1.toml` (3.x → 4.x) is repaired in the same change: it asked for `confluence_site`, resolved `modules.ma-atlassian.jira_site` and `…confluence_site` in its checklist, and `migrate_binding.js` mapped `jira_url` → `jira_site`. Left alone it would ask a 3.x customer migrating after this decision for an answer the module no longer has.

**P5-12.9 — What the gate proves.** The per-commit qualification gate (P5-11.5) gains two halves and four fences. **Both paths, one command list:** with an Atlassian MCP server available to the gate runner, a ticket round-trip and a page publish through its tools; with none, the identical commands running the stock BMAD flow under `--network none`. The MCP half carries an external dependency this project does not control; with no server available it records a **FAIL or a named waiver with its reason, never a skip** — the Epic 38 gate's unrunnable live items are part of why this decision exists. The offline half needs no instance and is the half that must run. **The reduction cannot come back:** a test in both repositories' CI fails on any reference to the deleted scripts and mocks, on any REST endpoint or HTTP method used as a call, on any credential variable or authentication clause, and on any live reference to the four removed answers outside the migration paths, which are exempted by name and never by directory.

**Rejected alternatives.** Keeping the REST path "just in case" (an untestable code path is a liability, and this project has no instance to test one against). A capability probe or an `mcp_available` config answer (the agent already knows its tools; a probe adds a mechanism that can disagree with reality). A local Confluence mirror or an offline write queue (that is a second integration wearing the fallback's name, and it is what P5-11.9 was). Porting the engine to the MCP tools rather than deleting it (the engine's value was the HTTP client and the hash-based idempotence; neither survives the move). Cloud versus Data Center as a product distinction (the MCP server owns the endpoint, so the product no longer has an opinion). Amending P5-11.4 and P5-11.9 in place (the Epic 38 shape shipped, and what shipped stays readable).

**Risks.**

- The MCP half of the gate may never run. Mitigation: it records a FAIL or a named waiver, and the offline half plus the four fences — which need no instance — are what protect the product between gate runs.
- Atlassian MCP servers differ in their tool sets and names, and the bound text names capabilities rather than tools. Mitigation: the text asks for an outcome, the gate runs against a real server, and the gate record names the server and its version.
- Republishing every document page on every run (P5-12.5) inflates Confluence page histories and may trip a space's notification settings. Mitigation: it is stated in the product where a user reads it; a future hash record is a new decision, not a quiet restoration of the engine.
- The two repositories must land this change close together: an installer that refuses `--yes` without `confluence_site` against a module that no longer asks it deadlocks a headless install. Mitigation: the merge order is decided and recorded by the story that changes both.

**Affects:** `ma-bmad-extensions` — `skills/bmod-ma-atlassian/bmod.toml` (five questions), `migration-1.toml`, new `migration-2.toml`, `ma-atlassian-bind` (`config/jira-onprem-ticketing.toml`, `references/bind-targets.toml` `[text]` and `[vars]`, `references/jira-onprem-verbs.md`, `references/confluence-verbs.md`, `scripts/`, `tools/`), `ma-atlassian-confluence-plan` and `ma-atlassian-confluence-record-root-page`; `ma-agents` — `lib/v7-install/answers.js` (`MA_ATLASSIAN_REQUIRED`), the wizard and `--answers` paths, the Story 39.2 answer tests; CI in both repositories (the four return fences, the slot-resolution assertion, the twice-run migrations); README and QUICK_START.

### Decision P5-13: GA re-pin to BMAD v7.2.0, with the bind re-targeted onto `bmad-facilitate` (FR280, FR281, FR290, FR303) (2026-12-10)

**Revises the membership of the P5-11.4 bind target table and the "membership unchanged" clause of P5-12.7.** Recorded as a new decision, not an edit: P5-11 and P5-12 stay in force as written except where this decision names a replacement. The bind mechanism, the conditional text of P5-12.2, the fallback of P5-12.3 and every other sub-decision of P5-11 and P5-12 are untouched.

**Context.** The Story 36.7 GA measurement (`epic-runs/epic-36/36-7-ga-regate.md`) compared upstream BMAD general availability, `v7.2.0` (`c978bf85…`), with our pin `e734d3a`. Upstream rewrote its history, so the pin has no common ancestor with upstream `main`; it is still fetchable by its SHA. Seven of the sixteen slots that `ma-atlassian-bind` writes have no target at GA. Five skills were removed upstream with no successor name (`bmod-method/retired.toml` `removed`): `bmad-prd` (slots 1 and 2), `bmad-architecture` (slots 3 and 4), `bmad-ux` (slot 7), `bmad-product-brief` (slot 8) and `bmad-prfaq` (slot 9). Every planning, UX and architecture document now runs through `bmad-facilitate`, driven by the four planning agents, which expose no handoff slots of their own and delegate to `bmad-facilitate.toml`. Left alone, the shipped bind would report the five skills "not installed" and skip them (P5-11.4), and the overlay would silently stop publishing every planning document.

PO decisions of 2026-12-10: re-pin to `v7.2.0`; keep no preserved copy of `e734d3a`; the `program` key that `v7.2.0` adds to `[tickets.types]` gets a new story after the re-pin, and the 40.1 maps stay as delivered until then.

**Decision.**

**P5-13.1 — The pin moves to `v7.2.0` (FR280, FR281).** `bmadRef.core` and the `ma-bmad-extensions` CI pin (`BMAD_CORE`) move to `v7.2.0` (`c978bf85…`). No ref preserves `e734d3a`, by PO decision. The history records it; nothing fetches it. Every tool that reads the upstream tree reads the grouped layout `skills/<module>/<skill>/`.

**P5-13.2 — The bind target table is nine slots on six skills (FR290).** Measured at `v7.2.0`:

| Target skills | Section | Key | Role |
|---|---|---|---|
| `bmad-facilitate` | `[workflow]` | `external_handoffs` | publish every finished planning document to the planning destination |
| `bmad-facilitate` | `[workflow]` | `external_sources` | read the matching Confluence pages before drafting |
| `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` | read the ticket's Confluence page (unchanged) |
| `bmad-agent-po` | `[agent]` | `persistent_facts` | Jira identity clause and the type/status map (unchanged) |
| `bmad-agent-po` | `[workflow]` | `board_after`, `store_after` | publish ticket pages to the tickets destination after a board or store change (unchanged) |

The five skills removed upstream are dropped, with no successor slot except `bmad-facilitate`. **`bmad-facilitate` `on_complete` is deliberately unbound.** Its finalize runs `external_handoffs` at step 8 and `on_complete` at step 9 (`references/finalize.md`), so binding a publish text into both would publish every document twice. The old table used `on_complete` only on the three skills that had no `external_handoffs` (`bmad-ux`, `bmad-product-brief`, `bmad-prfaq`), and all three are gone. Leaving it unbound lets a user set it without a collision. The count is nine, not ten: the figure of ten in the 36.7 measurement included `on_complete` before this check.

**P5-13.3 — The publish text is document-agnostic (FR290).** The skill used to tell the slot which document it published; `bmad-facilitate` does not. Every planning document goes to the same planning destination, so no per-document routing is lost. The text names the finished document by its path in the run, not by its type. One ordering caveat is handled in the text: step 8 runs before Close, so the published page carries the document's pre-Close frontmatter (`status` not yet `final`). The publish text strips the frontmatter or states the status, and says which it does. Publishing from `on_complete` after Close is rejected: it moves the publish off the slot upstream documents for "where finished documents go" (its own example is a Confluence upload).

**P5-13.4 — Bind validates with `resolve_customization.py --check` (FR303).** In addition to its own checks, bind validates every file it writes with `resolve_customization.py --check`, new at GA, which errors on an unknown key. `bmad-facilitate` has no `workflow.md`, so `render_skill.py` does not guard it: a bad override passes silently. This was true at the pin and it now covers every planning document.

**P5-13.5 — The Jira store deltas at GA are a separate story.** Three deltas from the 36.7 measurement are not part of the re-target: the `program` key of `[tickets.types]`; the `write` verb naming the output of `tickets.py body` as its payload; and the store file that an outer workspace merges with the repository's. They are delivered by their own story after the re-pin. The 40.1 maps hold until then.

**Rejected alternatives.** Binding `on_complete` as well as `external_handoffs` (every document would publish twice). Publishing from `on_complete` after Close (it avoids the pre-Close frontmatter but moves the publish off the slot upstream documents for finished documents). Keeping a preserved copy of `e734d3a` (declined by the PO). Folding the Jira store deltas into the re-pin (they are independent of the slot set and would delay it).

**Risks.**

- `bmad-facilitate` has no `workflow.md`, so a bad override is not halted by `render_skill.py`. Mitigation: P5-13.4.
- One slot now carries the publish for every document type, so a defect in its text affects all of them. Mitigation: the text is document-agnostic by construction, and the gate publishes a real document through it.
- The pre-Close frontmatter caveat (P5-13.3) depends on upstream keeping the order of its finalize steps. Mitigation: none built in. Whoever moves the pin next re-reads `references/finalize.md` and records the step order.

**Affects:** `ma-bmad-extensions` — `.github/workflows/ci.yml` (`BMAD_CORE`), every tool that reads `$BMAD_TREE/skills/bmad/…` or `skills/bmad-agent-po/…`, `ma-atlassian-bind` (`references/bind-targets.toml` membership, bind validation, `status`), the Epic 38 gate case that names the removed skills; `ma-agents` — `package.json` `bmadRef.core` (Story 36.7) and `bmadRef.extensions` (the extensions tag built on `v7.2.0`).
