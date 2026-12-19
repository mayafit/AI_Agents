# Story 39.15 — the installer asks questions a person at a terminal can answer

**Status:** draft
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-19
**Raised by:** Alon Mayaffit (PO), running `npx ma-agents@4.0.0-beta.4`
**Blocks:** Story 39.5 AC7 (publishing `4.0.0` to dist-tag `latest`)

## What happened

The interactive install asked this, as a single-line free-text prompt:

> Is this workspace a single repo (`monorepo`: everything in this one
> repository) or one repo of several (`polyrepo`: sibling repositories that
> together make up the product)? Inspect first for clues, such as other
> `.git` repositories in the parent folder, a workspace file, or a sibling
> `_bmad-output` or `_bmad-obeya` folder, and propose what you find for the
> user to confirm. [monorepo]

377 characters, wrapped across four terminal lines, with a trailing
instruction the person being asked cannot act on. It also asked for a path to
a "brand or design system" — 227 characters — which has no bearing on whether
the install succeeds.

## Where these come from

**Neither is ma-agents text.** Both are declared by the pinned bmad-method
v7.2.0:

| question | source |
|---|---|
| `design_system` | `bundle/bmad-method/skills/core-tools/bmod-core-tools/bmod.toml:67` |
| `repo_topology` | `bundle/bmad-method/skills/method/bmod-method/bmod.toml:40` |

`runWizard()` (`lib/v7-install/wizard.js:109-123`) reads every selected
module's `[[bmod.config_questions]]` and renders each one as a `prompts()`
text field. When Epic 40 re-pinned to v7.2.0, these arrived automatically.
Nobody chose to ask them and nobody saw them until a real install was run.

### The root cause: these are written for an agent, not a prompt

Upstream annotates both declarations identically:

```toml
# Asked by `bmad setup`. Skills read the answer as modules.method.repo_topology.
```

`bmad setup` is the **conversational** entry point — an agent reads the
prompt, inspects the project, and proposes an answer. That is what "Inspect
first for clues… and propose what you find for the user to confirm" is
addressed to. We are piping an agent's instructions into a text field and
showing them to a human. The prompt is not too long for its intended reader;
it is in the wrong reader's hands.

The length split falls exactly along authorship:

| author | prompts | length |
|---|---|---|
| ma-agents (`ma-knowledge`, `ma-atlassian`) | 5 | 37–83 chars |
| upstream bmad-method | 6 | 103–377 chars |

Every question written for a CLI is short. Every question written for an
agent is long. The boundary is not a coincidence and it is the thing to build
on.

### A loose end worth reporting upstream

`_bmad-obeya`, named in the `repo_topology` prompt as a folder to look for,
appears **exactly once in the entire bundle** — in that prompt string.
Nothing creates such a folder and nothing reads one. It is a dangling
reference in upstream's text, and a person told to look for it will not find
it. Out of scope to fix here; in scope to raise against bmad-method.

## PO decision (2026-12-19)

Asked whether to skip these questions and take their declared defaults, or
keep asking with better presentation, the PO chose **keep asking, shorten the
prompt**. The reasoning stands on its own: `repo_topology` genuinely changes
how the method behaves, and silently defaulting it to `monorepo` for a user
who is in fact polyrepo trades a bad prompt for a wrong answer.

## Acceptance criteria

**AC1** A long prompt is shortened for display. The first sentence is shown;
the remainder is available but not in the way — printed dimmed beneath, or
behind a hint. Nothing is *lost*, because the full text is what upstream wrote
and a person may need it; it simply stops being the question.

**AC2** The truncation is a documented rule, not a character chop. Cutting at
377 characters mid-word produces a different kind of unreadable. Split on
sentence boundary; if the first sentence alone exceeds a threshold, fall back
to the full text rather than emitting a fragment that changes the meaning.
A question whose first sentence is `Leave empty for none` must not be shown
as the whole question.

**AC3** `repo_topology` is asked as a **select**, not free text. It has
exactly two valid answers and a free-text field invites a typo that
`setup.py` will accept and the method will then misread all sprint long.

**AC4** The choices for AC3 do not come from a hardcoded `repo_topology`
special case in the installer. The upstream schema has no `choices` key, so
either (a) our reader gains an optional `choices` key and we carry a small,
*named and commented* override table for upstream questions that have
enumerable answers, or (b) choices are derived from the prompt's backtick
literals. Pick one and say in the code why. A bare `if (key === 'repo_topology')`
is the version of this that rots at the next re-pin — and Epic 40 has already
shown that re-pins change these declarations without warning.

**AC5** A question's `default` is visible and accepting it is one keystroke.
The current `[monorepo]` suffix is doing this job by hand inside the message
string (`wizard.js:116`); with a select it becomes the preselected choice.

**AC6** Question 5, `Additional module source`
(`wizard.js:127-136`), stops being asked unconditionally. It loops until the
user enters a blank line, which is a strange thing to put in front of someone
doing their first install and answers "no" for almost everyone. Either move it
behind a flag or ask once with a clear "none" default. The `--source` flag
already covers the scripted case.

**AC7** `--yes` parity is preserved. The wizard and the flag path must still
end at the same `normalizeAnswers()` object, and the AC1 tree-comparison test
must still pass — that equivalence is what makes the parity test meaningful
(`wizard.js` module note) and no presentation change may break it.

**AC8** A test asserts the *rendered* question text, not the declaration. The
defect is in presentation, so the evidence must be presentation: given a
377-character declared prompt, the message passed to `ask()` is short, and
the full text is still reachable.

**AC9** A real interactive install is walked end to end and the transcript
recorded in this story. The defect was invisible to every test and visible
in the first real run; the fix is accepted the same way.

## Out of scope

- **Changing upstream's prompt text.** We pin bmad-method; we do not patch it.
  The `_bmad-obeya` reference and the agent-directed phrasing are upstream
  issues to raise, not ours to edit in the bundle.
- **Removing the questions.** Considered and rejected by the PO; see above.
- **The Python 3.11 failure** in the same run — Story 39.14.
- **The `glob@11.1.0` deprecation warning** — upstream, unrelated.

## Notes for whoever picks this up

Check the other four upstream prompts before deciding the threshold:
`record_folder` appears twice at 103 and 169 characters, and `voice_guide` at
114, and all three read acceptably as-is. A rule that mangles those to fix the
377-character one is a net loss. Around 120 characters looks like the natural
line, but set it from the data rather than from this note.

`ma-atlassian`'s questions mark themselves `(required)`. Confirm the
shortening rule leaves that marker in the displayed text — it is the only
signal that a blank answer will fail.
