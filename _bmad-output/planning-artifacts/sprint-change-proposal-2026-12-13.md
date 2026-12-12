# Sprint Change Proposal: re-pin to BMAD v7.2.1, move the extensions tag, and settle the L3 `required_skills` version

**Status:** FINAL — the six questions this proposal raised were put to the PO on 2026-12-13 and answered the same day; the answers are recorded in §5 and worked into the body. Awaiting the PO's approval to apply: nothing here is yet applied to the PRD, the architecture, `epics.md` or `sprint-status.yaml`.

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
| 3 | **The `required_skills` version (L3)** — needs an architect/PO decision | **Decided today: `7.2.1`**, reaffirmed after the provenance correction of §3.2 and recorded as a knowing departure | this proposal, Decision **P5-15** |
| 4 | **Adoption takes our blocks apart** — needs a new story | **Settled.** Delivered by 39.7, accepted by 39.8 on 2026-12-12 | `fabcec5`, `f30d819`; `39-7`/`39-8` both `done` |
| 5 | **The update check points users at `v7.2.1`** — needs a PO decision | **Decided today: re-pin.** See §3.1 | this proposal, Decision **P5-14** |

### 1.2 The two PO decisions of 2026-12-13

**Decision A — re-pin to upstream `v7.2.1` before GA.**

- Upstream tagged `v7.2.1` = `5b9138e610fb5f9d16e302b4be3f5f031f440864` on 2026-12-07, after P5-13 pinned `v7.2.0` = `c978bf8542c3f13f734dc70356266d40514c3a94`. Both SHAs re-verified today by `git ls-remote --tags`.
- **Driver (36.7 blocking item 5).** Online, our own `setup.py --status` reports `core-tools` and `method` as `newer-available 7.2.1` with top-level `"current": false` and `"next": "npx skills update"` (36.7 AC7 (a), recorded 2026-12-11). A user who follows that advice updates their installed core **away from** the commit the bundle was built and qualified against. Shipping `4.0.0` on `latest` while our own status output tells users to leave the pin is the defect.
- **The PO chose to re-pin rather than to ship on `7.2.0` and document the gap.**

**Decision B — the L3 `required_skills` version.**

- All four shipped records still declare `{ skill = "bmad", version = "6.13.0", … }`. Story 40.6 repointed the *sources* and left the version.
- **The PO chose "the version our pin declares"**, first stated as the literal reading of P5-11.2, with the number `7.2.1` after Decision A.
- §3.2 shows that P5-11.2's sentence is **ambiguous rather than contradicted**: at the old pin the two readings it can bear produced the same number, and they diverge for the first time at `v7.2.x`. The reading the PO took is the one upstream's own requirement check actually compares against.
- **The PO was re-asked on 2026-12-13 with that correction in front of them** — that `7.0.0` is upstream's floor, that the floor reading is unchanged by the re-pin, and that `7.2.1` is strictly tighter than upstream's own constraint — **and reaffirmed `7.2.1`**. It is recorded as a **deliberate departure from upstream's convention, taken knowingly** (P5-15), not as an application of P5-11.2.

---

## 2. Impact analysis

### 2.1 Checklist

| # | Item | Status | Note |
|---|---|---|---|
| 1.1 | Triggering story | [x] | 36.7, AC7 blocking items 1, 3 and 5 |
| 1.2 | Core problem | [x] | our own status output points users off the pin; the L3 version was never written; the bundled extensions tag predates Epics 38–40 |
| 1.3 | Evidence | [x] | `ls-remote` for both tags; the four `bmod.toml` records; `package.json` `bmadRef`; `git log v4.0.0-beta.1..main` in `ma-bmad-extensions`; upstream trees read at `e734d3a`, `c978bf85` and `5b9138e6` |
| 2.1 | Current epic (39) still completable | [x] | yes — 39.5 is the only story left and these stories are what unblock it |
| 2.2 | Epic-level changes | [!] | Epic 39 gains 39.9 and 39.10; Epic 40 gains 40.8 and 40.9, appended after its gate; 37.7's source tree moves to `v7.2.1` |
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

- **Epic 36** — 36.7 is `review` and Epic 36 is `in-progress`. Nothing here edits 36.7's record; **36.7 updates its own AC7 verdict** on 39.10's evidence, which is what `review` is for.
- **Epic 37** — `done`, but already carries two appended backlog stories (37.7, 37.8) created from 36.7's deltas. **37.7's pinned source tree moves to `v7.2.1`** (§2.2); that is a one-line context change to a `backlog` story file, not a retroactive edit.
- **Epic 38** — closed. Untouched.
- **Epic 39** — `in-progress`. Gains **39.9** and **39.10**. 39.5's "Blocked on" gains a clause.
- **Epic 40** — closed 2026-12-12. Gains **40.8** and **40.9**, appended after its gate, with a pointer on the 40.5 gate record (§3.4.1).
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

**The cut-off, proposed rather than left open (Q4).** Upstream may tag again before 39.5 runs, and nothing in the product prevents it. The recommendation is a rule, not a case-by-case judgement:

> **The pin freezes at the tag Story 39.10 measures.** Any upstream tag published after 39.10 begins its measurement is **post-GA work**: it does not re-open the pin, does not block 39.5, and is handled by a correct-course after `4.0.0` ships.

