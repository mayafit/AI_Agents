# Story 41.3 — restore the behavioural content of the ma-agents instruction block

**Status:** backlog, ready to implement — the product decision is taken
**Epic:** 41 — post-GA upstream alignment
**Created:** 2026-12-28
**Raised by:** Alon Mayaffit (PO), 2026-12-28, reading the `AGENTS.md` a 4.x
install had just written
**Decided:** 2026-12-28, same session — see "The decision" below
**Ships in:** 4.0.1, with [Story 41.4](41-4-strip-stale-3x-block.md)

## How this story changed shape

It was opened as "the on-prem guardrails regression". Two PO questions
reframed it, and the record keeps them because the reframing is the useful
part:

1. *"Why write this to a different file if it is relevant to all agents?"* —
   correct, and it killed the original recommendation. The block is the only
   channel an agent reads **on every run**: `AGENTS.md` always, plus
   `CLAUDE.md`, `.clinerules` and `.github/copilot-instructions.md` when
   present. Moving behavioural rules into `docs/` does not relocate them, it
   deletes them slowly. (The originally proposed destination,
   `docs/on-prem-runtime.md`, was the wrong file as well — it is about uv and
   Python. The material that genuinely is operator configuration, the vLLM
   flags and sampling parameters, is **already** in
   `docs/deployment/vllm-nemotron.md` under FR179, so there was nothing to
   move in the first place.)
2. *"What about the directive about redundant files generation?"* — this
   exposed the real scope. **The loss is not limited to the on-prem block.
   The universal block went too**, and FR174 says its content applies
   *regardless of profile*.

## What was actually lost

The 3.x universal template, 29 lines, applied to every install:

| 3.x universal content | In 4.x? |
|---|---|
| Skills-manifest / planning instruction | roughly — "invoke the `bmad` skill" covers it |
| **Respond in TEXT vs. create FILES** | **gone; nothing carries it** |
| **BMAD phase discipline** | **gone** |

Checked before claiming it: the `ma-standards` block is "one line per
installed `ma-standards` skill" — a skill index, nothing behavioural
(`ma-standards-apply/workflow.md`). Upstream's `bmad-project-context` has a
narrower rule — *"Do not write any file until step 5 receives explicit user
approval"* — but that lives inside one skill's workflow and is not always-on.

The 3.x on-prem template, 86 lines, applied when `profile: on-prem`: the
home-directory prohibition, the `str_replace_editor` prohibition, `/no_think`
on planning turns, and per-phase reasoning and sampling guidance.

4.x writes four lines and has no profile concept at all.

## Was it deliberate? No

- `lib/templates/instruction-block-onprem.template.md` and
  `instruction-block-universal.template.md` are **still shipped in the 4.0.0
  tarball**, with no reader on the v7 path. A deliberate removal would have
  deleted them.
- F19, FR172–FR181, NFR44–NFR49 and decision P3-3 are **live** in the PRD — no
  withdrawal, no supersession, none of the "not implemented by this package"
  prefix that FR268–FR279 carry.
- No Phase 5 decision names the profile, the guardrail text, the persona
  prefixes or the universal block. P5-11's package map never mentions them.

## The decision (PO, 2026-12-28)

**One stanza in the block for every install. No profile.**

The analysis that produced it: the guardrails split by *backing model*, not by
agent — except one rule that is genuinely agent-specific and cannot be solved
by writing different files, because `AGENTS.md` is read by any agent that
respects it, Claude Code included via `@AGENTS.md`.

| Rule | Who needs it | Outcome |
|---|---|---|
| Respond in TEXT vs. create FILES | everyone; model-independent | **in** |
| Stay inside the project / no home-directory writes | everyone; plain hygiene | **in** |
| Use only tools the host exposes | everyone, **once rephrased** | **in** |
| BMAD phase discipline | everyone | **in** |
| `/no_think` on planning turns | only local reasoning models | **out** |
| Per-phase reasoning / sampling | no agent — operator config | **out**, already in `vllm-nemotron.md` |

**The tool rule is rephrased, not conditionally omitted.** 3.x said "never
call `str_replace_editor`", which is *wrong for Claude Code*, where those tool
families are real. The replacement — *use only the tools your host actually
exposes; do not invent editor tools you have seen in training data* — is true
for every agent and every model, and needs no branch.

**`/no_think` and the persona reasoning-mode prefixes are dropped.** The PO
reports the on-prem models in use are now Muse Glimmer and Nemotron 3.5 and no
longer need the directive. Two things about this, recorded honestly: the
assistant **could not verify** that claim — those models are outside its
knowledge — so it rests on the PO's field experience, which is the right
authority here. And the structural argument agrees independently: `/no_think`
is a serving-layer token whose effect is entirely a property of the stack, and
it is the only rule in the set whose failure mode is cosmetic. Omit it and a
planning trace gets longer. Omit the home-directory rule and a model writes
outside the project; omit the tool rule and it fabricates a call. Cheap to add
back if a future model wants it.

**Consequence: no profile machinery is built.** With nothing left that is
profile-conditional, the prompt, the persistence, the `--yes` defaulting, the
`reconfigure` re-stamp and the upgrade carry-over are all unnecessary.

