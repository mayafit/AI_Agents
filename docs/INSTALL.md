# Installing ma-agents 4.x (beta) and the extension modules

This page covers the 4.x line: installing `ma-agents` from the `beta` dist-tag,
and installing the four `ma-*` extension modules that ship inside it.

This page describes **`4.0.0-beta.11`**, which bundles BMAD-METHOD `v7.3.0`
(commit `8ab4695d53138a554fb473030fd11cfb47c6dafc`, `package.json`
`bmadRef.core`) and `ma-bmad-extensions` `v4.0.0-beta.11`.

> **4.x is still in beta**, so it is published as `4.0.0-beta.11` on npm
> dist-tag `beta` and a bare `npx ma-agents` still resolves to the final 3.x
> release until the GA gate (Story 39.5) moves `4.0.0` to `latest`. That is a
> release-tag detail, not a choice between two products: **4.x supersedes 3.x**,
> which is frozen on `maint/3.x`. Nothing here changes an existing 3.x install
> unless you ask it to.

---

## 1. Requirements

| | |
|---|---|
| **Node.js** | **≥ 22.20.0.** This is the floor the bundled Skills CLI declares, not a preference — it fails on Node 20. |
| **git** | Needed by the Skills CLI. |
| **Python** | **3.11, 3.12 or 3.13.** Any one of them. See below. |
| **Network** | Only to fetch the package itself. Everything else the install needs is inside it. |
| **uv, wheelhouse** | **Not prerequisites.** The package carries a vendored uv and a per-platform wheelhouse for linux-x64 and win-x64. See [On-prem runtime](on-prem-runtime.md). |

Check both before you start — an install that gets several steps in and then
fails on a prerequisite is the most common way to waste ten minutes here:

```bash
node --version      # must be >= 22.20.0
python3 --version   # must be 3.11.x, 3.12.x or 3.13.x
```

### Why a Python at all, and why only these three

Every BMAD v7 skill activates by running a Python script through uv, so without
Python there are no skills at all. ma-agents ships uv and the wheels, which are
the parts a disconnected machine cannot obtain — but **not the interpreter**.

It cannot: a published npm package cannot carry symbolic links, and a vendored
CPython contains over a thousand of them. Version `4.0.0-beta.2` tried, and
arrived on customers' machines with 1,049 files missing.

But it must be one of **3.11, 3.12 or 3.13**, not merely "Python 3". `pyyaml`
and `tiktoken` are compiled C extensions, so a wheel only loads into the minor
it was built for, and on an air-gapped machine there is no falling back to a
download. The wheelhouse therefore carries a full set of wheels for each of the
three, which is why any of them works and why 3.10 and 3.14 do not.

> Releases up to and including `4.0.0-beta.4` shipped `cp311` wheels only and
> demanded that exact minor, so they refused every machine whose Python was
> 3.12 or 3.13. If you hit that, upgrade ma-agents rather than downgrade Python.

> **On RHEL 8 the system Python is 3.6 and on RHEL 9 it is 3.9.** On those, and
> on any image that carries none of the three, your platform team needs to
> provide one before ma-agents can install.

The supported set is not written down twice: `scripts/build-wheelhouse.py`
generates it into the wheelhouse manifest, and the installer reads it from
there. The installer checks for an interpreter **before writing anything**.
With none it exits non-zero, names every version it would accept, reports what
uv said, and leaves the project untouched.

---

## 2. Install ma-agents

```bash
npx ma-agents@beta install
```

Or with no subcommand at all — `npx ma-agents@beta` does the same thing.

**A 4.x package installs 4.x.** `install`, `update`, `status` and `uninstall`
are the 4.x commands, and so is the bare invocation. `v7 install` still works
as an alias, so anything already scripted against it keeps running.

Until Story 39.12 (2026-12-16) the bare commands ran the **3.x** installer and
the 4.x ones lived under `v7`. That asked people who had explicitly installed
`4.0.0-beta.N` which backend held their requirements store — a 3.x question.
If you want the 3.x installer, install a 3.x version: `npx ma-agents@3.18.1`.

The wizard asks six questions:

1. **Install scope** — `project` (default) or `global`.
2. **Coding tools** — `claude-code` (pre-selected), `gemini`, `copilot`,
   `cline`, `cursor`, `antigravity`, `opencode`.
3. **Modules** — see the table below.
4. **Per-module config answers** — only for modules that declare questions.
   `core-tools` asks for a design system and `method` for the repository
   topology, both from the pinned bmad-method; `ma-atlassian` asks five (§4)
   and `ma-knowledge` one. The declared default is preselected or prefilled,
   so accepting it is one keystroke. Where upstream writes a long prompt, the
   question is its first sentence and the rest is printed dimmed just above
   it — nothing is dropped, and the declarations themselves are untouched.
   `repo_topology` is a menu rather than a text field, because a typo in a
   two-valued answer is accepted and then misread; the installer keeps a
   small, verified table of such questions, and falls back to free text if
   a re-pin changes one of them.
5. **An additional module source** — a local folder or a Git URL, asked once;
   press Enter for none. Pass `--source` (repeatable) for more than one.
6. **Add the ma-agents block to this project's instruction files?** The block
   goes into `AGENTS.md`, and into `CLAUDE.md` or `.clinerules` where those
   already exist. Answering `n` is safe but costly: the skills are installed
   and your coding tool is never told to use them.

A question whose prompt ends `(required)` may still be left blank — a config
answer is not an install input, and an empty one is the right answer when you
are trying ma-agents out. It is not forgotten, though. Any module installed
without a required answer is named at the end of the run, recorded in
`install.json` under `unconfigured`, and carried into the `ma-agents` block as
a line telling the agent to check those keys and run `bmad setup <module>`
before it uses the module. `--yes` is stricter, because nobody is there to be
told: it refuses rather than installing a module bound to nothing.

### Non-interactive

Every answer has a flag, and the two paths are built to produce identical
results — the wizard and the flag parser are the only two producers of one
answer object, and the install sequence reads nothing else.

```bash
npx ma-agents@beta install --yes \
  --scope project \
  --tools claude-code \
  --modules core-tools,method,ma-ops,ma-standards
```

