# Story 39.18 — the installer offers only what it can install

**Status:** done
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-26
**Raised by:** Alon Mayaffit (PO), 2026-12-26, from a failed
`npx ma-agents@beta` run: selecting `founder` in the wizard ended the install
with `the bundle carries no module founder; nothing was written`
**Blocks:** Story 39.5 AC7 (publishing `4.0.0` to dist-tag `latest`)

## The defect

The wizard offers `founder`. Choosing it kills the install.

```
√ Modules (core-tools and method are always installed) » toolsmith, founder, ma-ops, ma-standards
  bundle verified: 2033 files
  python 3.11, 3.12 or 3.13: uv selected ...\Python312\python.exe
  the bundle carries no module founder; nothing was written
```

Nothing is written, so the project is left clean — but the install cannot be
completed with the options the installer itself presented.

### Two causes, either sufficient on its own

A BMAD module is normally a folder `bmod-<code>/` holding a `bmod.toml` that
lists its member skills. All eight modules ma-agents installs today look like
that, which is why nothing caught this. Upstream **also** ships *single-skill*
modules: one skill, so no separate record folder and no member list. The
record lives in the skill's own folder and declares no `skills` key.

`lib/v7-install/modules.js` rejects that shape twice:

| line | rule | effect on a single-skill module |
|---|---|---|
| 119 | a record is a folder matching `/^bmod-/` | `skills/founder/bmad-founder-agent-advisor/` is never looked at |
| 97 | `[bmod]` with no `skills` list is an error | even if found, reading it throws |

### The deeper fault: two hardcoded facts nothing forces to agree

`lib/v7-install/wizard.js:58` builds the menu from `[...SELECTABLE]`, a
hardcoded array in `lib/v7-install/answers.js:27` whose comment claims these
are *"always present in the bundle"*. For `founder` that is simply false.
Only `CONDITIONAL` (`tea`, `cis`) is checked against the bundle — which is why
`cis` produces a courteous `cis is not in this bundle` note while `founder`
produces a dead install.

The menu and the installer's actual capability are two separate lists. Nothing
makes them match. That, not the missing entry, is what this story removes.

