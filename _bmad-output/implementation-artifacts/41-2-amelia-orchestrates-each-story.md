# Story 41.2 — let Amelia orchestrate inside each story (Option B)

**Status:** backlog — deliberately deferred until 4.0.0 is on dist-tag `latest`
**Epic:** 41 — post-GA upstream alignment
**Created:** 2026-12-27
**Raised by:** Alon Mayaffit (PO), 2026-12-27, choosing Option B from the
part-2 sizing and asking to log it rather than build it now
**Depends on:** 4.0.0 reaching dist-tag `latest` (Story 39.5 AC7). **Nothing
in this story is to land before the formal release.**

## Why this is not Story 41.1 part 2

41.1 part 2 asks a product question: *does `ma-ops-dev-epic` still earn its
place now that Amelia orchestrates epics herself?* That question is still
open, and three answers were sized on 2026-12-27:

| | what it is | sized at |
|---|---|---|
| **A. Thin shim** | `ma-ops-dev-epic` collects configuration, hands the epic to Amelia's `ORCHESTRATE`, and owns only the gate and the publish hook | 3–5 days |
| **B. Per-story orchestration** | **this story** — keep our waves and Sofia, pass `workflow.orchestrator=true` so Amelia delegates *within* each story | half a day |
| **C. Retire `ma-ops-dev-epic`** | document Amelia as the epic runner | 1–2 days, loses Jira card movement and the epic gate |

The PO chose **B now, A-or-C later**. B is strictly additive, changes no
architecture, and buys the main prize — a small parent context — without
touching the one thing that makes A hard. So B becomes its own story and
part 2 stays open as the A/C decision.

**Treat the sizings above with suspicion.** They are prose-and-judgement
estimates with no test suite behind them, and the same kind of estimate was
wrong by about 3x on 41.1's fixture work the day before.

## What B actually changes

Today `ma-ops-dev-epic` computes dependency waves and launches one build per
story; each build is a single Amelia session that explores, implements, fixes
and verifies in its own context. `workflow.orchestrator=true` makes that
session a *parent* that delegates exploration, implementation and fixes to
fresh subagents (`references/build-orchestrated.md`), keeping large diffs,
file dumps and verbose logs out of its own context.

Our waves, Sofia, the epic gate, `git-workflow-skill` and the Atlassian
binding are all untouched. Amelia is still the executor of one story; she just
executes it by delegating.

## Acceptance criteria

1. `ma-ops-dev-epic` can pass `workflow.orchestrator` per story, defaulting
   from a new `customize.toml` key. The default is argued for in the story
   record, not assumed — a small story may well be cheaper direct.
2. `references/story-pipeline.md`'s INVOCATION section states the flag
   alongside `workflow.interactive`, and states that `orchestrator` here means
   *within one story*: the pipeline remains the epic's orchestrator.
3. A `hitl` story never runs with `orchestrator=true` — interactive means the
   user is in the loop with Amelia, not with her workers.
4. The run ledger records, per story, whether it was built direct or
   orchestrated, so a later comparison has data.
5. The contract validator and the render pass; the bind table is unchanged
   (this adds no slot).
6. **Measured, not asserted:** one real epic run with the flag on and one with
   it off, reporting wall time, whether the parent context survived the run,
   and whether review quality changed. Without that, this story has not
   demonstrated anything — the whole claim is about context and cost.

## What NOT to do here

- Do not touch who owns status. Sofia still makes every status change and
  `tickets.py mark` is still forbidden to this skill. That is Option A's
  problem and it is the reason A is not this story.
- Do not adopt Amelia's integration-branch or worktree discipline. Ours is
  `git-workflow-skill`; hers is her own, and picking between them is also A.
- Do not remove `plan_checkpoint` / `done_checkpoint`, the two model tiers, or
  the epic gate.

## Worth knowing before starting

Two things Amelia's orchestrated path has that ours does not, both reasons to
revisit A later rather than reasons to do it now:

- **Resume.** She reconciles an `in-progress` run against integration history
  and restarts at the first unfinished item. An interrupted `ma-ops-dev-epic`
  run is a manual cleanup today.
- **A conflict pre-check.** She refuses to dispatch a parallel wave whose
  items would edit the same files or invent conflicting interfaces. We
  dispatch and let the epic gate find the damage, which is where the
  "duplicated abstractions / dead code from parallel builds" findings come
  from.

Neither is available from B: both live in the epic-level `ORCHESTRATE` flow,
not the per-story one.

## The question that decides A vs C

**During a run, is Jira the system of record, or is the ticket tree?**

Amelia calls `tickets.py mark` directly, and on a tracker store that exits `2`
by design; her instruction is then to edit the local result frontmatter. That
is right for a repo store and silent for a tracker one — hand her an epic on
Jira and the board does not move until something reconciles it.

If Jira is the record, A costs the reconciliation work and stays exposed to
upstream changing her marking behaviour. If the ticket tree is, A gets much
cheaper and C becomes genuinely tempting.

## Source

Sized against BMAD-METHOD `8ab4695d` (v7.3.0),
`skills/method/bmad-agent-dev/references/build-orchestrated.md` and
`customize.toml`.
