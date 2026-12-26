# Story 41.1 — align with BMAD v7.3.0 (post-GA)

**Status:** backlog
**Epic:** 41 — post-GA upstream alignment
**Created:** 2026-12-26
**Raised by:** Alon Mayaffit (PO), 2026-12-26, asking for an alignment check
against BMAD-METHOD v7.3.0
**Depends on:** 4.0.0 reaching dist-tag `latest` (Story 39.5 AC7)

## Why this is not Epic 39 work

PO decision 2026-12-26: **hold the pin at `v7.2.1`** (commit
`5b9138e610fb5f9d16e302b4be3f5f031f440864`) and ship 4.0.0 on it. Decision
P5-14.5 freezes the pin at the tag Story 39.10 measures and makes a later
upstream tag post-GA work. v7.3.0 is a large release — a new developer agent,
a rewritten code review, two retired skills — and re-pinning now would reopen
qualification that Epic 39 has nearly finished.

**Nothing in v7.3.0 breaks ma-agents at the 7.2.1 pin.** This story is about a
clock that has started, not a fire.

## What was checked on 2026-12-26, and found clear

v7.3.0 released 2026-12-23 ("Amelia Forges Her Destiny").

| check | finding |
|---|---|
| `quick_lenses` / `thorough_lenses` — the release notes say these **block startup** | absent from both repositories |
| every `required_skills` entry our four modules declare | all still exist at v7.3.0 |
| upstream module set | unchanged: `core-tools`, `method`, `toolsmith`, `founder`, `creative` |
| `founder` / `creative` record shape | still single-skill — see Story 39.18 |
| retired `bmad-ingest` | never referenced by ma-agents |
| retired `bmad-qa-generate-e2e-tests` | referenced only by `lib/bmad-extension/` (3.x surface, not in the 4.x bundle; `maint/3.x` is frozen) |

## The work

**1. `bmad-build` is deprecated and two of our modules require it.**
`bmod-ma-ops` and `bmod-ma-atlassian` both list `bmad-build` in
`required_skills`, and `ma-ops-dev-epic` defaults to
`build_skill = "bmad-build-auto"` (`customize.toml:39`). v7.3.0: *"Both still
work by name. In an upcoming release we plan to turn them into shims that
forward those calls to Amelia... We'll retire the shims later."* So ma-agents
works at 7.3.0 and fails at whichever release drops the shims. Migration
target is `bmad-agent-dev` (`auto` mode for the unattended path). The module
records and the dev-epic pipeline both need it.

**2. Decide whether `ma-ops-dev-epic` still earns its place.** v7.3.0 gives
Amelia epic orchestration with independent work in parallel git worktrees,
progress tracking and resume-after-interruption, plus an `auto` mode that
preserves edits and reports `blocked`. That is most of what the dev-epic
runner exists to do. Either migrate it onto Amelia as the executor, or retire
it in favour of her. A PO call, with the cost of maintaining a parallel
implementation against upstream on one side.

**3. Re-pin and re-qualify** once 1 and 2 are settled: `bmadRef.core` to the
v7.3.0 tag, rebuild the bundle and wheelhouse, re-run the Story 39.5 offline
qualification.

**4. Consider the new surface.** Review effort (`low`/`medium`/`high`, default
`medium`) on both `bmad-agent-dev` and `bmad-code-review`, and `review_model`
for delegated reviews — configuration ma-agents could set a house default for.
`bmad-distill` replaces `bmad-ingest`.

## Source

Release notes: https://github.com/bmad-code-org/BMAD-METHOD/releases/tag/v7.3.0
Comparison: https://github.com/bmad-code-org/BMAD-METHOD/compare/v7.2.1...v7.3.0
