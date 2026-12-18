# Story 39.12 — a 4.x package installs 4.x

**Status:** review
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-16
**Requested by:** Alon Mayaffit (PO), from a failed install of `4.0.0-beta.3`

## The problem, as it actually happened

The PO ran the published beta:

```
npx ma-agents@4.0.0-beta.3
```

and was asked *"Which backend holds your system requirements store?"*, *"Where
is your system requirements store managed?"*, and offered **Confluence** — the
3.x repo-layout wizard. His words: *"the installation of ma-agents asks
questions as if the jira/confluence skill are still part of it… this should
only install 4.0.0."*

With no subcommand the CLI falls through to `interactiveMode()`, which is the
3.x menu. Nothing about a package named `4.0.0-beta.3` suggests that.

## Why it was built this way, and why that reason no longer holds

`bin/cli.js:4888` records the rationale:

> repointing bare `install` now would take that release away from everyone who
> depends on it before its replacement has ever been run against a real project

That protects 3.x users. **The dist-tag already protects them, and better:**

| typed | resolves to | installer | right? |
|---|---|---|---|
| `npx ma-agents` | `latest` → 3.18.1 | 3.x | yes |
| `npx ma-agents@4.0.0-beta.3` | 4.0.0-beta.3 | 3.x | **no** |

Nobody reaches a `4.0.0-beta` package by accident — the version or `@beta` has
to be typed. The namespace guards a case that cannot occur while creating the
one that happened.

Weaker still: the 3.x line is maintained from **`maint/3.x`** (cut at
`v3.18.1`). `main` only ever publishes 4.x. The 3.x handlers in a 4.0.0 package
are not the shipping 3.x release; that comes from another branch. Making them
unreachable here takes nothing from anyone.

PO decision, 2026-12-16: **a user who wants an older version installs an older
version.** npm versions are the selector; a `legacy install` alias would be a
second, worse one. It was considered and rejected.

## Scope

In, and only this:

- bare invocation (no subcommand) runs the 4.x install flow
- `install`, `update`, `status`, `uninstall` dispatch to the 4.x handlers
- `v7 <cmd>` keeps working as an alias, so `docs/INSTALL.md`, the CI scripts and
  anything already scripted do not break

Out, deliberately:

- **Deleting the 3.x handlers.** They become unreachable from the CLI, not
  removed. Deletion is Story 39.5's, gated on Story 36.7 issuing `GO-39.5`.
  Unreachable costs nothing and is reversible in one line; a mass deletion
  before the GA gate is neither.
- **The 3.x detection and upgrade code** (`lib/v7-install/legacy-3x.js`), which
  `v7 install` needs to upgrade a 3.x project. It reads 3.x state; it never
  calls the 3.x wizard. Verified: no `lib/v7-install/*` file references
  `installWizard` or `collectRepoLayout`.

## Acceptance criteria

**AC1** `npx ma-agents` with no subcommand, from a 4.x package, runs the 4.x
install flow. The 3.x interactive menu is not reachable.

**AC2** `install`, `update`, `status` and `uninstall` dispatch to the 4.x
handlers.

**AC3** `v7 install`, `v7 update`, `v7 status`, `v7 uninstall` behave
identically to their bare forms — same code path, not a copy.

**AC4** No question from the 3.x repo-layout wizard ("Which backend holds…",
"Where is your … store managed?", the Confluence option) can be reached from
any 4.x entry point. Asserted against the question text, with a mutant proving
the assertion would catch it if one returned.

**AC5** The 3.x functions still exist and are still unit-testable; the 15 tests
that call `installWizard` / `collectRepoLayout` / `handleConfigLayout` directly
are untouched and still pass.

**AC6** `v7 install`'s 3.x upgrade path still works: a project with 3.x state
is detected and upgraded.

**AC7** `docs/INSTALL.md` and `README.md` lead with the bare commands, noting
`v7 *` as the alias.

## What it actually cost

The first estimate here said "that is the whole test cost - measured, not
estimated." It was measured over TEST FILES and never looked at the CI
workflows, which drive `install` directly. Six CI jobs failed. Recording the
miss, because the estimate was the error, not the change.

**Tests — 35 cases retired, 2 retargeted.** PO decision 2026-12-18: retire
the 3.x coverage on main rather than keep a hidden entry point alive for it.

| file | retired | why |
|---|---|---|
| `global-install-scope` | 14 | all downstream of the 3.x `--global` flag |
| `project-layout-legacy-single-store` | 11 | real `install --yes` on a legacy project |
| `project-layout-two-store-round-trip` | 4 | the B-1 committed-binding cases |
| `project-layout-confluence-publish-hook` | 5 | the END TO END CLI runs |
| `project-layout-two-store-wizard` | 1 | install-path divergent pair |
| `repo-layout` | 1 | its purpose (the collectRepoLayout CI/CD path) cannot hold on main |

Every retirement prints, is counted, and is pinned by `EXPECTED_RETIRED`
alongside the file's existing `EXPECTED_TEST_COUNT`. Both guards are needed:
the count alone is satisfied by a case that vanished for an unrelated reason.
Three of those count guards fired during this change and were right to.

**Retargeted, not retired**

- `project-layout-two-store-round-trip`: 4 B-1 cases retired on main (they
  drove the 3.x installer through the CLI). `EXPECTED_RETIRED = 4` is asserted
  so the 52 -> 48 drop cannot be satisfied by an unrelated case vanishing.
- `yes-flag`: 2 `--agent` cases - a 3.x habit must be rejected by
  name and pointed at `--tools`, not silently ignored. 1 piped-stdin case
  retargeted to the property it was written for.

**CI**

- `multi-tool-smoke.yml` (5 jobs) retired to `workflow_dispatch`; triggers kept
  commented for `maint/3.x`. Coverage moved to `v7-install-smoke.sh`, which now
  installs each of the five tools against the bundle it already builds.
- `offline-install.yml`'s 3.x "Air-gapped install" job gated `if: false`. The
  air-gap dimension still runs via the 4.x "Air-gapped v7 runtime" job.

**Not ours.** `migration-validation`'s three skill-count failures (expects 63,
the repo commits 51) fail identically on `main` and that job is green there.
Pre-existing; unrelated to this story.

**Found on the way.** `yes-flag` was installing into the project root, which is
why `git status` showed a dirty `.agents/skills/**` after a test run. It now
uses a temp directory, and its timeout path SKIPPED on `status === null` - the
exact signal that `--yes` hung on a prompt, i.e. it reported success on the one
run where the behaviour had broken. Now a failure.

The real risk is the opposite of the obvious one: making bare `install` mean 4.x
**on `maint/3.x`** would break the shipping release. This story is `main` only,
and `main` never publishes a 3.x version.