Reasoning. The cost of re-pinning is not the pin — §2.2 shows that is twelve files — it is **39.10**, which re-runs the installer contract and two real `adopt` runs on two platforms. Chasing each tag restarts that measurement and makes the GA date a function of upstream's release cadence rather than of our readiness, which is the same trap 39.5's story file already names for 39.1–39.4. A frozen pin is also the honest thing to publish: `4.0.0` would claim a gate pass at exactly the commit the gate ran against. The residual — our `--status` may again say `newer-available` shortly after GA — is the *ordinary* steady state of a pinned bundle, not the defect Decision A fixes; that defect was shipping GA while the message was *already* true and known. The README and CHANGELOG advice 36.7 added covers the ordinary case.

### 3.2 Decision B — the ambiguity in P5-11.2, and what the mechanism actually compares

**What the PO chose:** the records carry "the version our pin declares" — `7.2.1` after Decision A — knowing it is the tightest option.

**P5-11.2 and FR302 both read:** *"Each record declares `required_skills = [{ skill = "bmad", version = "6.13.0", source = <core source> }]`, **the version `bmod-method` declares at `bmadRef.core`**."* That sentence can bear two readings, and at the pin it was written against they produce the same number — which is why nobody had to choose until now.

| At `e734d3a` | Value | Reading it supports |
|---|---|---|
| `bmod-method`'s `required_skills` entry for `bmad` | **`6.13.0`** | "the floor `bmod-method` requires" |
| `bmod-core-tools`' own `[bmod] version` | `6.13.0-next` | "the version of the core module in our pinned tree" |

The second reading reaches `6.13.0` through a rule in upstream's own comparator: `requirement_state` (`bmad/scripts/bmod_utils.py`) treats an installed `X-next` as **satisfying** a minimum of `X`, because *"the development branch carries `X-next` until `X` is released, and that build already holds everything `X` will."* So `6.13.0` is simultaneously the floor `bmod-method` declared and the release form of the pinned core module's own version. **The two readings were indistinguishable at the old pin. They diverge for the first time at `v7.2.x`**, where upstream froze `bmod-method`'s `bmad` floor at `7.0.0` while the module version went on advancing:

| `bmod-method` / `bmod-core-tools` at | the `bmad` floor `bmod-method` declares | the core module's own version |
|---|---|---|
| `c978bf85` (v7.2.0) | `7.0.0` | `7.2.0` |
| `5b9138e6` (v7.2.1) | **`7.0.0`** | **`7.2.1`** |

**Which field the mechanism compares, read at `v7.2.1` [verified].** `unmet_entries` records our declared version as `"minimum"`, and `requirement_check` resolves the installed side through `skill_module_version`, whose docstring is explicit: *"The version of the module an installed skill belongs to. Skills carry no version."* For the requirement `{ skill = "bmad", … }` that module is **`bmod-core-tools`**, so the comparison is *our number* against **`bmod-core-tools`' `[bmod] version`**, with **minimum** semantics (`outdated` below it, `None` at or above).

So the PO's reading is the coherent one and names the field that is actually compared: **`7.2.1` is the exact version of the core module in the pinned tree.** The floor reading (`7.0.0`) remains available and is what the literal sentence yields if "declares" is read as "requires" — it is also, as it happens, **unchanged by the re-pin**. 36.7's blocking item 3 listed the first three options without conflating them: *"`bmod-method` `7.2.0`, upstream's `bmad` `7.0.0`, or tea's `>= 7.0.2`."*

**The consequence the PO asked to be recorded prominently — stated in concrete terms, and it is real on the chosen number:**

> Upstream's own `bmod-method` requires `bmad` at **`version = "7.0.0"`** — a **floor**, and the same floor at `v7.2.0` and at `v7.2.1`. Our four records carry **`7.2.1`**, so our constraint is **strictly tighter than upstream's own**: a project whose installed `core-tools` sits anywhere in **`7.0.x` – `7.2.0`** satisfies upstream's `bmod-method` and is **refused** by every one of our modules — reported `outdated`, with an update command, not installed. Upstream would accept that project; we would not. The PO chose this knowing it is the tightest of the options, so that a module of ours is never installed beside a core older than the one it was built against.
>
> **Second consequence, and it is permanent: every future re-pin must move all four records again.** Because the number tracks the pinned core module's version rather than a floor, a pin that moves without the records moving leaves them contradicting the pin — claiming a minimum the bundled core no longer matches. The floor form had no such coupling: `7.0.0` would have survived `v7.2.0`, `v7.2.1` and every tag until upstream raised its own floor. This is the standing cost of the choice, and it belongs in the re-pin checklist, not in anyone's memory.
>
> Both consequences are written here, and in P5-15, rather than buried in a record, so that the choice can be **revisited on evidence** — a user turned away at a core upstream accepts — rather than rediscovered by that user.

**A fourth option, found today and not in 36.7's list:** upstream's own **`bmod-core-tools` declares the bare `required_skills = ["bmad"]`** — no version at all — at `e734d3a`, `v7.2.0` and `v7.2.1` alike. Its consequence, in one line: the dependency is asserted and *never* version-checked, so any installed `bmad` satisfies it, a re-pin never touches the records — and a module of ours would install silently beside a core years older than the one it was built against, which is precisely the failure the PO is buying protection from. **Considered and rejected** on that ground.

