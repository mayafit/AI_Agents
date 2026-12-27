# Story 41.1 — align with BMAD v7.3.0 (post-GA)

**Status:** parts 1 and 3 done (re-pin 2026-12-26, Amelia migration 2026-12-27); parts 2 and 4 remain backlog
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

## Part 1: the Amelia migration, 2026-12-27

Asked for by the PO the day after the re-pin, together with the bind target.
All of it lands in `ma-bmad-extensions`: ma-agents itself never named
`bmad-build`.

### What moved

| | from | to |
|---|---|---|
| `bmod-ma-ops` / `bmod-ma-atlassian` `required_skills` | `bmad-build` | `bmad-agent-dev` |
| `ma-ops-dev-epic` `build_skill` default | `bmad-build-auto` | `bmad-agent-dev` |
| `ma-atlassian-bind` slots | nine, on six skills | **ten, on seven** |

`bmad-build` and `bmad-build-auto` are still *accepted* as `build_skill` and
still *bound*: upstream deprecated them but still ships them, and a project
pinned to its own older tree may need them. A run on either says once that it
is using a deprecated skill. They leave when upstream retires the shims.

### The one thing that is easy to get wrong

Amelia declares `activation_steps_prepend` under **`[agent]`**, not
`[workflow]` like the two build skills — she is an agent skill, as
`bmad-agent-po` is. A slot at `workflow` would name a key that does not exist,
and `bind` would report it applied.

The mode also moved from the skill *name* into a *flag*: `bmad-build-auto` vs
`bmad-build` becomes one skill with `--set workflow.interactive=false|true`.
`references/story-pipeline.md` now carries that as an explicit INVOCATION
section, including a note NOT to pass `workflow.orchestrator` — the pipeline is
the orchestrator and Amelia is being asked to build one story.

### The extensions pin moved too

This is what `bmadRef.core` is for and it had been missed by the re-pin: the
extensions repository carries its own `BMAD_CORE`, and its gates validate
against that tree. `bmad-agent-dev` does not exist at v7.2.1, so requiring it
there would have failed. Moved in lockstep (P5-15.5): `BMAD_CORE`,
`test_pin.py` `PIN` / `REQUIRED_BMAD`, the four records' `bmad` version
(7.2.1 -> 7.3.0), `bmad_tree.HOME` gained `bmad-agent-dev`, and the superseded
v7.2.1 SHA joined `OLD_PINS` with a mutant of its own.

### What the gates caught, each correctly

Nothing here was found by reading; every one of these was a gate refusing.

- `slot-set`: ten slots where it wanted nine, then seven skills where it wanted
  six. The decision fence doing its job — adding a slot IS a decision change.
- `sources`: `bmad-agent-dev` is not in `bmad_tree.HOME`, so the repository
  could not say where the pinned tree keeps it.
- `config-reads`: a sentence of mine named `_bmad/custom/config.toml` by path;
  configuration is read through `resolve_config.py` only.
- `test_bind`: `9 slot(s) bound`, six render targets, seven override files,
  and a mutant anchored on the very line the migration replaced.
- A mutant that was no longer red, because its anchor text was gone.

### Found on the way: the copied case table was stale

`tools/fixtures/coexistence-case-table.json` claims to be a verbatim copy of
ma-agents' 36.5 table. Its 32 cases were identical; its **`ma-agents` bodies
were not**. They predated Story 39.7 AC3, so this repository has been
simulating a block *without* the tool-managed retain notice for as long as that
notice has existed.

That matters more than it sounds: the retain notice is the whole of what
protects our block from an agent editing `AGENTS.md` freely, which is exactly
what upstream started doing at v7.3.0. A coexistence test that leaves it out is
testing the wrong block. Re-synced, with `t_table_in_sync` to fail if it drifts
again, and a `tools/fixtures/README.md` naming ma-agents as the source.

The same v7.3.0 unfencing that broke ma-agents' suite also FATALed
`test_apply_block.py`, which derived upstream's markers from the pinned
template the same way. Same resolution: a frozen
`tools/fixtures/legacy-fenced-block-template.md` plus
`check_upstream_unfenced()`.

### Still open

Part 2 (does `ma-ops-dev-epic` still earn its place, now that Amelia
orchestrates epics in parallel worktrees with resume) is a PO call and is
untouched. Part 4 (house defaults for `review` effort and `review_model`) is
unstarted.