## Requirement disposition

The PRD updates in place; everything withdrawn is withdrawn **with its
reason**, never silently.

| FR | Disposition |
|---|---|
| FR172 profile prompt, persisted | **withdrawn** — nothing is profile-conditional any more |
| FR173 `--yes` profile defaulting | **withdrawn** — consequent of FR172 |
| FR174 text-vs-files and phase discipline, regardless of profile | **restored in substance** via the block; its `.roomodes` clauses died with Story 39.16 |
| FR175 `.roomodes` phase file restrictions | **withdrawn** — Roo Code was removed from the registry by Story 39.16, a recorded decision |
| FR176 additive marker stamping | **already satisfied** — this is exactly how `marker-block.js` works |
| FR177 on-prem layered guardrails | **partly restored** (home-directory and tool rules, now universal); its `/no_think` clause **withdrawn** |
| FR178 phase-aware persona reasoning prefixes | **withdrawn** — see the decision above |
| FR179 `docs/deployment/vllm-nemotron.md` | **unchanged**, still correct, stays |
| FR180 `reconfigure` | **withdrawn as a profile re-stamper**; the orphaned command still has to be resolved — AC5 |
| FR181 `uninstall --profile-artifacts` | **must be resolved** — AC5 |

NFR44–NFR49 need the same pass. NFR49 is already honoured — `marker-block.js`
deletes the file only when nothing but whitespace remains.

## Acceptance criteria

1. **The PRD says what was decided.** The F19 shard is amended in place to the
   disposition table above, each withdrawal carrying its reason. A decision
   record states the "one universal stanza, no profile" choice and why
   `/no_think` was dropped, including that the model claim is the PO's field
   report and was not independently verified. PASS: the amended shard and the
   decision.
2. **Every install writes the four stanzas.** `blockBody` gains: respond in
   TEXT vs. create FILES; stay inside the project; use only tools the host
   exposes; BMAD phase discipline. No profile, no conditionals, same text for
   every install. PASS: the block from a real `v7 install`.
3. **The tool rule is the rephrased one.** The block does **not** say
   `str_replace_editor`, and a test asserts that, because the old phrasing is
   wrong in `CLAUDE.md` and `AGENTS.md` alike. PASS: the test.
4. **It stays short enough to be read every run.** The block is stated in the
   story record with a line count, and the PR says what it grew from and to.
   This is a judgement call the reviewer must be able to make at a glance, not
   a number a test enforces. PASS: the before/after in the PR.
5. **Nothing is advertised that cannot be reached.** `uninstall
   --profile-artifacts` either works on the v7 path or leaves `--help` — it is
   listed at `bin/cli.js:131` while bare `uninstall` routes to `handleV7`,
   which has no such flag. `reconfigure` either works on a 4.x project or says
   plainly it is 3.x only — it still dispatches at `bin/cli.js:6336` into the
   3.x re-stamper. **A test asserts whichever is chosen**, because an
   unreachable advertised flag is how half of this was lost. PASS: both
   commands run against a 4.x project, and the test.
6. **The three-writer contract holds.** `ma-agents`, `ma-standards` and
   upstream's adopt each still own their own block;
   `test/instruction-file-coexistence.test.js` and
   `test/adoption-block-protection.test.js` stay green, and a real adopt run
   leaves the new stanzas byte-identical. PASS: both suites and the adopt run.
7. **The dead templates go.** `instruction-block-universal.template.md` and
   `instruction-block-onprem.template.md` are deleted, or a comment says why a
   file with no reader still ships. PASS: either.
8. **An upgraded 3.x project ends with one correct block.** Verified against a
   **real** 3.18.1 project built by running the installer, not a fixture —
   Story 39.5 AC5 found two shipped defects precisely because it refused the
   fixture. Depends on Story 41.4. PASS: the upgraded project's instruction
   files.

## Why this was not caught

Every Phase 5 gate checked that what the v7 installer **writes** is correct.
Nothing checked that what the 3.x installer **used to write** still has an
owner. The four modules were carved from the 3.x *skill* set, and this content
is installer behaviour plus two templates — outside the carve and outside the
gate.

**Suggested follow-up, not in this story:** a one-time sweep of the 3.x
feature set against 4.x, every gap either carved, withdrawn in the PRD with a
reason, or written up. F19 was found by a PO reading one file; it is unlikely
to be the only one.

## Source

- PO observation and the two reframing questions, 2026-12-28.
- `lib/templates/instruction-block-universal.template.md` and
  `instruction-block-onprem.template.md` at `v3.18.1` — still shipped in
  4.0.0 with no reader.
- `lib/v7-install/inject.js` — `blockBody`, and `PRIMARY`/`OPTIONAL` showing
  the four instruction files the block reaches.
- `ma-bmad-extensions` `v4.0.0` `skills/ma-standards-apply/workflow.md` — the
  `ma-standards` block is a skill index and carries nothing behavioural.
- `_bmad-output/planning-artifacts/prd/capabilities/on-prem-and-local-llm.md`
  and `architecture/decisions/on-prem-and-local-llm.md` (P3-3).
- `bin/cli.js:131`, `:6278-6283`, `:6336`.