**The number is `7.2.1`** (Q1, answered 2026-12-13 after the correction above was put to the PO). Story 40.8 writes it.

### 3.3 The remaining work, verified against both repositories

The brief's list was checked item by item. It is correct in substance; three things are added and one premise is corrected.

| | Remaining work | Verified | Correction / addition |
|---|---|---|---|
| 1 | Re-pin to `v7.2.1` across both repos, plus the L3 version in all four records | **Confirmed.** `BMAD_CORE` = `c978bf85…` (`ci.yml:18`), `PIN` = the same (`tools/test_pin.py:49`), `bmadRef.core` = the same, four records at `6.13.0` | **Added:** `tools/test_pin.py` fences the pin *and* the old `e734d3a` SHA out of the tree; moving the pin means moving `PIN`, deciding whether `OLD_PIN` becomes `c978bf85`, and re-reading the grouped-layout assertions. **Added, and split out into its own story:** `ci.yml` sets `SKILLS_CLI: 1.7.6` while `bmadRef.skillsCli` is `1.10.1`, so the per-module NFR84 gate has been proving the modules against a different Skills CLI from the one `ma-agents` ships. **Pre-existing; not caused by anything in this proposal.** Story **40.9**, §3.6 |
| 2 | `bmadRef.extensions` to a new tag containing Epic 40 | **Confirmed, and worse than stated.** The tag is 19 commits behind: Epics 38 and 40 entire, plus 39.6 (§2.3) | **Added:** NFR86 forces the four records' `version` **and** `package.json` `version` to `4.0.0-beta.2` with the tag (§2.4); the bump must reach extensions `main` before the tag is cut (NFR84 `current`). **Added:** the bundle must be rebuilt and its manifest re-recorded (36.7 AC3's figures are all at `v7.2.0`) |
| 3 | Re-run the 36.7 checks these touch, as a **new** story | **Confirmed as the right call — but the stated premise is wrong.** `36-7-ga-re-gate` is **`review`**, not `done`, and `epic-36` is **`in-progress`**, not closed | The new story (39.10) still does the **measuring**, because 36.7's record is a dated measurement of `v7.2.0` and a new measurement is new work. But **36.7 carries the verdict** (Q6, answered): a story in `review` updating its AC7 on new evidence is what `review` is for, not a retroactive edit, and it keeps one GO-39.5 in one place instead of two records disagreeing about who issued it |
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
| **40.8** re-pin the extension repository to `v7.2.1` and write the L3 version | **Epic 40** (closed) | 40.6 is the re-pin story and it lives in Epic 40; the tools, `test_pin.py` and the four records it edits are all Epic 40's. Epic 37 is the precedent for appending to a closed epic. **Confirmed by the PO (Q2)**, on the condition in §3.4.1 |
| **40.9** close the `SKILLS_CLI` drift | **Epic 40** (closed) | same owner: the extensions CI is Epic 40's by way of 40.6, and the drift is in `ci.yml`. §3.6 |
| **39.9** move `bmadRef`, cut the new extensions tag, bump the version line, rebuild the bundle | **Epic 39** | `bmadRef` and the bundle are Epic 39's territory — 39.1 is what set `bmadRef.extensions` to `v4.0.0-beta.1` in the first place, and NFR86's version agreement sits on Epic 39's release checklist. Cross-repo, like 40.4 |
| **39.10** re-measure at `v7.2.1` and resolve the 36.7 STOP | **Epic 39** | its output is the precondition for 39.5, Epic 39's last story; **Story 39.8 is the exact precedent** — a new story in the same epic resolving a prior story's blocking verdict without editing that story's record |

**A new Epic 41 is rejected:** P5-13 declined to open one for an equivalent delta; three stories across two existing owners do not constitute a capability; and an epic opened to hold them would have no gate of its own that is not already 39.5.

**Putting all three in Epic 39 is also rejected:** Epic 39's "Out of scope" says in terms *"module content (it lives in `ma-bmad-extensions`)"*. The extension-repository re-pin is module content and belongs with 40.6.

#### 3.4.1 The condition on appending to Epic 40 (PO, Q2)

Epic 40's release gate, Story **40.5**, ran at `v7.2.0` and closed on a PO waiver of its AC1. Appending 40.8 and 40.9 means its PASS no longer describes the epic's final state. The PO's condition:

> The 40.5 gate record (`epic-runs/epic-40/40-5-release-gate.md`) gains a **pointer** recording that later stories followed it, and that its PASS describes the epic **as it stood at `v7.2.0`**.

This is an **append** — a dated line at the end, naming 40.8 and 40.9. It does **not** edit a finding, does **not** touch the verdict, and does **not** reopen the AC1 waiver of 2026-12-12. It is the same device P5-11.4 and P5-12.7 received when P5-13 revised them: the original text stands and carries a pointer to what came after.

#### 3.4.2 Where 37.7 and 37.8 stand (PO, Q3)

**The new extensions tag does not wait for them.** They are backlog Atlas work, and gating GA on two unstarted stories delays a release that does not need them. They re-base onto `v7.2.1` after 40.8 — which the re-pin makes necessary anyway, since `tickets.py` gained `top_level_containers()` and 37.7 reads its type sets from the pinned tree (§2.2). Consequence, accepted: when they land they will need a **later** `bmadRef.extensions` move, in their own story, after `4.0.0`.

