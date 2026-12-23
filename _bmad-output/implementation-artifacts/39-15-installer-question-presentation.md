# Story 39.15 — the installer asks questions a person at a terminal can answer

**Status:** done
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

---

## Implementation record (2026-12-21)

Branch `feat/39-15-question-presentation`, from `main` at `80c4326`.

### What changed

`lib/v7-install/question-text.js` (new) holds the rule and nothing else:
`shortenPrompt()` and `choicesFor()`. `wizard.js` calls them; the
declarations are untouched, as the story requires.

### The threshold, from the data rather than the note (AC2)

The note said "around 120 characters looks like the natural line, but set it
from the data". The data is every `[[bmod.config_questions]]` prompt in the
built v7.2.0 bundle, with the length of its first sentence. The eight the
installer can actually ask — `discoverModules` reads `bmod-*` records only —
are marked ASKED; the other three sit in the bundle in folders nothing
discovers, and are evidence about shape rather than about today's screen:

| chars | first sentence | question | |
|---|---|---|---|
| 35 | 35 | `ma-atlassian.jira_project_key` | ASKED |
| 59 | 59 | `ma-atlassian.planning_space` | ASKED |
| 74 | 74 | `ma-atlassian.tickets_root_page` | ASKED |
| 75 | 75 | `ma-atlassian.planning_root_page` | ASKED |
| 75 | 75 | `ma-atlassian.tickets_space` | ASKED |
| 81 | 81 | `ma-knowledge.atlas_output` | ASKED |
| 101 | 101 | `creative.record_folder` | not discovered |
| 112 | 61 | `creative.voice_guide` | not discovered |
| 167 | 102 | `founder.record_folder` | not discovered |
| 225 | 134 | `core-tools.design_system` | ASKED |
| 375 | 172 | `method.repo_topology` | ASKED |

On what is asked today the gap is wide — 81 to 225 — so the threshold is not
delicate. `HEAD_MAX = 120` is placed at the authorship boundary the story
identified rather than in the middle of that gap, so that the undiscovered
three would also be handled correctly if a re-pin ever moved them under a
`bmod-` folder: at 120, `voice_guide` keeps the "Leave empty to use…"
sentence that a lower threshold would hide. Today the result is that the six
short prompts are shown exactly as declared and only `design_system` and
`repo_topology` are shortened.

Two further bounds keep a fragment off the screen: below `MIN_HEAD = 40` the
first sentence is assumed not to be the question (AC2's `Leave empty for
none` case) and above `HEAD_CEILING = 200` there is no good cut, and both
fall back to the full text. A candidate cut is also rejected if it would end
at an abbreviation (`e.g. ABC` reads as a question ending in "e.g.") or land
inside a parenthetical or a backtick literal; the search then moves to the
next candidate, and shows the whole prompt if none is sound. Nothing in the
bundle reaches the ceiling today; the longest head is 172.

### Why a table and not derivation (AC4)

Both options were on the table. Deriving the choices from the prompt's
backtick literals reads whatever the sentence happens to quote, and the day
upstream quotes a file name or writes a third topology into the prose, the
derived list is wrong in a way nobody can see. An incomplete select is worse
than a text field, because the right answer becomes untypable.

So the table is explicit — and, because a table is a CLAIM about a
declaration, `choicesFor()` verifies the claim before using it: the declared
default must be one of the choices, and the choices must be exactly the
bare-word literals the prompt quotes in backticks — equality, so a third
topology added to the prompt fails the check, which a substring test would
have waved through. A re-pin that rewrites the question fails the check and the
question falls back to free text **with a note in the run**, rather than
offering answers upstream no longer accepts. `install-question-presentation`
asserts the same claim against the built bundle, so the re-pin is caught at
test time rather than at install time.

### AC9 — a real install, end to end

The wizard change was walked against a REAL bundle built from the pin
(`node bin/cli.js bundle build --platform win-x64`, 2010 files, runtime and
wheelhouse included), driven through a real `prompts()` session. Transcript,
ANSI stripped, from the questions this story is about:

```
  If the project already has one, offer its path. Leave empty for none; it can be set later.
? Path to a brand or design system that documents and visuals should follow
  (a DESIGN.md, brand guide, CSS tokens, or a folder of them). »

  Inspect first for clues, such as other `.git` repositories in the parent folder, a
  workspace file, or a sibling `_bmad-output` or `_bmad-obeya` folder, and propose what
  you find for the user to confirm.
? Is this workspace a single repo (`monorepo`: everything in this one repository) or one
  repo of several (`polyrepo`: sibling repositories that together make up the product)?
  » - Use arrow-keys. Return to submit.
>   monorepo
    polyrepo
<<< sent DOWN >>>
    monorepo
>   polyrepo
<<< sent ENTER >>>
√ Is this workspace a single repo … make up the product)? » polyrepo