Other flags: `--answers <file.toml>` (answers from a file), `--source <path>`
(repeatable), `--bundle <dir>` (use a bundle other than the package's own),
`--no-inject` (skip question 6).

> **PowerShell:** quote any comma-separated list — `--modules "a,b"`. Unquoted,
> PowerShell splits it into separate arguments.

---

## 3. The modules

```
npx ma-agents@beta install --modules <codes>
```

| Code | What it is | In the default selection? |
|---|---|---|
| `core-tools` | BMAD core. **Always installed**, not selectable. | always |
| `method` | BMAD method skills. **Always installed**, not selectable. | always |
| `ma-ops` | SRE, cyber, DevOps and SQA agents and their operational skills. | ✅ default |
| `ma-standards` | Language and practice standards (C++, C#, Python, JS/TS, logging, OpenTelemetry, MIL-STD-498 …). | ✅ default |
| `ma-knowledge` | The Knowledge Atlas generator. **Not** in the default selection since Story 39.17 — select it in the wizard, or name it in `--modules`. | — |
| `ma-atlassian` | Jira and Confluence integration. **Not** in the default selection — it asks for project-specific values. See §4. | — |
| `toolsmith` | Forge custom skills, expert personas and org BMODs, with evals. | — |
| `creative` | Creative direction: talks, stories, decks, voice and hard non-code problems. Offered from Story 39.18. | — |
| `founder` | Founder and venture advisory: validation, models, pricing and decks. | — |
| `tea` | BMAD test architecture (bundled at `v4.10.3`). | — |
| `cis` | **Not bundled.** No tag of the upstream repository carries a v7 module record, so the bundle records it as omitted and the installer prints the reason rather than silently hiding it. | not available |

**This table is documentation, not the source of the menu.** Since Story 39.18
the installer builds question 3 from the modules it actually finds in the
bundle, so a module is offered because it is there — it cannot advertise one it
then refuses to install. A module the bundle gains without a matching entry
here is still offered, under its bare code. `loop` is absent from the list
because `bmad-loop` is a separate upstream repository that ma-agents does not
bundle.

The four `ma-*` modules come from
[`mayafit/ma-bmad-extensions`](https://github.com/mayafit/ma-bmad-extensions)
at tag `v4.0.0-beta.11`, bundled inside the package. **You do not install them
separately** — there is no second command and no network fetch. Selecting them
in question 3, or naming them in `--modules`, is the whole of it.

---

## 4. ma-atlassian

`ma-atlassian` is the one module that needs answers from you, so it is not in
the default selection. Install it by naming it:

```bash
npx ma-agents@beta install --modules core-tools,method,ma-ops,ma-standards,ma-atlassian
```

It asks five questions:

| Answer | Meaning |
|---|---|
| `jira_project_key` | Default Jira project key. **Required.** |
| `planning_space` | Confluence space key of the planning destination. **Required.** |
| `planning_root_page` | Root page of the planning destination. Empty: a page named for the project. |
| `tickets_space` | Confluence space key of the tickets destination. Empty: the planning space. |
| `tickets_root_page` | Root page of the tickets destination. Empty: a page named for the project. |

**None of these is an address or a credential**, by design. The module ships no
Jira or Confluence client and makes no REST call. Reading and publishing are
the agent driving an **Atlassian MCP server's** tools; the server holds the
instance, its address and its credentials.

### If you have no Atlassian MCP server

The module still installs and the agents still work — they fall back to stock
BMAD behaviour, writing tickets and planning documents to the local store
instead of publishing them. Every bound instruction carries both branches, and
the no-MCP branch says once that nothing was published and why. Your board and
store changes stand either way.

> **Honest status:** the MCP path has **not** been exercised against a real
> Atlassian instance. The Epic 40 release gate closed on a PO waiver for exactly
> that reason — no server was obtainable — and the fallback half was
> demonstrated in full under `docker run --network none`. The per-skill tests
> cover the MCP verb forms, but treat the first real run as a first real run.

---

## 5. Verify

```bash
npx ma-agents@beta status
```

Reports the install scope, the bundled `bmadRef`, and each installed module
with its update state. On this beta you should see every module `current`
against BMAD v7.2.1.

---

## 6. Air-gapped and on-prem installs

The package is self-contained. On a machine with no network:

1. Fetch the tarball somewhere that has network:
   `npm pack ma-agents@beta`
2. Move it across.
3. `npm install -g ./ma-agents-4.0.0-beta.11.tgz`
4. `ma-agents v7 install --yes --tools claude-code --modules …`

The machine needs **Python 3.11, 3.12 or 3.13** already installed (see §1). The vendored uv
and the per-platform wheelhouse come from `bundle/runtime/`; the v7 skills run
with `uv run --no-cache`, which builds a fresh environment per run and ignores
any uv cache, so the wheelhouse is the only source of packages they can use and
your own Python is the only interpreter. [On-prem runtime](on-prem-runtime.md) covers the
environment variables, the expected errors and how to regenerate the
wheelhouse.

Offline, `status` reports every module as `could-not-check` with
`"current": true` — that is not a failure and does not change the exit code.

---

## 7. Update and uninstall

```bash
npx ma-agents@beta update       # re-apply from the bundle
npx ma-agents@beta uninstall    # remove what this installer installed
```

`uninstall` reads the install record and nothing else. With no record it
refuses rather than guessing from the project tree: **a skill it did not
install is a skill it must not delete.**

A re-run of `install` that would change nothing writes nothing at all —
including the install record's timestamp — so a second install really does
leave every file untouched.

---

## 8. Known limitations

The current list lives in the repository's
[CHANGELOG](../CHANGELOG.md#known-limitations) and in the
[README](../README.md#known-limitations-of-the-4x-line); the two are held to the
same items by the Epic 36 release gate. The ones most likely to affect a first
install:

- **v7 project-context adoption can remove the ma-agents blocks.** When
  `bmad-project-context` adopts a project, its default proposal may delete the
  `ma-agents` and `ma-standards` blocks as duplicates. The next install or
  update writes them back.
- **`cis` is not bundled** (see §3).
- **Offline token counting falls back** — `count_tokens.py` reports
  `"method": "fallback"`, because `tiktoken` downloads its encoding at first use.
