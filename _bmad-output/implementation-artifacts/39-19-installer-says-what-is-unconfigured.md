# Story 39.19 — the install says what it left unconfigured

**Status:** in progress
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-26
**Raised by:** Alon Mayaffit (PO), 2026-12-26, from a `ma-agents@4.0.0-beta.7`
install transcript: five Jira/Confluence questions were pressed through blank,
two of them marked `(required)`, and nothing said so again; and from the
instruction-file question, which the PO read as not explaining itself.

## Two defects, one install transcript

### D1 — `(required)` is a word, not a rule

`bmod-ma-atlassian/bmod.toml` declares five config questions. Two of their
prompts end `(required)`:

```
key = "jira_project_key"
prompt = "Default Jira project key (required)"

key = "planning_space"
prompt = "Confluence space key of the planning destination (required)"
```

The wizard asks them, and `wizard.js:223` reads:

```js
if (answer.trim() === '') continue; // leave it to the declared default at setup time
```

So a blank is accepted in silence, for a question whose own text says it is
required. Nothing warns at the time, nothing appears in the install report, and
the install exits 0 reporting success. The module is on disk and unusable.

The failure surfaces much later and somewhere else — at the first skill that
needs the answer:

```
unbound: missing answer planning_space
```

By then the person has changed task, and the message names a key they do not
remember being asked for.

**The same hole applies to any module, not just ours.** The rule is a property
of the wizard, not of `ma-atlassian`: every `[[bmod.config_questions]]` entry
in every record the bundle carries goes through the same `continue`.

### D2 — the instruction-file question does not say what it does

```
? Write the ma-agents block into this project's instruction files? » (Y/n)
```

Three things a person cannot get from that line: which files, what the block
says, and what breaks if they answer N. The last one matters most — the
install still succeeds, the skills are still on disk, and the only symptom is
that the coding agent never learns to use them.

Story 39.15 built the presentation device for exactly this — `shortenPrompt`
returns a `detail` string that `wizard.js:207` prints dimmed immediately above
the question. The module questions use it. This one, authored in the wizard
rather than declared in a record, never got one.

## The decision, and the one that was turned down

The obvious fix for D1 is to make the wizard enforce `(required)`: re-ask, or
refuse to continue. **The PO turned that down**, 2026-12-26:

> i prefer current behaviour, but later the agent should ask to fill this. so
> there should be some remark added to the AGENTS.MD to make sure it does so if
> no jira and confluence are defined but the plugin is installed

The reasoning holds up and is worth recording, because it is not the reflex
answer. A config answer is not an install input. Someone evaluating ma-agents,
or installing ahead of having a Confluence space, has a legitimate reason to
leave it blank, and a wizard that will not let them past turns a five-minute
trial into a blocked one. Meanwhile the person who *will* need the answer is
not at the terminal at install time — it is the agent, later, at the moment it
tries to use the module. That is where the prompt belongs.

So the gap is closed at the point of use rather than the point of install, and
the carrier is the instruction block the installer already writes.

### Why the remark must be self-correcting

The block is rewritten only by an install. `bmad setup ma-atlassian` fills the
answers in without touching `AGENTS.md`, so a remark phrased as a statement of
fact (`planning_space is unset`) goes stale the moment the user does what it
asked, and then lies to every agent that reads it until the next install.

The remark is therefore written as an instruction to **check and then act**,
not as a claim about current state. Stale, it costs one `resolve_config.py`
read and resolves itself; fresh, it does the job.

## Acceptance criteria

**AC1** — A config question is *required* when its record says `required = true`,
or, absent that key, when its prompt text carries `(required)`. The text marker
is the operative one today: no record in the bundle declares the key, and the
two questions this story is about are marked in prose. Both are read; an
explicit `required = false` wins over the marker.

**AC2** — `requiredGaps()` reports, for the modules actually selected, every
required question left without a non-blank answer. A module with no gaps does
not appear. A question answered by `--module-answer`, by a preset, or at the
prompt is not a gap.

**AC3** — When there is at least one gap, the `ma-agents` block carries one
additional line per affected module, naming the module, its unanswered required
keys, and `bmad setup <module>` as the fix. With no gaps the block is
byte-identical to what it is today.

**AC4** — The remark instructs the reader to verify before acting, so that a
remark left stale by a later `bmad setup` corrects itself rather than
misinforming.

**AC5** — The gaps are recorded in `install.json` under `unconfigured`, so
`status` and a support transcript can see them without re-deriving the rule.

**AC6** — The install's closing report prints the same gaps, once per module.
A person who answers blank is told at the end of the run, not only through a
file they may not open.

**AC7** — `--no-inject` suppresses the block, including the remark, and the
`install.json` record and the closing report still carry the gaps. The remark
rides on the block; the finding does not.