? Additional module source (optional — a local folder or a Git URL; Enter for none) »
√ Write the ma-agents block into this project's instruction files? ... yes

  bundle verified: 2010 files
  python 3.11, 3.12 or 3.13: uv selected …\Python312\python.exe
  runtime: win-x64 -> …\proj2\.ma-agents\runtime
  add bmad-method -> claude-code: core-tools, method (26 skills)
  add ma-bmad-extensions -> claude-code: ma-ops, ma-standards (71 skills)

  Installed.
  python 3.12.10
```

The answer chosen at the select reached the project, which is the part a
rendered transcript alone would not prove:

```
_bmad/config.toml:9            repo_topology = "polyrepo"
.ma-agents/install.json:156    "repo_topology": "polyrepo"
```

The run above was repeated against the FINAL code, after the hardening below,
with the same result; the only visible difference is a blank line separating
each detail from the answer above it.

Two honest notes about that run. The `» 78` that appears after each text
prompt in the raw capture is an artifact of driving `prompts()` over a pipe
rather than a TTY; it is not in the product. And the run was made on a
throwaway merge of this branch with `feat/39-14-supported-python-minors`,
because this machine has only Python 3.12 and `main` still pins the
wheelhouse to 3.11 — without Story 39.14 the install cannot reach its end
here at all. The wizard code under test is this branch's, unmodified.

### A defect in Story 39.14 found by that run

The first attempt to build a bundle WITH a runtime failed:

```
bundle build failed: findPython needs the required Python, from readPythonSupport
```

`lib/bundle.js`'s build-host report was a `findPython` call site that Story
39.14 had made mandatory-argument without converting. It is the cause of all
three red checks on PR #228, and it is fixed there (commit `9f9d544`), not
here: the report now runs after the wheelhouse and reads the range from the
manifest the wheelhouse just wrote, and a static test asserts every call site
passes `required`.


### Found by the self-review, and fixed before the PR

An adversarial read of the diff found three real defects in my first pass,
all of them in the rule rather than in the wiring:

- **The sentence splitter cut at abbreviations.** `e.g. ABC` matched the
  boundary pattern, because the lookahead only required a capital after the
  period, and a prompt reading "…project key, e.g. ABC or PLATFORM, …" was
  rendered as the question "Default Jira project key, e.g." — exactly the
  misleading fragment AC2 forbids. The pattern now produces CANDIDATES that
  are checked before use, and the search moves on to the next one.
- **A cut could land inside a parenthetical**, leaving an unbalanced `(` in
  the question and an orphan `)` opening the detail. Same fix.
- **The table's verification was additive-blind.** "Every choice appears in
  the prompt" passes when upstream ADDS a third answer, which is the failure
  that matters, because an incomplete select makes the right answer
  untypable. It also passed a rename to `monorepos`, which contains
  `monorepo`. The check is now set equality against the prompt's bare-word
  backtick literals.

Two claims of mine were also wrong and are corrected above: the detail line
prints immediately ABOVE the question, not beneath it (a prompt owns the last
line of the screen until it is answered), and the eleven-prompt table I set
the threshold from includes three declarations the installer cannot discover.
Six assertions were added for the cases above, and two weak ones replaced:
one compared the rendered length against the rule's own constant, so it could
only fail if the implementation contradicted itself.

### Tests

`test/install-question-presentation.test.js` (new, 24 assertions, in the
`npm test` chain) asserts the RENDERED question, which is where the defect
was — every existing test asserted the declaration, and the declaration was
never wrong. It covers the rule's edges (`DESIGN.md` and `e.g.` are not
sentence ends; `(required)` survives; no fragment, no loss), the select and
its verification, and the bundle drift guard.

Four mutants, each killed:

| mutation | result |
|---|---|
| render `q.prompt` instead of `shortenPrompt(...)` | 17 passed, 1 failed |
| `choicesFor` always null (no select) | 17 passed, 1 failed |
| drop the table's prompt check | 17 passed, 1 failed |
| restore the ask-until-blank loop, faithfully | 17 passed, 1 failed |

The loop mutant matters most. A test that answers blank cannot see the loop,
because the old code exited on the first blank answer; the test answers with
a real source, and the old code comes back and asks again.

Suites run green on this branch: `install-question-presentation` 18,
`install-flow-parity` 19, `install-answers` 23, `install-add-sequence` 23,
`install-runtime` 13, `install-headless-setup`, `install-block-injection`.

### Out of scope, still true

`_bmad-obeya` remains a dangling reference in upstream's prompt text — now
printed as the dimmed detail rather than as the question, but still there,
and still worth raising against bmad-method.
