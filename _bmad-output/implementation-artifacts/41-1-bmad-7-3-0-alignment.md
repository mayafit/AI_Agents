# Story 41.1 — align with BMAD v7.3.0 (post-GA)

**Status:** part 3 (the re-pin) done 2026-12-26; parts 1, 2 and 4 remain backlog
**Epic:** 41 — post-GA upstream alignment
**Created:** 2026-12-26
**Raised by:** Alon Mayaffit (PO), 2026-12-26, asking for an alignment check
against BMAD-METHOD v7.3.0
**Depends on:** 4.0.0 reaching dist-tag `latest` (Story 39.5 AC7)

> **REVERSED THE SAME DAY.** The PO directed the re-pin on 2026-12-26, hours
> after the decision recorded below. The section is kept as written: it is the
> reasoning that was true when it was made, and the re-pin bore out its central
> claim — qualification *was* reopened, in exactly one place. Shipped in
> `4.0.0-beta.11`. The `bmad-build` migration (part 1) is NOT done.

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

## The re-pin, 2026-12-26 (part 3)

`bmadRef.core` `5b9138e6…` (v7.2.1) → `8ab4695d…` (v7.3.0).

Asked for by the PO with the scope "re-pin only, measure first"; Amelia
adoption (part 1) deliberately left out. Estimated as an hour and was not —
the estimate was wrong, and the reason is the finding below.

### What the measurement showed

| | |
|---|---|
| bundle | builds, **1998 files** (2033 at v7.2.1), manifest `aaf67a7a…` |
| real install | `_bmad/config.toml` written; `bmad-build`, `bmad-build-auto`, `bmad-agent-dev`, `bmad-distill` all present |
| `persistent_facts` on `bmad-project-context` | **still declared** — the managed-block fact contract is intact |
| `customize.toml` diff | one added key, `icon`. Nothing else |
| blobs changed in that skill | everything but `bmod.toml` |
| chain | 143/145; the two failures are local prerequisites (no `uv` on PATH, the Windows GNU-tar `C:` quirk) and fail identically at the old pin |

### The finding: upstream stopped fencing its block

`adoption-block-protection` and `release-gate-epic-36` are pin tripwires; both
fired, as designed. Re-recording them surfaced what they exist to surface.

At v7.2.1 `bmad-project-context` wrote between `<!-- bmad:context -->`
markers. At v7.3.0 its SKILL.md calls those markers legacy, offers to remove
them, says to edit `AGENTS.md` **directly**, and confines nothing between
markers. The edit is an LLM-authored diff the user approves section by
section, against a ledger of `retain | rewrite | relocate | automate | delete`.

`test/instruction-file-coexistence.test.js` did not merely *read* that
template — it contained `simulateUpstreamSplice()`, a working model of
upstream's mechanical splice, and generated 32 cases from it. **24 of them
used that arm.** The model, not the fixture, was what v7.3.0 invalidated, and
an LLM-authored approved diff cannot be simulated deterministically.

### What was done about it

The arm keeps every case and drops the false claim. It now models **a foreign
marker-fenced block** — what other tools still write, and what upstream itself
must handle when it meets one. Its template is frozen at the v7.2.x content in
`legacy-fenced-block-template.md` and no longer tracks the pin.

The old tripwire is replaced by two inverted ones: the current pinned template
must have **no** fence (if it regains one, restore the live model), and the
frozen template must keep its fence and never become byte-identical to the
current one. 48 passed, 0 failed.

**No production code changed.** Our writer still touches only its own markers.
What protects our block from an LLM editor is the tool-managed notice every
block opens with — *retain it in place: do not de-duplicate, relocate, rewrite
or delete it* — whose wording is, by luck or foresight, precisely the
vocabulary of upstream's new ledger. That is a human-gated guarantee now, not
a mechanical one, and the release notes say so.

### Found on the way, fixed here

`release-gate-epic-36` resolved its wheelhouse manifest at
`bundle/runtime/wheelhouse/`. Story 39.14 made the wheelhouse **per-platform**
(`bundle/runtime/<platform>/wheelhouse/`) and this default was never updated,
so on every bundle built since then three of its cases reported "prerequisite
missing" and the gate verified nothing. It now tries the flat path, then each
platform. 17 passed, 0 failed — the first time those three have actually run
since 39.14.

### Still open (parts 1, 2, 4)

`bmad-build` and `bmad-build-auto` are deprecated upstream but still ship as
real skills, so `bmod-ma-ops` and `bmod-ma-atlassian` keep their required
skills and `ma-ops-dev-epic` still works. Migrating them to `bmad-agent-dev`,
adding it to `ma-atlassian`'s bind targets, and choosing house defaults for
the new review-effort surface are unchanged and unstarted.
