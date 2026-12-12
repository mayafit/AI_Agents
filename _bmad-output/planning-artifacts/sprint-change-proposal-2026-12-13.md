# Sprint Change Proposal: re-pin to BMAD v7.2.1, move the extensions tag, and settle the L3 `required_skills` version

**Status:** DRAFT — awaiting PO approval. One input is contested (see §3.2 and Q1); nothing here is applied to the PRD, the architecture, `epics.md` or `sprint-status.yaml` until it is approved.

**Date:** 2026-12-13 · **Trigger:** Story 36.7's AC7 verdict (`implementation-artifacts/epic-runs/epic-36/36-7-ga-regate.md`), blocking items 1, 3 and 5 · **Mode:** batch · **Scope:** Moderate (backlog reorganization plus two new architecture decisions)

**Precedent:** this proposal follows the shape of [`sprint-change-proposal-2026-12-10.md`](sprint-change-proposal-2026-12-10.md) (Decision P5-13), which handled the same class of change: a PO re-pin decision, recorded as a **new** decision with revision pointers rather than an edit to the decisions it revises.

---

## 1. Issue summary

Story 36.7's verdict is **STOP**, routed to the PO. Two of its five blocking items were settled on 2026-12-11/12 (items 2 and 4), one was settled in part (item 1), and two were left to a PO decision (items 3 and 5). This proposal records the two decisions the PO took on **2026-12-13** and plans the stories that those decisions, and the unfinished half of item 1, require.

### 1.1 Where the five blocking items stand (verified 2026-12-13)