### 3.5 Ordering, and what 39.5 needs before it can start

```
  40.8  (ma-bmad-extensions: BMAD_CORE + test_pin PIN → v7.2.1; `bmad` 7.2.1 in all 4 records; CI green)
          │  merged to extensions main
          │                                 40.9 (SKILLS_CLI 1.7.6 → 1.10.1) runs alongside, §3.6
          ▼
  39.9  (cross-repo: 4 records + package.json → 4.0.0-beta.2 on main; cut tag v4.0.0-beta.2;
          bmadRef.core → 5b9138e6, bmadRef.extensions → v4.0.0-beta.2; rebuild bundle; CHANGELOG)
          │
          ▼
  39.10 (re-measure the 36.7 checks these touch at v7.2.1; hand the evidence to 36.7)
          │
  36.7  (in `review`: updates its AC7 verdict on that evidence — GO-39.5 or STOP)
          │
          ▼
  39.5  (release gate; 4.0.0 on dist-tag latest)

  37.7 / 37.8 (backlog, Epic 37) re-base onto v7.2.1 — after 40.8, before they are implemented.
              The tag does NOT wait for them (§3.4.2); they get a later bmadRef move, post-4.0.0.
```

**Hard constraints, each with its reason:**

1. **40.8 before 39.9.** The tag 39.9 cuts must already contain the re-pin, or the bundle would carry extension records built against `v7.2.0` while `bmadRef.core` is `v7.2.1` — the exact mismatch 36.7 blocking item 1 names.
2. **The version bump reaches extensions `main` before the tag is cut.** NFR84 requires `setup.py --status` to report `current` online, and the check reads the records from `main` (37.6 D3). A tag ahead of `main` reports `newer-available` and fails the gate.
3. **39.9 before 39.10.** There is nothing to re-measure until the pin and the tag have both moved; 36.7's AC3 figures (manifest hashes, file counts) are all `v7.2.0` and must be re-recorded against the new bundle.
4. **39.10, then 36.7's verdict, before 39.5.** 39.5's AC1 forbids waiving any of its three preconditions, and 36.7's GO-39.5 is one of them. 39.10 produces the evidence; 36.7, still in `review`, issues the line (Q6).
5. **Inside 40.8, the pin and the number move in one commit — new, and a direct consequence of answering Q1 `7.2.1`.** The extensions CI installs the modules into a tree checked out at `BMAD_CORE`, and `setup.py` compares our declared version against that tree's `bmod-core-tools` version (§3.2). Writing `bmad = "7.2.1"` into the records while `BMAD_CORE` is still `c978bf85` makes every module report `outdated` against a `7.2.0` tree and turns the whole extensions CI red; moving `BMAD_CORE` first is harmless but leaves a window where the records understate the pin. **Both edits belong in the same commit**, and 40.8's acceptance criteria should say so rather than leave it to the implementer. The `7.0.0` option would have had no such coupling — this is the first instance of the standing cost recorded in P5-15.3.

**What 39.5 needs before it can start — stated completely, as of today:**

| Precondition (39.5 story file) | State |
|---|---|
| BMAD-METHOD reaches GA upstream | **Satisfied.** `v7.2.0` and `v7.2.1` are upstream GA tags |
| **36.7's GO-39.5** | **Open — the one thing left.** 39.10 measures; 36.7 issues the line |
| Story 39.7 `done` | **Satisfied** 2026-12-12 by 39.8's acceptance, which is what opened `scripts/release-fence.js` |
| 39.1–39.4 and 39.6 merged | **Satisfied** |
| Epics 37 and 38 released | **Satisfied** at their gates (37.6, 38.6). 37.7/37.8 are appended backlog and do not block the release (§3.4.2) |

Plus, newly: **39.9 merged**, because 39.5 gates the artifact 39.9 produces.

**Effort and risk.**

- **Effort.** 40.8 is small — the skills tree delta is 12 files and the bind table does not move (§2.2); the work is the pin constants, the four record lines and a green CI. 39.9 is mechanical but cross-repo and gated by a tag cut. **39.10 carries the real cost:** `setup.py` changed by 239 lines in the area that drives the whole installer contract, so the `--status` / `--module-answers` / `--list-config-questions` behaviours must be re-read, not assumed, and the two adopt runs must be re-run.
- **Risk.** Upstream tags `v7.2.2` mid-flight; the freeze rule of §3.1 and P5-14.5 is what stops the loop. The Windows install path changed upstream (`create_junction` removed) and our Windows smoke is the only thing that would catch it. The `4.0.0-beta.2` version line touches five files across two repositories; `test/package-version-line.test.js` is the fence.
- **Timeline.** Three stories in a strict chain ahead of 39.5. None of them can run in parallel.

### 3.6 Story 40.9 — the `SKILLS_CLI` drift (PO, Q5)

**The finding.** `ma-bmad-extensions` `.github/workflows/ci.yml:20` sets `SKILLS_CLI: 1.7.6`. `ma-agents` `package.json` `bmadRef.skillsCli` is `1.10.1`, re-picked by 36.7 AC3 as the latest `skills` on npm. `tools/pack-skills-cli.mjs` packs exactly that version, and `install_test.py`, `offline_activation.py` and `test_epic_38_gate.py` all run against it. **So the per-module NFR84 gate — "the module installs alone from a local folder and from a tag … with the Skills CLI" — has been proving the modules against a CLI two minor versions behind the one `ma-agents` actually ships.** It is **pre-existing**: it predates this proposal, 40.6 did not close it, and nothing proposed here causes or worsens it.