**AC8** — The instruction-file question is self-explanatory: a dimmed detail
line above it names the files, says what the block is for, and states the
consequence of answering `n`. The question itself stays one line and keeps its
`(Y/n)` default of yes.

**AC9** — `--yes` and every scripted path behave exactly as before: no new
prompt, no new failure, no non-zero exit. This story adds information, never a
gate.

**AC10** — No change to any `bmod.toml`, to the pinned bmad-method, or to the
declared text of any question. Presentation and reporting only.

**AC11** — The headless guard reads the records. Found during implementation:
`--yes` already refused an incomplete `ma-atlassian`, from
`MA_ATLASSIAN_REQUIRED` — two keys of one module, hardcoded in the installer.
That is the Story 39.18 fault in a second place: a list beside the bundle with
nothing forcing them to agree. The guard now derives its keys from the same
`required` rule, so it covers every module; the constant stays as a **floor**
beneath it, because a record thin enough to declare no questions must not be
able to switch the guard off. A bundle-backed test fails if the floor and the
records ever disagree.

## Out of scope

- Enforcing `(required)` at the prompt. Turned down above; revisit only with a
  new PO decision.
- A `required` key in `ma-bmad-extensions` records. AC1 reads one if it appears,
  but writing one is a change to the extensions repo and its question-contract
  tests, and the prose marker already carries every case in the bundle.
- The `tickets_space` fallback wording. The prompt already states
  `(empty: the planning space)`; the PO's point was that it does not register
  by question 11, which is a presentation question for a separate story.

## What changed

| file | change |
|---|---|
| `lib/v7-install/modules.js` | `tableBool`, `questionRequired`, `required` on every read question, `requiredGaps()` |
| `lib/v7-install/inject.js` | `blockBody` takes `unconfigured`; `unconfiguredLines()` |
| `lib/v7-install/sequence.js` | step 6c derives the gaps; passes them to the block and the record; one `note` per module |
| `lib/v7-install/record.js` | `unconfigured` in `install.json` |
| `lib/v7-install/answers.js` | the `--yes` guard reads the records, with the constant as a floor |
| `lib/v7-install/wizard.js` | the instruction-file question explains itself |
| `test/install-required-config.test.js` | new, 46 cases; added to the chain after `install-question-presentation` |

## Verification

### The remark, end to end

Driving `runInstall` with `yes: false` and `ma-atlassian` selected with no
answers — the interactive path, which is the only one that can now produce a
gap:

```
add ma-bmad-extensions -> claude-code: ma-atlassian (4 skills)
! ma-atlassian is installed but has no answer for jira_project_key,
  planning_space; its skills will not work until you ask `bmad` to run
  `bmad setup ma-atlassian`
--- record.unconfigured: [{"module":"ma-atlassian","keys":["jira_project_key","planning_space"]}]
```

and the `AGENTS.md` it wrote:

```markdown
## ma-agents

Installed by ma-agents 4.0.0-beta.8. Modules: core-tools, method, ma-atlassian.
- Entry point: invoke the `bmad` skill for every BMAD workflow.
- Skill activations read `UV_CONFIG_FILE=.ma-agents/uv.toml` and `UV_PYTHON='>=3.11,<3.14'`.
- `ma-atlassian` was installed without answers for `jira_project_key`,
  `planning_space`. Before running any skill of `ma-atlassian`, check whether
  they are set; if not, ask the user for them and run `bmad setup ma-atlassian`.
```

### The headless path, unchanged

```
$ ma-agents v7 install --yes --modules core-tools,method,ma-atlassian
  the install cannot proceed; nothing was written.
  --yes cannot install ma-atlassian: jira_project_key, planning_space have no
  value. ...
```

Byte-for-byte the message it printed before this story, now derived rather
than hardcoded.

### Suites

`install-required-config` 46, `install-answers` 23, `install-add-sequence` 24,
`install-flow-parity` 20, `install-question-presentation` 24,
`module-discovery` 29, `install-update-status` 16, `uninstall` 11,
`reconfigure` 12, `instruction-file-coexistence` 46 — all exit 0.

### Two defects caught during implementation

**The records-only guard was weaker than the constant it replaced.**
`install-flow-parity`'s AC2 case stopped throwing: its fixture bundle's
`ma-atlassian` record declares no questions, so the derived rule found no
required keys and went silent. In production the same shape — a thin,
truncated or unreadable record — would have turned a refusal into a module
bound to nothing. Fixed by making the constant a floor the records may only
add to, with a bundle-backed tripwire for the one remaining drift direction.

**The remark named skills by a glob that is wrong for upstream modules.**
The first wording said "Before running any `ma-atlassian-*` skill". That holds
for our own modules and for no upstream one — `method` ships `bmad-facilitate`.
Reworded to "any skill of `<module>`", with a test that fails on the glob.