| # | 36.7 blocking item | State today | Evidence |
|---|---|---|---|
| 1 | **Extensions on GA** — records declare `bmad` `6.13.0` from the flat source; `bmadRef.extensions` must move | **Half settled.** 40.6 moved the *sources* to the grouped layout (`…/skills/core-tools`, `…/skills/method`); the **version** was left at `6.13.0` and `bmadRef.extensions` has **not** moved | `ma-bmad-extensions` `aeadad5` (PR #16); all four `skills/bmod-*/bmod.toml` still read `version = "6.13.0"`; `ma-agents` `package.json` `bmadRef.extensions` = `v4.0.0-beta.1` |
| 2 | **Bind re-target** — nine P5-13.2 slots and `--check` | **Settled.** 40.3 merged | `ma-bmad-extensions` `c672629` (PR #18); `40-3-conditional-bind: done` |
| 3 | **The `required_skills` version (L3)** — needs an architect/PO decision | **Decided today — but on a premise the evidence does not support.** See §3.2 | this proposal, Decision **P5-15**; Q1 |
| 4 | **Adoption takes our blocks apart** — needs a new story | **Settled.** Delivered by 39.7, accepted by 39.8 on 2026-12-12 | `fabcec5`, `f30d819`; `39-7`/`39-8` both `done` |
| 5 | **The update check points users at `v7.2.1`** — needs a PO decision | **Decided today: re-pin.** See §3.1 | this proposal, Decision **P5-14** |

### 1.2 The two PO decisions of 2026-12-13

**Decision A — re-pin to upstream `v7.2.1` before GA.**

- Upstream tagged `v7.2.1` = `5b9138e610fb5f9d16e302b4be3f5f031f440864` on 2026-12-07, after P5-13 pinned `v7.2.0` = `c978bf8542c3f13f734dc70356266d40514c3a94`. Both SHAs re-verified today by `git ls-remote --tags`.
- **Driver (36.7 blocking item 5).** Online, our own `setup.py --status` reports `core-tools` and `method` as `newer-available 7.2.1` with top-level `"current": false` and `"next": "npx skills update"` (36.7 AC7 (a), recorded 2026-12-11). A user who follows that advice updates their installed core **away from** the commit the bundle was built and qualified against. Shipping `4.0.0` on `latest` while our own status output tells users to leave the pin is the defect.
- **The PO chose to re-pin rather than to ship on `7.2.0` and document the gap.**

**Decision B — the L3 `required_skills` version.**

- All four shipped records still declare `{ skill = "bmad", version = "6.13.0", … }`. Story 40.6 repointed the *sources* and left the version.
- **The PO chose "the version our pin declares"** — stated as the literal reading of P5-11.2 — and understood the number to be `7.2.1` after Decision A, knowing it is the tightest of the options 36.7 listed.
- **§3.2 shows that the literal reading of P5-11.2 yields `7.0.0`, not `7.2.1`.** The decision's *number* therefore rests on a premise the repositories contradict, while the decision's *intent* (deliberately tight) is unaffected. This proposal records the choice and escalates the reconciliation as **Q1** rather than deciding it.

---

## 2. Impact analysis

### 2.1 Checklist

| # | Item | Status | Note |
|---|---|---|---|
| 1.1 | Triggering story | [x] | 36.7, AC7 blocking items 1, 3 and 5 |
| 1.2 | Core problem | [x] | our own status output points users off the pin; the L3 version was never written; the bundled extensions tag predates Epics 38–40 |
| 1.3 | Evidence | [x] | `ls-remote` for both tags; the four `bmod.toml` records; `package.json` `bmadRef`; `git log v4.0.0-beta.1..main` in `ma-bmad-extensions`; upstream trees read at `e734d3a`, `c978bf85` and `5b9138e6` |
| 2.1 | Current epic (39) still completable | [x] | yes — 39.5 is the only story left and these stories are what unblock it |
| 2.2 | Epic-level changes | [!] | Epic 39 gains 39.9 and 39.10; Epic 40 gains 40.8 (Q2); 37.7's source tree moves to `v7.2.1` |
| 2.3 | Other epics | [!] | Epic 36 stays open on 36.7 (`review`), which keeps its own AC7 verdict; Epics 37, 38 and 40 stay as delivered history |
| 2.4 | Epics invalidated or new | [N/A] | **no new epic** — see §3.4 |
| 2.5 | Order or priority | [!] | strict chain: 40.8 → 39.9 → 39.10 → 39.5 |
| 3.1 | PRD conflict | [!] | FR302 (`:469`) carries the `6.13.0` literal **and** the gloss "the version `bmod-method` declares at `bmadRef.core`"; the F29 package map (`:58`) carries the literal alone |
| 3.2 | Architecture conflict | [!] | P5-11.2's `6.13.0` literal and the same gloss; P5-13.1's `v7.2.0` pin |
| 3.3 | UX | [N/A] | no UI |
| 3.4 | Other artifacts | [!] | `ma-bmad-extensions` `ci.yml` `BMAD_CORE` and `tools/test_pin.py`; `README.md`; `ma-agents` `package.json` (`bmadRef.core`, `bmadRef.extensions`, `version`), `CHANGELOG.md`, `DEVELOPMENT.md` release checklist, `docs/on-prem-runtime.md`; `sprint-status.yaml`; story files `37-7`, `39-5` |
| 4.1 | Direct adjustment | [x] | viable, recommended |
| 4.2 | Rollback | [N/A] | nothing delivered is undone; `v7.2.1` is a superset of `v7.2.0` |
| 4.3 | MVP review | [N/A] | scope unchanged |

### 2.2 What `v7.2.1` actually changes (measured today — 36.7 never measured it)

36.7's "Not run (2026-12-11)" table lists `v7.2.1` explicitly: *"Released after P5-13; not measured."* It is measured here at the level a re-pin plan needs; the full re-measurement is Story 39.10's job.

`git diff c978bf85 5b9138e6 -- skills/` is **12 files**:

| File | What changed | Why it matters to us |
|---|---|---|
| `skills/*/bmod-*/bmod.toml` (×5) | the `version` line only, `7.2.0` → `7.2.1` | **No skill was added, renamed or removed; `retired.toml` is unchanged in both `bmod-method` and `bmod-core-tools`.** The nine-slot bind table of P5-13.2 is therefore **unaffected**, and the 36.4 contract test should pass at `v7.2.1` with no fixture change |
| `skills/core-tools/bmad/scripts/setup.py` | 239 lines. Install staging reworked: `create_junction` and `publish_dir_mode` **removed**, `build_beside` and a `stage` helper added; `stored_module_answers` added | This is the script behind `--status`, `--list-config-questions` and `--module-answers` — the whole installer contract (FR284, FR302, NFR84). Dropping junction creation is a **Windows** behaviour change. Must be re-measured |
| `skills/method/bmod-method/scripts/tickets.py` | 46 lines. `top_level_containers()` added, returning top-level `program-*`, `initiative-*` and `epic-*`; `active_initiative` split into `resolve_active_initiative` + `active_initiative` | 40.7 read the container/leaf type sets out of `tickets.py` at `v7.2.0`. **Story 37.7 (backlog) is specified to read those sets from the pinned tree** — its source tree moves to `v7.2.1` |
| `skills/core-tools/bmad/scripts/migrate_v6.py`, `knowledge.py` | 78 / 54 lines | 36.1 AC9's migration report and the Atlas inputs; re-read, not assumed |
| `references/setup.md`, `help/ticketing-setup.md`, `migration-1.toml` | 2 lines each | text |

**Read: the re-pin is low-risk on the bind and the skill set, and non-trivial on `setup.py`.** That asymmetry is what shapes Story 39.10's scope in §3.3.

### 2.3 The extensions tag is further behind than "written for the old pin"

36.7 blocking item 1 says `bmadRef.extensions` must move. Verified today, the gap is larger than the re-pin:

- `bmadRef.extensions` = `v4.0.0-beta.1` = `15021a1` — the tag Story **37.6** cut.
- `git log v4.0.0-beta.1..main` in `ma-bmad-extensions` is **19 commits**: all six Epic 38 stories, Story 39.6, and all seven Epic 40 stories.

So the bundled extension tree today contains **no Epic 38, no 39.6 and no Epic 40 work at all** — not merely records written for the old pin. Every byte of Epic 40 (the MCP-only Jira store, the retired Confluence engine, the conditional bind, the five config questions, the re-pin itself) is invisible to an installed project until the tag moves. This enlarges the stakes of Story 39.9 but does not change its shape.

### 2.4 NFR86 makes the tag move a version-line bump

NFR86: *"Every `bmod.toml` record in `ma-bmad-extensions` carries the same version … a change in any module bumps that shared version … The installer bundles one `ma-bmad-extensions` tag, `bmadRef.extensions`."* `DEVELOPMENT.md` adds the release-checklist line *"`package.json` `version` and `bmadRef.extensions` agree (NFR86)"*, asserted by `test/package-version-line.test.js`.

Consequence, which is **not** optional and is not in the 36.7 item list: moving `bmadRef.extensions` to a new tag requires the four records' `version` **and** `ma-agents`' `package.json` `version` to move together, to `4.0.0-beta.2`. NFR84's `current` gate adds the ordering: `setup.py --status` reads the records from the extension repository's **`main`**, so the bump must be merged to `main` before the tag is cut and before any install test expects `current` (37.6 D3).

### 2.5 Epic and story impact

- **Epic 36** — 36.7 is `review` and Epic 36 is `in-progress`. 36.7's record is **not edited**; its AC7 verdict stays its own (Q6 decides who issues GO-39.5).
- **Epic 37** — `done`, but already carries two appended backlog stories (37.7, 37.8) created from 36.7's deltas. **37.7's pinned source tree moves to `v7.2.1`** (§2.2); that is a one-line context change to a `backlog` story file, not a retroactive edit.
- **Epic 38** — closed. Untouched.
- **Epic 39** — `in-progress`. Gains **39.9** and **39.10**. 39.5's "Blocked on" gains a clause.
- **Epic 40** — closed 2026-12-12. Gains **40.8** (Q2).
- **No `done` story, no closed epic's delivered stories and no part of 36.7's record is edited.**

### 2.6 Artifact conflicts

- **PRD (amended in place, as P5-13 did — it names no epic, story or decision):**
  - **FR302** (`:469`): the `6.13.0` literal **and** the gloss "the version `bmod-method` declares at `bmadRef.core`". `prd/capabilities/ma-agents-v7-line.md:58`: the literal only — the gloss appears once, in FR302.
  - `prd/changelog.md`: a 2026-12-13 entry.
- **Architecture (two new decisions, not edits):** **P5-14** and **P5-15** (§4.2). P5-11.2 and P5-13.1 each gain a one-line pointer.
- **Code (in the proposed stories, not here):** `ma-bmad-extensions` — `ci.yml` `BMAD_CORE`, `tools/test_pin.py`, `README.md`, the four records; `ma-agents` — `package.json`, `CHANGELOG.md`, `docs/on-prem-runtime.md`, the rebuilt bundle.

---

## 3. Recommended approach: direct adjustment

### 3.1 Decision A, as recorded

The pin moves to `v7.2.1` (`5b9138e6…`) in both repositories, in one step: `bmadRef.core` in `ma-agents` and `BMAD_CORE` + the `PIN` constant of `tools/test_pin.py` in `ma-bmad-extensions`. `v7.2.0` is **not** preserved by any ref, exactly as P5-13.1 declined to preserve `e734d3a`; the history records it.

Rejected alternative (the one the PO weighed): ship `4.0.0` on `v7.2.0` and document the `newer-available 7.2.1` message for 39.5. Rejected because the message is machine-generated by our own bundled `setup.py` on every status call, is visible to every online user, and tells them to do the one thing that invalidates the qualification the gate just performed. A release note cannot outrank the tool's own output.

Open risk the PO accepted: upstream may tag `v7.2.2` before 39.5 runs, re-opening the same question. There is no mitigation in the product; §4.3 proposes one line of policy in 39.10 instead (Q4 asks whether the PO wants it).

### 3.2 Decision B, as recorded — and the premise that does not hold

**What the PO chose:** the records carry "the version our pin declares", read as the literal P5-11.2 rule, understood as `7.2.1` after Decision A, chosen knowing it is the tightest option.

**What the repositories say.** P5-11.2 and FR302 both read: *"Each record declares `required_skills = [{ skill = "bmad", version = "6.13.0", source = <core source> }]`, **the version `bmod-method` declares at `bmadRef.core`**."* Read at the pin that sentence was written against — `e734d3a`:

| What `bmod-method` declared at `e734d3a` | Value |
|---|---|
| its own `[bmod] version` | `6.13.0-next` |
| its `required_skills` entry for `bmad` | **`version = "6.13.0"`** |

**`6.13.0` is the `required_skills` floor, not the module version.** The module version at that pin was `6.13.0-next`, which we never carried. So the literal rule is "carry the `bmad` version `bmod-method` requires", and applied at the new pin it yields:

| `bmod-method` at | its own version | its `bmad` requirement |
|---|---|---|
| `c978bf85` (v7.2.0) | `7.2.0` | **`7.0.0`** |
| `5b9138e6` (v7.2.1) | `7.2.1` | **`7.0.0`** |

**The literal reading of P5-11.2 gives `7.0.0` at both tags — and is therefore unchanged by Decision A.** The number `7.2.1` comes from the module version, which is a different field and the one reading the precedent rules out. 36.7's blocking item 3 framed the choice correctly and did not conflate them: *"`bmod-method` `7.2.0`, upstream's `bmad` `7.0.0`, or tea's `>= 7.0.2`."*

**The consequence the PO asked to be recorded prominently — stated in concrete terms, and it is real either way:**

> Upstream's own `bmod-method` requires `bmad` at **`version = "7.0.0"`** — a **floor**, not the module version, and the same floor at `v7.2.0` and at `v7.2.1`. If our four records carry **`7.2.1`**, our constraint is **strictly tighter than upstream's own**: a project whose installed `core-tools` sits anywhere in **`7.0.x` – `7.2.0`** satisfies upstream's `bmod-method` and is **refused** by every one of our modules. Upstream would accept that project; we would not. The PO chose this knowing it is the tightest of the options, so that a module of ours is never installed beside a core older than the one it was built against. It is written here, not buried in a record, so that it can be **revisited on evidence** — a user turned away at a core upstream accepts — rather than rediscovered by that user.

A fourth option exists that 36.7 did not list, found today: upstream's **`bmod-core-tools` declares `required_skills = ["bmad"]`** — the bare-string form, no version at all — at `e734d3a`, `v7.2.0` and `v7.2.1` alike. It is available if the PO wants to assert the dependency without any version constraint.

**This proposal does not pick the number.** It records the PO's choice as made (`7.2.1`), records that the stated rationale does not survive the provenance check, and escalates the reconciliation as **Q1**, which **gates Story 40.8** — the story that writes the number.

### 3.3 The remaining work, verified against both repositories

The brief's list was checked item by item. It is correct in substance; three things are added and one premise is corrected.

| | Remaining work | Verified | Correction / addition |
|---|---|---|---|
| 1 | Re-pin to `v7.2.1` across both repos, plus the L3 version in all four records | **Confirmed.** `BMAD_CORE` = `c978bf85…` (`ci.yml:18`), `PIN` = the same (`tools/test_pin.py:49`), `bmadRef.core` = the same, four records at `6.13.0` | **Added:** `tools/test_pin.py` fences the pin *and* the old `e734d3a` SHA out of the tree; moving the pin means moving `PIN`, deciding whether `OLD_PIN` becomes `c978bf85`, and re-reading the grouped-layout assertions. **Added:** `ci.yml` sets `SKILLS_CLI: 1.7.6` while `bmadRef.skillsCli` is `1.10.1` — a pre-existing drift 40.6 did not close (**Q5**) |
| 2 | `bmadRef.extensions` to a new tag containing Epic 40 | **Confirmed, and worse than stated.** The tag is 19 commits behind: Epics 38 and 40 entire, plus 39.6 (§2.3) | **Added:** NFR86 forces the four records' `version` **and** `package.json` `version` to `4.0.0-beta.2` with the tag (§2.4); the bump must reach extensions `main` before the tag is cut (NFR84 `current`). **Added:** the bundle must be rebuilt and its manifest re-recorded (36.7 AC3's figures are all at `v7.2.0`) |
| 3 | Re-run the 36.7 checks these touch, as a **new** story | **Confirmed as the right call — but the stated premise is wrong.** `36-7-ga-re-gate` is **`review`**, not `done`, and `epic-36` is **`in-progress`**, not closed | The new-story conclusion stands on better grounds: 36.7's record is a dated measurement of `v7.2.0` with its own verdict, and the project's own precedent for resolving a prior story's blocking verdict without touching its record is **Story 39.8** (a new story that moved the 39.7 row to `done` by acceptance). Because 36.7 is still open, **who issues GO-39.5 is a live question (Q6)**, not a given |
| — | — | — | **New, not on the list:** Story **37.7** (`backlog`) is specified to read the container/leaf type sets from the pinned tree, and `tickets.py` changed at `v7.2.1` (§2.2). Its source moves |
| — | — | — | **New, not on the list:** 39.5's own AC carries *"`could-not-check` … within 10 s per module (checks run in sequence)"*. 36.7 AC7 found `v7.2.0` made that check **parallel** with a 3.0 s per-source timeout, and `setup.py` changed again at `v7.2.1`. 39.5's timing AC should be re-read at the new pin before the gate runs |

**What is *not* remaining,** verified: 40.6 and 40.3 are merged (`aeadad5`, `c672629`); the adoption mitigation is delivered by 39.7 and accepted by 39.8 (`6a1f0be`, `fabcec5`); the bind table needs no change at `v7.2.1` (§2.2).

### 3.4 Where the stories live, and why — following how P5-13 handled it

P5-13 faced this question twice and answered it the same way both times:

- **P5-13.5** sent the GA Jira-store deltas to *"their own story after the re-pin"* — which became **40.7, inside Epic 40**, the open epic that owned the area. It did **not** open an epic.
- The 2026-12-10 proposal's checklist line 2.4 reads **"[N/A] no new epic"**, and line 2.3 routed the 37.x and 39.x deltas *"there … not by this proposal"* — to the epics that own those areas. Those became **37.7 and 37.8, appended to Epic 37 after that epic's row was already `done`.**

So the established answer is: **a new story goes to the epic that owns the mechanism it touches, even when that epic's row is `done`; a new epic is not opened for a delta.** Applied here:

| Story | Epic | Why that epic |
|---|---|---|
| **40.8** re-pin the extension repository to `v7.2.1` and write the L3 version | **Epic 40** (closed) | 40.6 is the re-pin story and it lives in Epic 40; the tools, `test_pin.py` and the four records it edits are all Epic 40's. Epic 37 is the precedent for appending to a closed epic. **Q2** asks the PO to confirm, because Epic 40's release gate (40.5) already ran at `v7.2.0` |
| **39.9** move `bmadRef`, cut the new extensions tag, bump the version line, rebuild the bundle | **Epic 39** | `bmadRef` and the bundle are Epic 39's territory — 39.1 is what set `bmadRef.extensions` to `v4.0.0-beta.1` in the first place, and NFR86's version agreement sits on Epic 39's release checklist. Cross-repo, like 40.4 |
| **39.10** re-measure at `v7.2.1` and resolve the 36.7 STOP | **Epic 39** | its output is the precondition for 39.5, Epic 39's last story; **Story 39.8 is the exact precedent** — a new story in the same epic resolving a prior story's blocking verdict without editing that story's record |

**A new Epic 41 is rejected:** P5-13 declined to open one for an equivalent delta; three stories across two existing owners do not constitute a capability; and an epic opened to hold them would have no gate of its own that is not already 39.5.

**Putting all three in Epic 39 is also rejected:** Epic 39's "Out of scope" says in terms *"module content (it lives in `ma-bmad-extensions`)"*. The extension-repository re-pin is module content and belongs with 40.6.

### 3.5 Ordering, and what 39.5 needs before it can start

```
  [Q1: the L3 number]
          │  gates
          ▼
  40.8  (ma-bmad-extensions: BMAD_CORE + test_pin PIN → v7.2.1; the L3 version in 4 records; CI green)
          │  merged to extensions main
          ▼
  39.9  (cross-repo: 4 records + package.json → 4.0.0-beta.2 on main; cut tag v4.0.0-beta.2;
          bmadRef.core → 5b9138e6, bmadRef.extensions → v4.0.0-beta.2; rebuild bundle; CHANGELOG)
          │
          ▼
  39.10 (re-measure the 36.7 checks these touch at v7.2.1; issue GO-39.5 or STOP)
          │
          ▼
  39.5  (release gate; 4.0.0 on dist-tag latest)

  37.7 / 37.8 (backlog, Epic 37) re-base onto v7.2.1 — after 40.8, before they are implemented.
              Whether the new tag waits for them is Q3.
```

**Hard constraints, each with its reason:**

1. **40.8 before 39.9.** The tag 39.9 cuts must already contain the re-pin, or the bundle would carry extension records built against `v7.2.0` while `bmadRef.core` is `v7.2.1` — the exact mismatch 36.7 blocking item 1 names.
2. **The version bump reaches extensions `main` before the tag is cut.** NFR84 requires `setup.py --status` to report `current` online, and the check reads the records from `main` (37.6 D3). A tag ahead of `main` reports `newer-available` and fails the gate.
3. **39.9 before 39.10.** There is nothing to re-measure until the pin and the tag have both moved; 36.7's AC3 figures (manifest hashes, file counts) are all `v7.2.0` and must be re-recorded against the new bundle.
4. **39.10 before 39.5.** 39.5's AC1 forbids waiving any of its three preconditions, and 36.7's GO-39.5 is one of them.

**What 39.5 needs before it can start — stated completely, as of today:**

| Precondition (39.5 story file) | State |
|---|---|
| BMAD-METHOD reaches GA upstream | **Satisfied.** `v7.2.0` and `v7.2.1` are upstream GA tags |
| **36.7's GO-39.5** | **Open — the one thing left.** Delivered by 39.10 (or by 36.7 itself; **Q6**) |
| Story 39.7 `done` | **Satisfied** 2026-12-12 by 39.8's acceptance, which is what opened `scripts/release-fence.js` |
| 39.1–39.4 and 39.6 merged | **Satisfied** |
| Epics 37 and 38 released | **Satisfied** at their gates (37.6, 38.6). 37.7/37.8 are appended backlog, not a release blocker — but see **Q3** |

Plus, newly: **39.9 merged**, because 39.5 gates the artifact 39.9 produces.

**Effort and risk.**

- **Effort.** 40.8 is small — the skills tree delta is 12 files and the bind table does not move (§2.2); the work is the pin constants, the four record lines and a green CI. 39.9 is mechanical but cross-repo and gated by a tag cut. **39.10 carries the real cost:** `setup.py` changed by 239 lines in the area that drives the whole installer contract, so the `--status` / `--module-answers` / `--list-config-questions` behaviours must be re-read, not assumed, and the two adopt runs must be re-run.
- **Risk.** Upstream tags `v7.2.2` mid-flight and the loop repeats (§3.1, Q4). The Windows install path changed upstream (`create_junction` removed) and our Windows smoke is the only thing that would catch it. The `4.0.0-beta.2` version line touches five files across two repositories; `test/package-version-line.test.js` is the fence.
- **Timeline.** Three stories in a strict chain ahead of 39.5. None of them can run in parallel.

---

## 4. Detailed change proposals

Nothing in §4 has been applied. Each is written as the edit to make on approval.

### 4.1 PRD: `prd/capabilities/ma-agents-v7-line.md`

**(a) FR302 (`:469`) and the package-map line (`:58`) — the `required_skills` version.** The final number is **Q1**; the wording below removes the ambiguity that produced the question, whichever number is chosen.

**FR302** carries both the literal and the gloss, and takes the full replacement.

OLD (FR302, the relevant clause):
```
Every module declares `required_skills = [{ skill = "bmad", version = "6.13.0", source = <core source> }, …]`,
the version `bmod-method` declares at `bmadRef.core`
```
NEW:
```
Every module declares `required_skills = [{ skill = "bmad", version = "<L3>", source = <core source> }, …]`.
`<L3>` is fixed by Decision P5-15 and is NOT read off `bmod-method` automatically: upstream's `bmod-method`
declares a FLOOR for `bmad` (`7.0.0` at both v7.2.0 and v7.2.1), while its own `[bmod] version` tracks the
release. P5-15 records which of the two our records carry and why.
```

The **package-map line (`:58`)** carries the literal alone — `version = "6.13.0"` becomes `version = "<L3>"`, with no gloss to replace.

Rationale: the FR302 gloss is what produced the contested premise of §3.2. It read as "the module version" and meant "the floor". The PRD is the one planning document amended in place, and it names no epic, story or decision.

**(b)** `prd/changelog.md`: add a 2026-12-13 entry naming the re-pin, the L3 clarification and the two new decisions. No FR is added, removed or withdrawn.

### 4.2 Architecture: two new decisions, P5-14 and P5-15

Both are **new decisions with revision pointers**, not edits — the rule P5-13 applied to P5-11.4 and P5-11.9.

---

**Decision P5-14: Re-pin to BMAD `v7.2.1` before GA, and move `bmadRef.extensions` onto a tag that carries Epic 40 (FR280, FR281, FR302, NFR84, NFR86) (2026-12-13)**

*Revises P5-13.1 (the pin) and the `v4.0.0-beta.1` value of P5-11.2's one-version-line rule. Recorded as a new decision, not an edit: P5-13 stays in force as written except for the commit P5-13.1 names. P5-13.2's nine-slot table, P5-13.3, P5-13.4 and P5-13.5 are untouched — verified at `v7.2.1`, where no upstream skill was added, renamed or removed and neither `retired.toml` changed.*

- **P5-14.1 — The pin moves to `v7.2.1`.** `bmadRef.core`, `ma-bmad-extensions` `BMAD_CORE` and `tools/test_pin.py`'s `PIN` move to `5b9138e610fb5f9d16e302b4be3f5f031f440864`. No ref preserves `c978bf85`; the history records it. Driver: our own bundled `setup.py --status` reports `newer-available 7.2.1` / `next: npx skills update` online, and following that advice leaves the bundled pin (36.7 blocking item 5).
- **P5-14.2 — The `v7.2.1` delta is small on the skill set and material on `setup.py`.** Twelve files under `skills/`: five record `version` lines, `setup.py` (install staging reworked, `create_junction` and `publish_dir_mode` removed), `tickets.py` (`top_level_containers` added, returning `program-*` / `initiative-*` / `epic-*`), `migrate_v6.py`, `knowledge.py` and three text files. The bind table does not move. What must be re-measured is the installer contract, not the overlay.
- **P5-14.3 — `bmadRef.extensions` moves to a new tag that carries Epics 38–40.** `v4.0.0-beta.1` is 19 commits behind `ma-bmad-extensions` `main`: the whole of Epics 38 and 40 and Story 39.6 are absent from every installed project until it moves. Under NFR86 the move is a shared version bump — the four records and `ma-agents` `package.json` go to `4.0.0-beta.2` together — and under NFR84 the bump reaches `main` before the tag is cut.
- **P5-14.4 — Story 37.7 reads `v7.2.1`.** 37.7 is specified to read the container and leaf type sets from the pinned tree rather than hard-code them; `tickets.py` changed at `v7.2.1`, so its source is the new pin.
- **Rejected alternatives.** Ship `4.0.0` on `v7.2.0` and document the `newer-available` message for 39.5 (the message is our own tool's output on every online status call and outranks a release note). Preserve `c978bf85` behind a ref (declined, as P5-13.1 declined it for `e734d3a`).
- **Risks.** Upstream tags `v7.2.2` before 39.5 runs and the question re-opens — no mitigation in the product; a policy line is proposed in 39.10 (Q4). `setup.py`'s install staging changed on the path our Windows smoke exercises; mitigation is that 39.10 re-runs it rather than reasoning about it.
- **Affects:** `ma-bmad-extensions` — `.github/workflows/ci.yml` (`BMAD_CORE`), `tools/test_pin.py`, `README.md`, the four `bmod.toml` records; `ma-agents` — `package.json` (`bmadRef.core`, `bmadRef.extensions`, `version`), the rebuilt bundle and its manifest, `CHANGELOG.md`, `DEVELOPMENT.md`, `docs/on-prem-runtime.md`.

---

**Decision P5-15: The `required_skills` version our records carry (FR302, NFR84) (2026-12-13)**

*Revises the `6.13.0` literal and the gloss "the version `bmod-method` declares at `bmadRef.core`" in P5-11.2, and the identical clause in FR302. P5-11.2 stays in force as written in every other respect and gains a one-line pointer.*

- **P5-15.1 — The decision the PO took.** The records carry "the version our pin declares", chosen deliberately as the tightest of the options Story 36.7 listed, so that a module of ours is never installed beside a core older than the one it was built against. **The PO's number is `7.2.1`.**
- **P5-15.2 — The provenance, recorded because it contradicts the stated rationale.** At `e734d3a`, `bmod-method`'s own `[bmod] version` was `6.13.0-next` and its `required_skills` entry for `bmad` was `6.13.0`. The number we have carried since P5-11.2 is therefore the **floor**, not the module version — so the *literal* reading of P5-11.2 yields `7.0.0`, both at `v7.2.0` and at `v7.2.1`, and is unchanged by P5-14. `7.2.1` is the module version, a different field. **The choice of `7.2.1` is a deliberate departure from P5-11.2's rule, not an application of it, and is recorded as such.** Reconciliation is **Q1**, and it gates Story 40.8.
- **P5-15.3 — The consequence, stated in concrete terms.** Upstream's `bmod-method` requires `bmad` at `version = "7.0.0"` — a floor, identical at `v7.2.0` and `v7.2.1`. Carrying `7.2.1` makes our constraint **strictly tighter than upstream's own**: a project whose `core-tools` sits in `7.0.x` – `7.2.0` satisfies upstream's `bmod-method` and is **refused** by all four of our modules. Upstream would accept that project; we would not. This is written here, prominently, so that it can be revisited on evidence — a user turned away at a core upstream accepts — rather than rediscovered by that user.
- **P5-15.4 — The option set, for the revisit.** `7.0.0` (upstream's floor, and P5-11.2's literal rule); `7.2.1` (the module version, the tightest, the PO's choice); `>= 7.0.2` (a range — the form `tea` `v4.10.3` uses); or **no version at all** — upstream's own `bmod-core-tools` declares the bare `required_skills = ["bmad"]` at `e734d3a`, `v7.2.0` and `v7.2.1` alike. The fourth was not in 36.7's list and is recorded here for completeness.
- **P5-15.5 — One number, four records.** Whatever the number, all four records carry it identically; `tools/` gains or keeps a check that they do not drift apart.
- **Affects:** `ma-bmad-extensions` — the four `skills/bmod-*/bmod.toml` records; `ma-agents` — PRD FR302 and the F29 package map.

---

**Register (`architecture.md`).** P5-14 and P5-15 each get a row. Totals go from *"27 numbered decisions (P2-1 … P5-13)"* to **29 (P2-1 … P5-15)**; **next free decision ID becomes P5-16**. P5-11 and P5-13 gain revision notes in their register rows, and P5-11.2 and P5-13.1 gain one-line pointers in the shard. `architecture/decisions/bmad-integration-and-bundling.md` gains both decision bodies; the changelog gets a 2026-12-13 entry.

### 4.3 Epics: `epics.md`

**Epic 40 — new Story 40.8 (appended; Q2).**

> **40.8** Re-pin `ma-bmad-extensions` to BMAD v7.2.1 and write the L3 `required_skills` version — `BMAD_CORE` and `tools/test_pin.py`'s `PIN` move from `c978bf85` to `5b9138e6` (v7.2.1, P5-14.1), with the old-pin fence re-aimed; the four `bmod.toml` records' `required_skills` `bmad` version moves from `6.13.0` to the number P5-15 fixes, identically in all four, with a check that they cannot drift apart; the grouped-layout assertions of `tools/bmad_tree.py` are re-read against `v7.2.1` rather than assumed; the whole extensions CI is green on `v7.2.1` and no `c978bf85` remains in it. **The record `version` line is NOT touched here** — the shared bump belongs to the tag cut (39.9, NFR86). **Blocked on: Q1 (the number).**

Epic 40's waves gain **Wave 5: 40.8**.

**Epic 39 — new Stories 39.9 and 39.10.**

> **39.9** Move the target and cut the extensions tag — the four records' `version` and `ma-agents` `package.json` `version` move to `4.0.0-beta.2` and reach extensions `main` first (NFR84, 37.6 D3); the tag `v4.0.0-beta.2` is cut on that commit; `bmadRef.core` moves to `5b9138e6` and `bmadRef.extensions` to `v4.0.0-beta.2`; the bundle is rebuilt on both platforms and its manifest hashes and file counts re-recorded (36.7 AC3's figures are all `v7.2.0`); `skillsCli`, `tea` and `cis` are re-picked at the new pin as 36.7 AC3 did; `test/package-version-line.test.js` and the `files` allowlist test stay green; `CHANGELOG.md` records that the extension tree moves from the 37.6 tag to one carrying Epics 38–40, and `docs/on-prem-runtime.md`'s wheelhouse-rebuild note is re-dated. **Blocked on 40.8.**
>
> **39.10** Re-measure at `v7.2.1` and resolve the 36.7 STOP — re-runs only what the re-pin and the tag move touch, each named in advance: `test/customize-contract-v7.test.js` (the 36.4 contract test, expected green unchanged — the bind table does not move at `v7.2.1`, P5-14.2), `test/instruction-file-coexistence.test.js`, the **two real `adopt` runs** of 36.5 AC9 at the new pin with 39.7's mitigation in place, and the `setup.py` contract that changed by 239 lines (`--status` states and timing, `--list-config-questions`, `--module-answers`) on **both** platforms, Windows included, because upstream removed `create_junction` from the install path. It records a dated gate record in the 37.6 form and ends in a **GO-39.5 or a STOP** (Q6 decides whether it issues that line itself or hands the evidence to 36.7). It does **not** edit 36.7's record, any `done` story or any closed epic — the Story 39.8 pattern. **Blocked on 39.9.**

Epic 39's waves gain **Wave 5: 39.9 → Wave 6: 39.10**, with 39.5 moving to **Wave 7**. The epic's "Gates and dependencies" line gains: *"39.5 needs 39.9 merged and 39.10's GO-39.5."*

**Epic 37 — one line on 37.7 (a `backlog` story).** Its pinned source tree becomes `v7.2.1` (P5-14.4), and its "blocked on" gains 40.8.

**Changelog:** an entry in the frontmatter `changes` list.

### 4.4 Story files

| File | Change |
|---|---|
| **new** `40-8-repin-extensions-v7-2-1.md` | the story file |
| **new** `39-9-move-target-and-cut-extensions-tag.md` | the story file |
| **new** `39-10-remeasure-at-v7-2-1.md` | the story file |
| `37-7-atlas-program-containers.md` | the pinned tree becomes `5b9138e6` (v7.2.1); `tickets.py` now exposes `top_level_containers()` returning `program-*` / `initiative-*` / `epic-*`, which is the set the story reads; "blocked on" gains 40.8 |
| `39-5-release-gate-ga.md` | "Blocked on" gains 39.9 and 39.10; a note that the *"10 s per module, checks run in sequence"* budget must be re-read at `v7.2.1` (`v7.2.0` made it parallel with a 3.0 s per-source timeout, 36.7 AC7) |

**No edit to** `36-7-ga-regate.md`, to any `done` story file, or to a delivered story of Epics 37, 38 or 40.

### 4.5 Tracker: `sprint-status.yaml`

- Add `40-8-repin-extensions-v7-2-1: backlog`, `39-9-move-target-and-cut-extensions-tag: backlog`, `39-10-remeasure-at-v7-2-1: backlog`.
- Update the notes on `epic-39`, `epic-40`, `36-7-ga-re-gate`, `37-7-atlas-program-containers` and `39-5-release-gate-ga` with the new chain.
- `36-7-ga-re-gate` **stays `review`** (Q6 may change that; this proposal does not).

---

## 5. Open questions for the PO

Each is a decision this proposal declines to take.

| # | Question | Why it is not decided here | Blocks |
|---|---|---|---|
| **Q1** | **The L3 number.** The stated rationale ("the literal reading of P5-11.2") yields **`7.0.0`**, not `7.2.1` — §3.2 shows `6.13.0` was upstream's **floor**, not `bmod-method`'s module version. Does the PO (a) keep **`7.2.1`**, now recorded as a deliberate departure from P5-11.2 rather than an application of it; (b) take **`7.0.0`**, the literal rule, which P5-14 then leaves unchanged; (c) a range such as **`>= 7.0.2`**; or (d) **no version**, the bare `required_skills = ["bmad"]` upstream's own `bmod-core-tools` uses? | It is a product decision about how tight our compatibility claim should be, taken originally on a premise the repositories contradict | **40.8** — and therefore the whole chain |
| **Q2** | **Does 40.8 go into the closed Epic 40, or does Epic 41 open?** §3.4 recommends Epic 40 on the Epic 37 precedent (37.7/37.8 appended after Epic 37's row went `done`). The counter-argument is that Epic 40's release gate, 40.5, already ran at `v7.2.0`, so an appended story leaves that gate's verdict covering less than the epic | Appending to a closed epic whose gate has run is the PO's call, not the proposal's | 40.8's placement only |
| **Q3** | **What must the new extensions tag contain?** Epic 40 only (cut now), or also Stories 37.7 and 37.8, which are `backlog` in `ma-bmad-extensions`? Waiting folds two unstarted stories into the critical path of 39.5; not waiting means a second `bmadRef.extensions` move later | A scope-versus-schedule trade the PO owns | 39.9 |
| **Q4** | **The `v7.2.2` policy.** If upstream tags again before 39.5 runs, do we re-pin again, or does a stated cut-off date freeze the pin for the gate? There is no mitigation in the product | Naming a cut-off is a release decision | nothing today; it would re-open Decision A |
| **Q5** | **The `SKILLS_CLI` drift.** `ma-bmad-extensions` `ci.yml` pins `SKILLS_CLI: 1.7.6` while `ma-agents` `bmadRef.skillsCli` is `1.10.1` (re-picked by 36.7 AC3). Pre-existing, not caused by anything here. Close it inside 40.8, or leave it and record it? | Scope of a story the PO is approving | 40.8's scope |
| **Q6** | **Who issues GO-39.5?** Contrary to the brief's premise, `36-7-ga-re-gate` is **`review`** and `epic-36` is **`in-progress`**. So either (a) 39.10 issues GO-39.5 and 36.7 then closes on it — the Story 39.8 pattern, and the option this proposal is written for; or (b) 39.10 produces the evidence and 36.7, still open, issues its own AC7 verdict on it. **Either way 36.7's existing record is not edited.** | AC7's verdict is 36.7's own; who owns the line when the story is still open is the PO's call | the wording of 39.10's final AC |

---

## 6. Implementation handoff

- **Scope: Moderate.** PO and Dev. The architect writes P5-14 and P5-15; both bodies are fixed above apart from the number Q1 settles.
- **Who does what:**
  1. The PO answers **Q1**, and ideally Q2, Q3 and Q6.
  2. The developer agent applies §4.1–§4.5 in one docs PR in `AI_Agents`.
  3. **40.8** is implemented in `ma-bmad-extensions`.
  4. **39.9**, cross-repo, cuts `v4.0.0-beta.2` and moves `bmadRef`.
  5. **39.10** re-measures and resolves the STOP.
  6. **39.5** runs.
- **Success criteria:**
  - No document still names `c978bf85` as the pin, and no record still declares `bmad` `6.13.0`.
  - `bmadRef.extensions` names a tag whose tree contains Epic 40, and `package.json` `version` equals it.
  - 36.7's STOP is resolved by a dated record that edits nothing `done`.
  - The tightness consequence of P5-15.3 is readable in the architecture, not only here.