Evidence it was never exercised: `founder` entered `SELECTABLE` on 2026-12-03
in Story 39.2 part 1 (#189); the `^bmod-` rule landed in part 2 (#190), the
next PR. **No test in the repository mentions `founder`.** It has been offered
and broken for the whole life of the picker, and the PO is the first to pick it.

### Scope of the miss, measured

118 `bmod.toml` files in the bundle. 108 declare no `code` — they are skill
manifests and are correctly ignored. Exactly two declare a module code and are
invisible:

| module | record | offered today | installable today |
|---|---|---|---|
| `founder` | `skills/founder/bmad-founder-agent-advisor/` | yes | **no — kills the run** |
| `creative` | `skills/creative/bmad-creative-agent-director/` | no | no |

These are not two of many. Upstream v7.2.1 ships five modules in total
(`core-tools`, `method`, `toolsmith`, `founder`, `creative`); two are always
installed and `toolsmith` works. `founder` and `creative` are the entire
remainder, and they are exactly the two using the single-skill shape.

Checked against **v7.3.0** (released 2026-12-23): the module set and both
single-skill shapes are unchanged. This is the shape upstream maintains, not a
7.2.1 accident.

## PO decisions, 2026-12-26

1. **Offer `creative` and `founder`**, matching BMAD's own installer menu.
2. **Do not offer `loop`.** Nothing to do: `bmad-loop` is a separate upstream
   repository that ma-agents does not bundle, so it cannot appear. Asserted by
   a test so a future bundling change cannot introduce it silently.
3. **Show a display name and a one-line description per module**, as BMAD's
   installer does.
4. The labels live in **a table in ma-agents**. No module record — upstream's
   or ours — carries a name or description; the text in BMAD's installer is
   held by that installer and is in nothing we bundle. So it must be authored.

## Acceptance criteria

**AC1 — a module record is identified by what it declares, not by its folder
name.** `findRecords` matches any folder holding a `bmod.toml` whose `[bmod]`
table has a `code`. The 108 skill manifests, which have no `code`, are still
ignored. The `^bmod-` prefix test is gone.

**AC2 — a record with no `skills` list is a single-skill module**, whose only
member is the record folder itself. `readModuleRecord` no longer throws on it.
A record with a malformed `skills` value is still an error: absent and broken
are different.

**AC3 — `discoverModules` finds ten modules in the bundle**, adding `founder`
and `creative` to the eight found today, with no new entries in `problems`.

**AC4 — the wizard's choices come from the discovered modules.** `moduleChoices`
takes the discovered map, not `SELECTABLE`. An offered module is installable by
construction: it is offered *because* discovery found it. `SELECTABLE` stops
being the source of the menu.

**AC5 — labels are decoration with a fallback.** A `code -> {title,
description}` table supplies display text. A module with no entry is still
offered, shown by its bare code. The table cannot add a module that discovery
did not find, and cannot remove one it did. A test asserts both directions: an
entry for a non-existent code adds nothing, and deleting an entry for a real
module hides nothing.

**AC6 — the offered set equals BMAD's menu minus Loop.** After `core-tools` and
`method` (always installed): `toolsmith`, `tea`, `creative`, `founder` from
upstream, plus `ma-ops`, `ma-standards`, `ma-knowledge`, `ma-atlassian`.
`loop` is absent and a test says so.

**AC7 — `--modules founder` installs headlessly**, end to end, writing the
module's skill. The failure the PO hit is driven as a regression test.

**AC8 — defaults are unchanged.** `DEFAULT_MODULES` stays `core-tools`,
`method`, `ma-ops`, `ma-standards`. Neither new module is ticked by default:
the picker gains two options, `--yes` gains nothing.

**AC9 — mutation evidence.** Restoring the `^bmod-` rule, restoring the
`skills`-required throw, or feeding the wizard a hardcoded list each turn at
least one new test red.

**AC10 — docs.** `README.md`, `docs/INSTALL.md` and the CHANGELOG state the
offered set and that the menu is derived from the bundle.

## Out of scope

- **Re-pinning to BMAD v7.3.0.** PO decision 2026-12-26: hold at `v7.2.1` under
  Decision P5-14.5; 7.3.0 is post-GA work, recorded in its own story. 7.3.0
  breaks nothing today — no `quick_lenses`/`thorough_lenses`, every
  `required_skills` entry still resolves — but it deprecates `bmad-build`,
  which `bmod-ma-ops` and `bmod-ma-atlassian` require.
- **The `founder`/`creative` module content.** Upstream's, shipped as-is.
- **`lib/bmad-extension/`'s reference to the retired
  `bmad-qa-generate-e2e-tests`.** That is the 3.x surface, not in the 4.x
  bundle, and `maint/3.x` is frozen.

## Verification

Run 2026-12-26 in worktree `D:\Code\AI_Agents-39-18`, branch
`feat/39-18-module-discovery`, base `3e50455`.

**Discovery against the real built bundle.** `discoverModules` returns ten
modules — `core-tools, creative, founder, ma-atlassian, ma-knowledge, ma-ops,
ma-standards, method, tea, toolsmith` — with `problems: []`. It found eight
before. `skillsFor(ma-ops)` is still 41 skills, so the `bmod-` shape is
unchanged; `skillsFor(founder)` is `[bmad-founder-agent-advisor]`, the one
skill.

**The PO’s failure, re-run for real** (AC7). A headless install from the built
bundle: `v7 install --yes --scope project --tools claude-code --modules
core-tools,method,founder` exits 0, prints `add bmad-method -> claude-code:
core-tools, founder, method (27 skills)`, and leaves
`.claude/skills/bmad-founder-agent-advisor/` on disk with the skill recorded in
`install.json`. The same run with `creative` also exits 0. Both ended in `the
bundle carries no module <code>; nothing was written` before this change.

**The menu, rendered from the real bundle** (AC6): Toolsmith, Test Architect,
Creative, Founder, MA Ops, MA Standards, MA Knowledge, MA Atlassian — BMAD’s
own list minus Loop, with `cis is not in this bundle` still explained from the
manifest’s recorded reason. `loop` is absent and asserted absent.

**Tests.** `test/module-discovery.test.js`, 20 cases, added to the chain after
`install-answers` (141 entries). `test/install-add-sequence.test.js` had one
case asserting the OLD rule (“a record with no skills list is an error”); it is
split into the new contract plus the malformed-list case that still protects,
and now runs 24 cases. All directly related suites pass: `install-answers` 23,
`install-question-presentation` 23, `install-flow-parity` 20, `retired-tools`
20, the four `project-layout-*` suites 38/31/41/18.

**Mutants, all killed** (AC9):

| mutant | result |
|---|---|
| restore the `^bmod-` folder-name rule | 16 passed, 4 failed |
| restore the “skills list is required” throw | 16 passed, 4 failed |
| wizard goes back to a hardcoded menu | 13 passed, 7 failed |

**Full chain.** Eleven suites fail in this worktree; each was re-run with the
change stashed and **fails identically at the base commit** — they are
pre-existing and local (the shared `node_modules` junction carries bmad-method
6.9.0 against a 6.10.0 expectation, plus the known Windows `tar` failure in
`bundle-survives-npm`). No new failure is attributable to this story. Linux CI
is the gate.

## Adversarial self-review, 2026-12-26

Six defects found and fixed before the PR. Two were real behaviour bugs; four
were tests that did not constrain what the story advertised.

**1. The dead end was moved, not removed.** The menu became discovery-driven
while `validateAnswers` still refused anything outside the hardcoded
`KNOWN_MODULES`, and it ran BEFORE discovery. A bundle gaining any module not
in that constant would be offered by the wizard and then refused — the
`founder` failure one layer down, with a message claiming the bundle could not
install something it carries. Fixed: `discoverModules` now runs before
validation and the discovered set is the authority; `KNOWN_MODULES` is only
the typo check for a caller with no bundle in hand. An unknown code is now
refused by name AND told what the bundle does have.

**2. A broken record silently shrank the menu.** `bin/cli.js` discarded
`discoverModules`' `problems`. An unreadable `bmod-ma-ops` record — a DEFAULT
module — would vanish from the question, never be pre-ticked, and the
interactive install would report success having installed less than it was
asked for, while `--yes` on the same bundle failed loudly. That is exactly the
interactive/headless divergence FR298 exists to prevent. The problems are now
printed on both paths.

**3. A broken conditional module was reported as missing.** A present but
unreadable `tea` was described as "not carried by this bundle", sending the
user after a packaging problem that is really a broken record. The discovery
problem now wins over the manifest's reason.

**4. `moduleChoices` failed open.** Its `modules` argument defaulted to an
empty Map, so a caller that forgot it got an empty menu rather than an error —
this story's own failure mode, inverted. Proven by the reviewer: the entire
suite stayed green with the menu permanently empty, because every case called
`moduleChoices` directly and `install-flow-parity` presets `modules`, skipping
question 3 altogether. The default is gone (it throws), and a case now drives
the real menu through `runWizard`.

**5. The labels were never asserted at the prompt.** `labelFor` was tested in
isolation; its only consumer was not. Stripping the labels out of the question
left every suite green. Now asserted on the captured prompt payload.

**6. No test read the real bundle.** Every case built a synthetic tree, so
nothing guarded the claim this story rests on — that upstream ships `founder`
and `creative` in the single-skill shape. That is precisely how the bug
survived three weeks. A case now asserts against the shipped `bundle/`
(skipped when it is not built) and will fail when Epic 41 re-pins to an
upstream whose layout has moved.

Also corrected: a case named "ours cover the bundle set" asserted no such
thing and passed vacuously against an empty table.

**Mutants after the fixes, all killed:** restore the `^bmod-` rule (4 cases
red); restore the skills-required throw (4); hardcoded menu (7); `runWizard`
stops passing `modules` (2); labels never reach the prompt (1); validation
back to `KNOWN_MODULES` (2). `test/module-discovery.test.js` is now 29 cases.

**Re-verified after the fixes.** The real `--modules core-tools,method,founder`
install still exits 0 and writes the skill. `--modules banana` now fails with
`banana is not a module this bundle carries; it has core-tools, creative,
founder, ma-atlassian, ma-knowledge, ma-ops, ma-standards, method, tea,
toolsmith`. Thirteen affected suites all pass. The full chain shows the same
pre-existing failures as the base commit, plus
`project-layout-artifact-routing`, which fails only because `build-plugin`
earlier in the chain leaves `lib/.bmad-extension-plugin.build-*` directories
behind; it is 59/59 once they are removed.