**Does it block the chain? No — it runs alongside.** That is decided from what the two versions differ in, not from caution:

- **What we know they differ in, from our own measurements.** 36.7 AC3: at `1.10.1` the dependency set is `tar ^7.5.22`, `yaml ^2.9.1` and `nostics ^1.4.0` (new), with 8 packages vendored; and the install lock gains a **`commit` field** beside `ref`. 37.6 D2 recorded `1.7.6`'s tag-clone behaviour (`git clone --depth 1 --branch <tag>`, `ref` and `sourceType: git` in the lock). Both deltas are **additive** — a new vendored dependency and a new lock field. Neither removes a flag, a command or a recorded key.
- **Nothing in the chain touches the CLI.** 40.8 moves a pin and four version lines; 39.9 rebuilds a bundle that already uses `1.10.1`; 39.10 re-measures `setup.py`, not the CLI.
- **The shipped path is already proven at `1.10.1`.** 36.7's AC2, AC4 and AC13 ran the **bundled** `1.10.1` CLI against the GA tree and recorded "same" for the add, the multi-module selection and the 3.18.1 collision. What is unproven is the *extensions repository's own* gate at that version, not the behaviour.
- **The bump is one env line plus a green CI.** `install_test.py` asserts update states and installed skill sets; it makes **no assertion about lock-file internals** [verified], so the new `commit` field cannot break it.

**Recommendation: 40.9 runs in parallel with 40.8, and merges before 39.10 begins.** Not because it gates the work, but because 39.10 is the record that 39.5 and 36.7 both cite, and it should cite **one** Skills CLI version across both repositories rather than explain two. If it slips, it does not stop 40.8 or 39.9.

