# Sprint Change Proposal: re-pin to BMAD v7.2.0 and re-target the Atlassian bind

**Status:** APPROVED by the PO, 2026-12-11, as written.

**Date:** 2026-12-10 · **Trigger:** Story 36.7 GA measurement (`implementation-artifacts/epic-runs/epic-36/36-7-ga-regate.md`, PR #198) · **Mode:** batch · **Scope:** Moderate (backlog reorganization plus one new architecture decision)

## 1. Issue summary

Story 36.7 measured upstream BMAD GA against our pin:

- **GA:** `v7.2.0` (`c978bf85…`).
- **Pin:** `e734d3a`. Upstream rewrote its history, so the pin has no common ancestor with upstream `main`; it is still fetchable by its SHA.

**Finding.** Seven of the sixteen slots that `ma-atlassian-bind` writes have no target at GA:

- **The five skills removed upstream** (`bmod-method/retired.toml` `removed`, with no successor name):
  - `bmad-prd`, slots 1 and 2
  - `bmad-architecture`, slots 3 and 4
  - `bmad-ux`, slot 7
  - `bmad-product-brief`, slot 8
  - `bmad-prfaq`, slot 9
- **Where the work went.** Every planning, UX and architecture document now runs through `bmad-facilitate`, driven by the four planning agents. The agents expose no handoff slots of their own; they delegate to `bmad-facilitate.toml`.
- **Consequence.** The shipped bind would report the five skills "not installed" and skip them (P5-11.4). The overlay would silently stop publishing every planning document.

**PO decisions (2026-12-10):**

1. Re-pin to `v7.2.0`, re-planning the bind before Story 40.3 starts.
2. Keep no preserved copy of `e734d3a`.
3. v7.2.0's new `[tickets.types] program` key gets a **new story** after the re-pin. Story 40.1's maps stay as delivered until then.

## 2. Impact analysis

### Checklist

| # | Item | Status | Note |
|---|---|---|---|
| 1.1 | Triggering story | [x] | 36.7 (measurement, AC1/AC2/AC4 bind table) |
| 1.2 | Core problem | [x] | upstream GA removed 5 of 11 bind targets; no rename to follow |
| 1.3 | Evidence | [x] | 36.7 AC4 table, `retired.toml` removal commits `9998075b`, `6c51411b`, `276e1a47` |
| 2.1 | Current epic (40) still completable | [x] | yes, with one story added before 40.3 and one after |
| 2.2 | Epic-level changes | [!] | Epic 40 gains 40.6 and 40.7; 40.3 retargeted; the waves change |
| 2.3 | Other epics | [x] | 36.7 continues unchanged and moves `bmadRef.core` (its AC3). Epic 38 stays as delivered history. 37.x and 39.x deltas from 36.7 are routed there by 36.7 itself, not by this proposal |
| 2.4 | Epics invalidated or new | [N/A] | no new epic |
| 2.5 | Order or priority | [!] | 40.6 (re-pin) must precede 40.3 |
| 3.1 | PRD conflict | [!] | the bind target table and FR290 name the five removed skills |
| 3.2 | Architecture conflict | [!] | P5-11.4's table; P5-12.7's "table membership unchanged" |
| 3.3 | UX | [N/A] | no UI |
| 3.4 | Other artifacts | [!] | `ma-bmad-extensions` CI `BMAD_CORE`; `sprint-status.yaml`; stories 40.3, 40.4 and 40.5 (all backlog) |
| 4.1 | Direct adjustment | [x] | viable, recommended |
| 4.2 | Rollback | [N/A] | 40.1 and 40.2 are independent of the slot set |
| 4.3 | MVP review | [N/A] | scope unchanged; the overlay keeps every role |

### Epic and story impact

- **Epic 40**
  - 40.1 and 40.2 are **done** and stay as delivered; no retroactive edits.
  - 40.3, 40.4 and 40.5 are **backlog**, so their files are revised.
  - Two stories are added: **40.6** (re-pin) and **40.7** (GA store deltas).
- **Story 36.7** is unchanged. Its AC3 moves `ma-agents` `bmadRef.core` to `c978bf85`, and its preliminary STOP was routed to the PO, who has now decided. Its AC7 verdict is still its own.
- **Epic 38** stays as delivered history: no edits to 38.3 or its record.

### Artifact conflicts

- **PRD (amended in place):**
  - the [bind target table](prd/capabilities/ma-agents-v7-line.md#bind-target-table)
  - FR290's list of skills
- **Architecture (a new decision, not an edit):**
  - a new **P5-13** revises P5-11.4's table and P5-12.7's membership clause
  - P5-11.4 and P5-12.7 each gain a one-line pointer
- **Code (in later stories, not here):**
  - `ma-bmad-extensions`: `.github/workflows/ci.yml` `BMAD_CORE`, every tool that reads `$BMAD_TREE/skills/bmad/…` or `skills/bmad-agent-po/…` (the grouped layout `skills/<module>/<skill>/`), and `references/bind-targets.toml` membership
  - `ma-agents`: `bmadRef.core` (36.7 AC3) and `bmadRef.extensions` (the extensions tag built on `v7.2.0`)

## 3. Recommended approach: direct adjustment

**The new slot set: 9 slots on 6 skills.** Measured at `v7.2.0`:

| Target | Section | Key | Role |
|---|---|---|---|
| `bmad-facilitate` | `[workflow]` | `external_handoffs` | publish every finished planning document to the planning destination |
| `bmad-facilitate` | `[workflow]` | `external_sources` | read Confluence before drafting |
| `bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-retrospective` | `[workflow]` | `activation_steps_prepend` | read the ticket's Confluence page (unchanged) |
| `bmad-agent-po` | `[agent]` | `persistent_facts` | Jira identity clause plus type and status map (unchanged) |
| `bmad-agent-po` | `[workflow]` | `board_after`, `store_after` | publish ticket pages after board and store changes (unchanged) |

**Why 9 and not 10.** `bmad-facilitate` also declares `on_complete`. Its finalize runs `external_handoffs` at step 8 and `on_complete` at step 9 (`references/finalize.md`).

- Binding a publish text into both would publish every document twice.
- The old table used `on_complete` only on the three skills that had no `external_handoffs` (`bmad-ux`, `bmad-product-brief`, `bmad-prfaq`), and all three are gone.
- `on_complete` stays **unbound**, so a user may set it without a collision.

36.7 said "ten slots"; that count included `on_complete` before this check.

**One slot for every document type.** The publish slot no longer knows which document it publishes, because the skill used to tell it. Every planning document goes to the **same** planning destination, so no per-document routing is lost. The text names the finished document by its path in the run, not by its type.

**A known ordering caveat (40.3 to handle).**

- What happens: step 8 runs before Close, so the published page carries the document's pre-Close frontmatter (`status` not yet `final`).
- What 40.3 does: its publish text strips frontmatter or states the status, and says which it does.
- The alternative, publishing from `on_complete` after Close, is rejected. It moves the publish off the slot upstream documents for "where finished documents go" (its own example is a Confluence upload).

**Effort and risk**

- **Effort:**
  - 40.6 is the largest. It repoints every tool path to the grouped layout and moves `BMAD_CORE`.
  - 40.3 shrinks: 9 slots, and fewer texts.
- **Risk:**
  - `bmad-facilitate` has no `workflow.md`, so `render_skill.py` does not guard it. A bad override passes silently. This was true at the pin, and it now covers every planning document.
  - Mitigation: bind validates with `resolve_customization.py --check`, new at GA, which errors on an unknown key. This goes into 40.6.
- **Timeline:** one story is added before 40.3 and one is added in parallel with it.

## 4. Detailed change proposals

### 4.1 PRD: `prd/capabilities/ma-agents-v7-line.md`

**Bind target table, three rows replaced by two.**

OLD:
```
| bmad-prd, bmad-architecture, bmad-facilitate | `[workflow]` | `external_handoffs` | publish to planning destination |
| same three | `[workflow]` | `external_sources` | read Confluence before drafting |
| bmad-ux, bmad-product-brief, bmad-prfaq | `[workflow]` | `on_complete` | publish to planning destination |
```
NEW:
```
| bmad-facilitate | `[workflow]` | `external_handoffs` | publish every finished planning document to planning destination |
| bmad-facilitate | `[workflow]` | `external_sources` | read Confluence before drafting |
```

**FR290, the skill list.**

OLD: "publish to the planning destination from `bmad-prd`, `bmad-architecture`, `bmad-facilitate` (`external_handoffs`) and `bmad-ux`, `bmad-product-brief`, `bmad-prfaq` (`on_complete`); read Confluence before drafting in `bmad-prd`, `bmad-architecture`, `bmad-facilitate` (`external_sources`)"

NEW: "publish every finished planning document to the planning destination from `bmad-facilitate` (`external_handoffs`), which runs every planning, UX and architecture document; read Confluence before drafting in `bmad-facilitate` (`external_sources`)"

**Changelog:** add a 2026-12-10 entry to `prd/changelog.md`.

Rationale: the PRD is the one planning document amended in place. It names no epic, story or decision.

### 4.2 Architecture: new Decision P5-13

**Decision P5-13 (2026-12-10): GA re-pin to BMAD v7.2.0, with the bind re-targeted onto `bmad-facilitate` (FR280, FR281, FR290, FR303).**

- **P5-13.1** `bmadRef.core` and the `ma-bmad-extensions` CI pin move to `v7.2.0` (`c978bf85…`). No ref preserves `e734d3a`, by PO decision. The history records it; nothing fetches it.
- **P5-13.2** The bind target table is 9 slots on 6 skills (the table above). The five skills removed upstream are dropped, with no successor slot except `bmad-facilitate`. `bmad-facilitate` `on_complete` is deliberately unbound.
- **P5-13.3** The publish text is document-agnostic. It names the finished document by its path in the run, and handles the pre-Close frontmatter.
- **P5-13.4** Bind validates its output with `resolve_customization.py --check` in addition to its own checks. `bmad-facilitate` has no `workflow.md`, so `render_skill.py` does not guard any planning document.
- **P5-13.5** The Jira store deltas at GA (the `program` type key, the `tickets.py body` output as the `write` payload, and the workspace-merged store file) are a separate story. The 40.1 maps hold until then.

**Pointers.** P5-11.4 and P5-12.7 each gain a one-line pointer to P5-13. In the register, P5-13 gets a row, the total becomes 27, and the next free ID becomes P5-14. The changelog gets a 2026-12-10 entry.

### 4.3 Epics: `epics.md`, Epic 40 (backlog parts only)

- **40.3** is retargeted: "every override over the **nine** slots of the GA table (P5-13) carries the MCP-or-default conditional …".
- **New 40.6, Re-pin `ma-bmad-extensions` to BMAD v7.2.0.**
  - `BMAD_CORE` becomes `c978bf85`.
  - Every tool reads the grouped layout.
  - `bind-targets.toml` membership becomes the 9 slots (texts unchanged, so the publish roles move onto `bmad-facilitate` with today's texts).
  - Bind adds a `--check` validation.
  - The extensions CI is green on `v7.2.0`.
- **New 40.7, Jira store at GA.**
  - `program = ""` is added to `[tickets.types]`, and 40.1's AC6 equality fence is updated to "Epic 38 maps plus `program`".
  - The `write` verb names the `tickets.py body` output as its payload.
  - Workspace-merged store files: bind writes only the repository's file and says so.
- **Gates and waves:**
  - Wave 0: 40.1 ∥ 40.2 (done)
  - Wave 1: **40.6**
  - Wave 2: 40.3 ∥ **40.7**
  - Wave 3: 40.4
  - Wave 4: 40.5
- **Changelog:** add an entry to the frontmatter `changes` list.

### 4.4 Story files (backlog only)

| File | Change |
|---|---|
| `40-3-conditional-bind.md` | Context table and AC1, AC8 and Out of scope go from sixteen slots on eleven skills to nine on six. D4 now reads: `bmad-facilitate` is the one target without a `workflow.md`. Add the pre-Close frontmatter note. "Blocked on" gains 40.6 |
| `40-4-config-questions-and-required-set.md` | "sixteen slots" becomes "the slots of the Epic 38 shape" (migration still meets old projects bound with sixteen). Add L2: the required set's `bmad-agent-po` source is `…/skills/method`, no longer the same folder as `bmad` |
| `40-5-release-gate-mcp-and-fallback.md` | AC8: "sixteen slots" becomes "nine slots (P5-13)". "Blocked on" gains 40.6 and 40.7 |
| **new** `40-6-repin-extensions-v7-2-0.md` | the story file |
| **new** `40-7-jira-store-ga-deltas.md` | the story file |

`migration-2.toml` (40.4) must also clear overrides that an Epic 38 bind wrote into the five removed skills' `_bmad/custom/*.toml`. Those files survive the skills' removal, and bind no longer knows their slots. This is added to 40.4 as an AC.

### 4.5 Tracker: `sprint-status.yaml`

- Add rows `40-6-repin-extensions-v7-2-0: backlog` and `40-7-jira-store-ga-deltas: backlog`.
- Update the notes on epic-40 and 40-3.

## 5. Implementation handoff

- **Scope: Moderate.** PO and Dev. The architect writes P5-13; the decision content is fixed above.
- **Who does what:**
  - The developer agent applies 4.1 to 4.5 in one docs PR in `AI_Agents`.
  - Story 40.6 is implemented next, in `ma-bmad-extensions`.
  - 36.7 continues separately, on its AC3 onward.
- **Success criteria:**
  - The PRD, architecture, epics, stories and tracker all name the 9-slot table.
  - No document still claims sixteen slots for the GA pin.
  - 40.6 merges with the extensions CI green on `v7.2.0` before 40.3 starts.
