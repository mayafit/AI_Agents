# Story 39.17 — the wizard actually asks for the scope and the modules

**Status:** draft
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-19
**Raised by:** Alon Mayaffit (PO), 2026-12-19, asking why the installer
configures `ma-atlassian` when it is not installed
**Blocks:** Story 39.5 AC7 (publishing `4.0.0` to dist-tag `latest`)

## The defect

`runWizard()` declares six questions. **An interactive install can only ever
reach four.** Question 1 (install scope) and question 3 (modules) are
unreachable, and have been since Story 39.2.

Both are skipped when the preset already holds a value:

```js
// wizard.js:82
const scope = preset.scope || await ask({ ... });

// wizard.js:98
const selected = preset.modules && preset.modules.length
  ? preset.modules : await ask({ ... });
```

And the preset *always* holds both. `parseInstallFlags()` runs its result
through `normalizeAnswers()` whether or not any flag was given
(`lib/v7-install/flags.js:87`), and that function supplies defaults
(`lib/v7-install/answers.js:153`):

```js
scope = 'project', tools = [], modules = DEFAULT_MODULES,
```

So `preset.scope` is always `'project'` — truthy — and `preset.modules` is
always the five default modules — non-empty. Neither question can fire.
`tools` is the only one of the three that still works, and only by accident:
its default is `[]`, whose `.length` is falsy.

`flags.js:85-87` names this hazard exactly and then does not prevent it:

> `--modules` given means exactly that set (plus the always-installed two);
> absent means the default selection. **The distinction has to survive here**,
> because `normalizeAnswers` cannot tell "none given" from "none wanted".

It does not survive. By the time the wizard sees the preset, "the user said
nothing" and "the user asked for exactly the default five" are the same
object.

### How it was found, and the evidence in the transcript

The PO asked why the installer asks about `ma-atlassian` when that module is
not installed. It does not — `ma-atlassian` is `SELECTABLE` but not in
`DEFAULT_MODULES`, and its questions are correctly never asked. The question
in the transcript belongs to `ma-knowledge`, which **is** a default.

Which raised the real question: the user was never offered the modules list.
The `4.0.0-beta.4` transcript shows four `✓` prompts, not six — no scope, no
modules — and yet it contains this line:

```
cis is not in this bundle: bmadRef.cis is empty: no cis tag carries a bmod record
```

That note is printed inside question 3, by the `moduleChoices()` loop at
`wizard.js:96-97`, immediately *before* the prompt. So the wizard entered
question 3, printed its note, and skipped the question. The transcript proves
the control flow on its own.

## Consequences

- **Every interactive install is `--scope project`.** `global` is reachable
  only by a user who already knows the flag exists. The wizard advertises the
  choice in its code and never offers it.
- **Every interactive install takes exactly the five default modules.** A user
  cannot add `ma-atlassian`, `toolsmith` or `founder`, and cannot remove
  anything — including a module whose configuration they are then asked for,
  which is the behaviour that started this.
- **Story 39.2 AC1's parity test is weaker than it reads.** It compares a
  wizard run against a `--yes` run and finds them equal. Two of the three
  selection questions are not being exercised at all, so that agreement is
  partly tautological: the wizard is returning the preset it was handed.

## PO decision (2026-12-19)

Fix the wizard, **and remove `ma-knowledge` from `DEFAULT_MODULES`.**

### Ordering constraint — the two must ship together

Removing `ma-knowledge` from the defaults while the modules question is still
unreachable would make it **impossible to install interactively**: not
selected by default, and never offered. That is strictly worse than today.
The defaults change must land in the same commit as the wizard fix, or after
it. Neither may ship alone.

## Acceptance criteria

**AC1** An interactive install with no flags asks all six questions. Proven
against the recorded `ask()` calls, not by reading the source.

**AC2** The "not given" / "given" distinction survives from the flag parser to
the wizard. A flag the user actually passed is still honoured and not asked
again — `install --scope global` followed by the wizard must not ask for the
scope a second time and get a different answer (`wizard.js` module note). The
fix is to carry what was *supplied* separately from what was *defaulted*, not
to delete the defaults.

**AC3** `normalizeAnswers()` keeps its defaults. They are correct for the
`--yes` path and for `runInstall`, which reads nothing else. The bug is that
the wizard is handed a normalized object; it is not that the object has
defaults.

**AC4** `ma-knowledge` is removed from `DEFAULT_MODULES`. It remains in
`SELECTABLE`, and a user who picks it gets it with its question. Landing in
the same change as AC1 — see the ordering constraint.

**AC5** `--yes` with no `--modules` still installs a sensible set, and this
story records what that set now is. Dropping `ma-knowledge` changes the
headless default too, and a CI job or an air-gapped script that relied on the
Atlas being present will stop getting it. Decide whether that is intended and
say so here rather than discovering it downstream.

**AC6** The Story 39.2 AC1 parity test is strengthened so it would fail
against today's code. Drive the wizard with scripted answers that **differ**
from the defaults — a non-default scope and a non-default module set — and
compare against a `--yes` run given the same values. The present test passes
while two questions are dead; the replacement must not.

**AC7** A mutant check per question: restore the `preset.scope ||` short
circuit and confirm AC1's test fails. Repeat for modules. A test that cannot
detect the bug it was written for is the thing to avoid here.

**AC8** The scope question states what it means. `project` and `global` are
not self-explanatory to a first-time user, and the scope decides which tree
is injected (`lib/v7-install/scope.js:44`). One line of help per choice.

## Out of scope

- **Question wording and prompt length** — Story 39.15. This story is about
  questions that are not asked; that one is about questions asked badly. They
  touch the same file and should be sequenced, not merged.
- **Changing `ALWAYS`.** `core-tools` and `method` stay non-selectable.
- **Whether `ma-ops` and `ma-standards` should remain defaults.** Only
  `ma-knowledge` was decided. If implementation suggests the others deserve
  the same question, raise it rather than deciding it here.

## Notes for whoever picks this up

Do AC6 before AC1. Write the strengthened parity test first and watch it fail
against `main` — that is the cheapest possible proof that the defect is real
and that the test can see it. Fixing the wizard first makes the test pass
immediately and tells you nothing.

The cleanest shape is probably for `parseInstallFlags` to return the raw
supplied answers alongside the normalized ones, so the wizard reads "what did
the user actually give me" and the install sequence keeps reading the single
canonical object it reads today. That preserves FR298's one-input-type
property, which is the thing not to break.