> **40.9** Close the Skills CLI drift — `ci.yml` `SKILLS_CLI` moves from `1.7.6` to `bmadRef.skillsCli`'s `1.10.1`; the full extensions CI is green at that version, the tag-install and offline-activation jobs included; and a check fails if the two repositories' values diverge again, so the drift cannot silently return (the same shape as `tools/test_pin.py`'s fence on `BMAD_CORE`). **Pre-existing finding, not caused by the re-pin.** Blocked on nothing.

---

## 4. Detailed change proposals

Nothing in §4 has been applied. Each is written as the edit to make on approval.

### 4.1 PRD: `prd/capabilities/ma-agents-v7-line.md`

**(a) FR302 (`:469`) and the package-map line (`:58`) — the `required_skills` version.** The number is `7.2.1` (P5-15.1); the wording below also removes the ambiguity that made the question necessary, so the next re-pin does not re-derive it.

**FR302** carries both the literal and the gloss, and takes the full replacement.

OLD (FR302, the relevant clause):
```
Every module declares `required_skills = [{ skill = "bmad", version = "6.13.0", source = <core source> }, …]`,
the version `bmod-method` declares at `bmadRef.core`
```
NEW:
```
Every module declares `required_skills = [{ skill = "bmad", version = "7.2.1", source = <core source> }, …]`:
the version of the CORE MODULE in the tree at `bmadRef.core` — `bmod-core-tools`' own `[bmod] version`, which
is the field `setup.py` compares our minimum against. This is NOT upstream's own convention: upstream's
`bmod-method` declares a FLOOR for `bmad` (`7.0.0` at both v7.2.0 and v7.2.1). Decision P5-15 records the
departure, its two consequences, and the option set. A move of `bmadRef.core` moves this number too.
```

The **package-map line (`:58`)** carries the literal alone — `version = "6.13.0"` becomes `version = "7.2.1"`, with no gloss to replace.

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
- **P5-14.5 — The pin freezes at the tag Story 39.10 measures.** Any upstream tag published after 39.10 begins its measurement is post-GA work: it does not re-open the pin, does not block 39.5, and is handled by a correct-course after `4.0.0` ships. The cost of a re-pin is not the pin (twelve files) but the re-measurement — the installer contract and two real `adopt` runs on two platforms — and chasing each tag makes the GA date a function of upstream's release cadence rather than of our readiness. A `newer-available` message shortly after GA is the ordinary steady state of a pinned bundle, which the README and CHANGELOG advice already covers; what P5-14.1 fixes is shipping GA while that message was *already* true and known.
- **Rejected alternatives (continued).** Re-pinning again on each upstream tag before 39.5 (rejected by P5-14.5).
- **Risks.** `setup.py`'s install staging changed on the path our Windows smoke exercises; mitigation is that 39.10 re-runs it rather than reasoning about it. A tag published between 39.10 and the `4.0.0` publish leaves GA shipping on a knowingly superseded pin; accepted under P5-14.5, and visible to users through `--status`.
- **Affects:** `ma-bmad-extensions` — `.github/workflows/ci.yml` (`BMAD_CORE`), `tools/test_pin.py`, `README.md`, the four `bmod.toml` records; `ma-agents` — `package.json` (`bmadRef.core`, `bmadRef.extensions`, `version`), the rebuilt bundle and its manifest, `CHANGELOG.md`, `DEVELOPMENT.md`, `docs/on-prem-runtime.md`.

---

**Decision P5-15: The `required_skills` version our records carry (FR302, NFR84) (2026-12-13)**

*Revises the `6.13.0` literal and the gloss "the version `bmod-method` declares at `bmadRef.core`" in P5-11.2, and the identical clause in FR302. P5-11.2 stays in force as written in every other respect and gains a one-line pointer.*

- **P5-15.1 — The number is `7.2.1`: the version of the core module in the pinned tree.** All four records declare `{ skill = "bmad", version = "7.2.1", source = "github:bmad-code-org/BMAD-METHOD/skills/core-tools" }`. The PO took this on 2026-12-13 and **reaffirmed it the same day after being shown P5-15.2**, deliberately, as the tightest of the available options, so that a module of ours is never installed beside a core older than the one it was built against.
- **P5-15.2 — This is a knowing departure from upstream's convention, not an application of P5-11.2.** Upstream states its dependency as a **floor**: `bmod-method` requires `bmad` at `version = "7.0.0"`, the same at `v7.2.0` and at `v7.2.1`. P5-11.2's sentence ("the version `bmod-method` declares at `bmadRef.core`") bears both readings and could not distinguish them at `e734d3a`, where `bmod-method`'s floor was `6.13.0` and `bmod-core-tools`' own version was `6.13.0-next` — which upstream's `requirement_state` treats as satisfying a minimum of `6.13.0`. The readings diverge for the first time at `v7.2.x`. We take the module-version reading; upstream's own convention is the floor. Recorded as a departure so that no later reader reconstructs it as a rule and re-derives the wrong number.
- **P5-15.3 — The two consequences, in concrete terms.**
  - **(a) Our constraint is strictly tighter than upstream's own.** `setup.py`'s `unmet_entries` records our number as the `"minimum"` and `requirement_check` compares it against `bmod-core-tools`' `[bmod] version` (`skill_module_version`), with minimum semantics. So a project whose `core-tools` sits anywhere in `7.0.x` – `7.2.0` satisfies upstream's `bmod-method` and is **refused** by all four of our modules — reported `outdated`, with an update command, not installed. Upstream would accept that project; we would not.
  - **(b) Every future re-pin must move all four records.** The number tracks the pinned core module's version, so a pin that moves without the records moving leaves them contradicting the pin. The floor form had no such coupling: `7.0.0` survives `v7.2.0`, `v7.2.1` and every tag until upstream raises its own floor. This belongs in the re-pin checklist, not in anyone's memory; its first instance is the single-commit rule of P5-15.5.
  - Both are written here so the choice can be revisited **on evidence** — a user turned away at a core upstream accepts — rather than rediscovered by that user.
- **P5-15.4 — The full option set, with what each costs, for the revisit.**

  | Option | What it is | Consequence |
  |---|---|---|
  | **`7.2.1`** | the pinned core module's version — **chosen** | tightest; refuses `7.0.x` – `7.2.0`; every re-pin moves the records |
  | `7.0.0` | upstream's own floor, and P5-11.2's other reading | matches upstream exactly; unchanged by this or any near-term re-pin; accepts a core older than the one we built against |
  | `>= 7.0.2` | a range — the form `tea` `v4.10.3` uses | a floor with a different number; same class as `7.0.0` |
  | *(no version)* | the bare `required_skills = ["bmad"]` — **upstream's own `bmod-core-tools` uses this form** at `e734d3a`, `v7.2.0` and `v7.2.1` alike | **rejected.** The dependency is asserted and never version-checked: any installed `bmad` satisfies it, a re-pin never touches the records, and a module of ours installs silently beside a core years older than the one it was built against — precisely the failure (a) is bought to prevent |

  The fourth was not in Story 36.7's list of three; it is recorded so a later reader sees four options rather than two.
- **P5-15.5 — One number, four records, one commit.** All four records carry the number identically, and `tools/` gains a check that they cannot drift apart. Because the extensions CI installs into a tree checked out at `BMAD_CORE` and `setup.py` compares our number against **that tree's** `bmod-core-tools` version, the record edit and the `BMAD_CORE` move must land in the **same commit**: records ahead of the pin turn the whole CI red, records behind it understate the pin.
- **Affects:** `ma-bmad-extensions` — the four `skills/bmod-*/bmod.toml` records; `ma-agents` — PRD FR302 and the F29 package map.

---

**Register (`architecture.md`).** P5-14 and P5-15 each get a row. Totals go from *"27 numbered decisions (P2-1 … P5-13)"* to **29 (P2-1 … P5-15)**; **next free decision ID becomes P5-16**. P5-11 and P5-13 gain revision notes in their register rows, and P5-11.2 and P5-13.1 gain one-line pointers in the shard. `architecture/decisions/bmad-integration-and-bundling.md` gains both decision bodies; the changelog gets a 2026-12-13 entry.

### 4.3 Epics: `epics.md`

**Epic 40 — new Stories 40.8 and 40.9 (appended, PO-confirmed; §3.4.1).**

> **40.8** Re-pin `ma-bmad-extensions` to BMAD v7.2.1 and write the L3 `required_skills` version — `BMAD_CORE` and `tools/test_pin.py`'s `PIN` move from `c978bf85` to `5b9138e6` (v7.2.1, P5-14.1), with the old-pin fence re-aimed; the four `bmod.toml` records' `required_skills` `bmad` version moves from `6.13.0` to **`7.2.1`** (P5-15.1), identically in all four, **in the same commit as `BMAD_CORE`** (P5-15.5), with a check that the four cannot drift apart; the grouped-layout assertions of `tools/bmad_tree.py` are re-read against `v7.2.1` rather than assumed; the whole extensions CI is green on `v7.2.1` and no `c978bf85` remains in it. **The record `version` line is NOT touched here** — the shared bump belongs to the tag cut (39.9, NFR86). Blocked on nothing.
>
> **40.9** Close the Skills CLI drift — `ci.yml` `SKILLS_CLI` moves from `1.7.6` to `1.10.1`, matching `bmadRef.skillsCli`; the full extensions CI is green at that version, tag-install and offline-activation included; a check fails if the two repositories' values diverge again. **Pre-existing finding, not caused by the re-pin** (§3.6). Blocked on nothing; parallel with 40.8; merges before 39.10 begins.

Epic 40's waves gain **Wave 5: 40.8 ∥ 40.9**. The epic's "Gates and dependencies" gains a line recording that two stories were appended after the 40.5 gate, and that the gate's PASS describes the epic as it stood at `v7.2.0`.

**Epic 39 — new Stories 39.9 and 39.10.**

> **39.9** Move the target and cut the extensions tag — the four records' `version` and `ma-agents` `package.json` `version` move to `4.0.0-beta.2` and reach extensions `main` first (NFR84, 37.6 D3); the tag `v4.0.0-beta.2` is cut on that commit; `bmadRef.core` moves to `5b9138e6` and `bmadRef.extensions` to `v4.0.0-beta.2`; the bundle is rebuilt on both platforms and its manifest hashes and file counts re-recorded (36.7 AC3's figures are all `v7.2.0`); `skillsCli`, `tea` and `cis` are re-picked at the new pin as 36.7 AC3 did; `test/package-version-line.test.js` and the `files` allowlist test stay green; `CHANGELOG.md` records that the extension tree moves from the 37.6 tag to one carrying Epics 38–40, and `docs/on-prem-runtime.md`'s wheelhouse-rebuild note is re-dated. **Blocked on 40.8.**
>
> **39.10** Re-measure at `v7.2.1` for 36.7's verdict — re-runs only what the re-pin and the tag move touch, each named in advance: `test/customize-contract-v7.test.js` (the 36.4 contract test, expected green unchanged — the bind table does not move at `v7.2.1`, P5-14.2), `test/instruction-file-coexistence.test.js`, the **two real `adopt` runs** of 36.5 AC9 at the new pin with 39.7's mitigation in place, and the `setup.py` contract that changed by 239 lines (`--status` states and timing, `--list-config-questions`, `--module-answers`) on **both** platforms, Windows included, because upstream removed `create_junction` from the install path. It records a dated measurement record in the 37.6 form and **hands that evidence to Story 36.7, which is in `review` and issues the GO-39.5 or STOP on its own AC7** (Q6). 39.10 therefore states a recommendation, not a verdict, and does not duplicate the line. It edits no `done` story and no closed epic. **Blocked on 39.9**; 40.9 should be merged before it begins (§3.6).

Epic 39's waves gain **Wave 5: 39.9 → Wave 6: 39.10**, with 39.5 moving to **Wave 7**. The epic's "Gates and dependencies" line gains: *"39.5 needs 39.9 merged, 39.10 measured, and 36.7's GO-39.5 issued on that measurement."*

**Epic 37 — one line on 37.7 (a `backlog` story).** Its pinned source tree becomes `v7.2.1` (P5-14.4), and its "blocked on" gains 40.8.

**Changelog:** an entry in the frontmatter `changes` list.

### 4.4 Story files

| File | Change |
|---|---|
| **new** `40-8-repin-extensions-v7-2-1.md` | the story file |
| **new** `40-9-skills-cli-drift.md` | the story file |
| **new** `39-9-move-target-and-cut-extensions-tag.md` | the story file |
| **new** `39-10-remeasure-at-v7-2-1.md` | the story file |
| `37-7-atlas-program-containers.md` | the pinned tree becomes `5b9138e6` (v7.2.1); `tickets.py` now exposes `top_level_containers()` returning `program-*` / `initiative-*` / `epic-*`, which is the set the story reads; "blocked on" gains 40.8 |
| `39-5-release-gate-ga.md` | "Blocked on" gains 39.9 and 39.10; a note that the *"10 s per module, checks run in sequence"* budget must be re-read at `v7.2.1` (`v7.2.0` made it parallel with a 3.0 s per-source timeout, 36.7 AC7) |

**One append, not an edit:** `epic-runs/epic-40/40-5-release-gate.md` gains a dated pointer at the end — *later stories followed this gate (40.8, 40.9); its PASS describes Epic 40 as it stood at `v7.2.0`*. No finding, no verdict and no part of the 2026-12-12 AC1 waiver is touched (§3.4.1).

**No edit to** `36-7-ga-regate.md` by this proposal or by 39.10 — 36.7 updates its **own** AC7 verdict, which is what `review` is for. **No edit to** any `done` story file or to a delivered story of Epics 37, 38 or 40.

### 4.5 Tracker: `sprint-status.yaml`

- Add `40-8-repin-extensions-v7-2-1: backlog`, `40-9-skills-cli-drift: backlog`, `39-9-move-target-and-cut-extensions-tag: backlog`, `39-10-remeasure-at-v7-2-1: backlog`.
- Update the notes on `epic-39`, `epic-40`, `36-7-ga-re-gate`, `37-7-atlas-program-containers` and `39-5-release-gate-ga` with the new chain.
- `epic-40`'s note records that it is `done` **with two stories appended after its gate**, as Epic 37 is.
- `36-7-ga-re-gate` **stays `review`** — deliberately, because it is the story that will issue GO-39.5 on 39.10's evidence. Its note gains that fact, so the open row reads as waiting on 39.10 rather than as drift.

---

## 5. The six questions, and the PO's answers (2026-12-13)

These were raised by the draft of this proposal and answered the same day. Each answer is worked into the body at the section named.

| # | Question | Answer | Where it lands |
|---|---|---|---|
| **Q1** | The L3 number, after the provenance correction showed the stated rationale yields `7.0.0` | **`7.2.1`**, reaffirmed with the correction in front of the PO. Recorded as a **knowing departure from upstream's convention**, with both consequences stated concretely and the bare `required_skills = ["bmad"]` form recorded as considered-and-rejected with its own consequence | §3.2, **P5-15**, Story 40.8 |
| **Q2** | 40.8 into the closed Epic 40, or a new Epic 41 | **Append to Epic 40**, on the Epic 37 precedent. **Condition:** the 40.5 gate record gains a pointer that later stories followed it and that its PASS describes the epic as it stood at `v7.2.0` — an append, not an edit to its findings or verdict, and not a reopening of the waiver | §3.4.1, §4.3, §4.4 |
| **Q3** | Must the new extensions tag wait for 37.7 / 37.8 | **No.** Backlog Atlas work does not gate GA. Both re-base onto `v7.2.1` after 40.8 — which the `tickets.py` change makes necessary anyway — and get a later `bmadRef.extensions` move, post-`4.0.0` | §3.4.2, §4.3 |
| **Q4** | A `v7.2.2` policy, or leave it open | **Proposed as a rule, not left open: the pin freezes at the tag 39.10 measures**; any later upstream tag is post-GA work | §3.1, **P5-14.5** |
| **Q5** | The `SKILLS_CLI` drift — fold into 40.8, or its own story | **Its own story, 40.9.** Pre-existing and not caused by anything here. **It does not block the chain** — the known deltas are additive (a vendored dependency, a lock field), nothing in the chain touches the CLI, and the shipped path is already proven at `1.10.1` by 36.7 — but it should merge **before 39.10 begins**, so the record 39.5 and 36.7 both cite names one CLI version | §3.6, §4.3 |
| **Q6** | Who issues GO-39.5, given 36.7 is `review` | **36.7 issues it**, on evidence 39.10 produces. A story in `review` updating its AC7 on new evidence is what `review` is for, not a retroactive edit, and it keeps one GO-39.5 in one place | §3.3, §3.5, §4.3, §4.5 |

### 5.1 What these answers changed, and the one thing they break

- **Nothing in the chain breaks.** The ordering, the three preconditions of 39.5 and the dependency arrows read the same with `7.2.1` in the records as they did with the number unsettled; `tea` `v4.10.3`'s own `bmad >= 7.0.2` is satisfied by a `7.2.1` core, and NFR84's `current` rule is untouched because it reads the record **version** line, which 40.8 does not move.
- **One new hard constraint falls out of answering Q1 `7.2.1`,** recorded as §3.5 constraint 5 and P5-15.5: because `setup.py` compares our number against the **pinned tree's** `bmod-core-tools` version, the record edit and the `BMAD_CORE` move must land in the **same commit**, or the extensions CI goes red against a `7.2.0` tree. The `7.0.0` option had no such coupling. This is the first instance of the standing cost in P5-15.3(b), and it is why 40.8's acceptance criteria name it rather than leaving it to the implementer.
- **One scope item moved out** of this proposal into Story 40.9 (Q5), and **one story was added** that the draft did not have.
- **Still open, deliberately:** nothing. Every question the draft raised is answered. What remains is the PO's approval to apply §4.

---

## 6. Implementation handoff

- **Scope: Moderate.** PO and Dev. The architect writes P5-14 and P5-15; both bodies are fixed above, the number included.
- **Who does what:**
  1. The PO approves this proposal.
  2. The developer agent applies §4.1–§4.5 in one docs PR in `AI_Agents`.
  3. **40.8** and **40.9** are implemented in `ma-bmad-extensions`, in parallel.
  4. **39.9**, cross-repo, cuts `v4.0.0-beta.2` and moves `bmadRef`.
  5. **39.10** re-measures at `v7.2.1` and hands its evidence to 36.7.
  6. **36.7** issues GO-39.5 on its own AC7.
  7. **39.5** runs.
- **Success criteria:**
  - No document still names `c978bf85` as the pin, and no record still declares `bmad` `6.13.0`; all four declare `7.2.1`.
  - `bmadRef.extensions` names a tag whose tree contains Epic 40, and `package.json` `version` equals it.
  - 36.7's STOP is resolved by a dated record that edits nothing `done`.
  - The tightness consequence of P5-15.3 is readable in the architecture, not only here.
