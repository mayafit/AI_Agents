# Story 41.3 — the on-prem / local-LLM guardrails did not survive the move to v7

**Status:** backlog
**Epic:** 41 — post-GA upstream alignment
**Created:** 2026-12-28
**Raised by:** Alon Mayaffit (PO), 2026-12-28, reading the `AGENTS.md` that a
4.x install had written and noticing the disconnected-network and on-prem
tooling guidance was gone
**Severity:** this is a **capability regression against live requirements**,
not a deferred feature. F19 (FR172–FR181, NFR44–NFR49) is live in the PRD and
nothing withdrew it.

## What the PO observed

A 4.x install writes an `AGENTS.md` block of four lines. A 3.x on-prem install
wrote that plus **86 lines** of local-LLM guardrails. The guidance about
running on a disconnected network and about the tools used on-prem is simply
absent.

## Was it deliberate? No

Checked before writing this story, and the evidence says oversight:

- **The template is still shipped.** `lib/templates/instruction-block-onprem.template.md`
  is in the 4.0.0 tarball. The only references to it are in the now-unreachable
  3.x `lib/installer.js`. A deliberate removal would have deleted the file.
- **The requirements are live.** F19 "Local-LLM / On-Prem Agent Tuning",
  FR172–FR181, NFR44–NFR49, architecture decision P3-3, delivered by Epic 21.
  The PRD capability shard carries no withdrawal, no supersession and no
  "not implemented by this package" prefix — unlike FR268–FR279, which were
  explicitly archived as withdrawn. Nothing in Epics 36–39 carved F19 into a
  v7 module or recorded a decision to drop it.
- **No Phase 5 decision mentions it.** P5-11's package map accounts for the
  four modules skill by skill and never names the profile, the guardrail text
  or the persona prefixes.

The irony is worth stating plainly, because it is the reason this matters:
P3-3 opens by calling air-gapped enterprise networks running on-prem LLMs
**the primary deployment target for ma-agents**. That is exactly the
deployment 4.x now ships without guidance for.

## What is actually missing

| Requirement | 3.x | 4.x (`v7 install`) |
|---|---|---|
| FR172 profile prompt (`standard` / `on-prem`), persisted in `.ma-agents.json` | yes | **no profile concept at all** — no wizard question, no flag, nothing persisted |
| FR173 `--yes` defaults to `standard`, honours a persisted value | yes | n/a, nothing to honour |
| FR177 local-LLM guardrails layered into the instruction block | 86 lines | **absent** |
| FR178 phase-aware persona prefixes (reasoning OFF planning / ON dev) | yes | **absent** |
| FR180 `reconfigure` re-runs the prompt and re-stamps | yes | **orphaned** — still dispatched at `bin/cli.js:6336` into the 3.x `lib/reconfigure`, which re-stamps 3.x-shaped artifacts |
| FR181 `uninstall --profile-artifacts` | yes | **advertised but unreachable** — `--help` lists it at `bin/cli.js:131`, and bare `uninstall` now routes to `handleV7`, which has no such flag |
| FR179 `docs/deployment/vllm-nemotron.md` | yes | still present and still correct — documentation only |

FR174–FR176 are partly moot: their `.roomodes` and Roo Code clauses died with
Story 39.16, which removed `roo-code` and `kilocode` from the registry by PO
decision. **That decision is recorded**; this one is not. Any part of
FR174–FR176 not tied to Roo Code still needs an answer.

The four sections of the lost block, for whoever picks this up:

1. **`/no_think` on planning-phase prompts** — reasoning OFF for PM, Architect,
   Tech Lead; ON for Dev; mechanical review turns OFF.
2. **No writes to `~/.claude/`, `~/.cache/`, `~/Library/`, `%APPDATA%`** —
   local models hallucinate these paths from Claude Code training data and
   cross-contaminate other projects on the same machine.
3. **No `str_replace_editor`, `text_editor_*`, `computer_use_*`** — Anthropic
   tools that do not exist against a local serving layer; the call becomes a
   tool-not-found error or a silent no-op.
4. **Per-phase reasoning and sampling guidance.**

## The product question this story must answer first

**Do not start implementing before this is decided**, because it changes
everything downstream.

In 3.x, ma-agents owned the instruction files. In 4.x it owns one marker block
inside files that upstream's `bmad-project-context` and `ma-standards` also
write to, and the block is deliberately four lines because, as `inject.js`
puts it, *this text is read by a coding tool on every run*. Pasting 86 lines
into that block would make it the largest single thing in every project's
`AGENTS.md`.

So the options are genuinely different products, not implementation details:

- **(A) Restore the profile and the block as it was.** Closest to F19 as
  written. Costs the four-line discipline, and an on-prem project's `AGENTS.md`
  becomes mostly guardrails.
- **(B) Ship the guardrails as a skill** in `ma-standards`, activated on
  demand, with the instruction block carrying one line that points at it.
  Keeps the block small; the guidance is only in context when a skill runs,
  which may be too late for the failure modes it prevents — the `~/.claude/`
  write happens on any turn, not inside a skill.
- **(C) A middle cut:** the profile prompt returns and writes a short on-prem
  stanza — the three hard prohibitions only, not the sampling guidance — with
  the detail living in `docs/on-prem-runtime.md`.

**Recommendation: (C).** Each of the three prohibitions has a concrete
observed failure mode behind it, they compress to a handful of lines, and the
sampling and reasoning-mode guidance is reference material a human reads once
rather than something an agent needs on every turn. But this is the PO's call.

## Acceptance criteria

Written against option (C); re-write them if the PO picks A or B.

1. **The decision is recorded first.** A decision states which option was taken
   and why, and the PRD's F19 shard is updated in place to match — the PRD is
   the only planning document that updates in place. Any FR of F19 that the
   decision retires is marked withdrawn **with its reason**, not silently
   dropped. PASS: the decision and the amended shard.
2. **The profile exists again on the v7 path.** `v7 install` asks, or takes a
   flag, and persists the answer where the 4.x installer keeps its record
   (`<scope>/.ma-agents/install.json`, not 3.x's `.ma-agents.json`). A
   non-interactive run defaults to `standard` and honours a persisted value
   without prompting (FR172, FR173). PASS: an interactive transcript and a
   `--yes` run over a persisted `on-prem`.
3. **An on-prem install writes the guardrails, a standard install does not.**
   The block is byte-identical between two standard installs, and the on-prem
   one differs by exactly the stanza. PASS: both blocks, diffed.
4. **The stanza survives the three-writer contract.** `ma-agents`,
   `ma-standards` and upstream's adopt all still own their own blocks;
   `test/instruction-file-coexistence.test.js` and
   `test/adoption-block-protection.test.js` stay green, and an adopt run does
   not delete or rewrite the stanza. PASS: both suites plus one real adopt run.
5. **An upgrade from a 3.x on-prem project keeps the profile.** `legacy-3x.js`
   already reads 3.x state; a project with `"profile": "on-prem"` in
   `.ma-agents.json` comes out of `v7 install` still on-prem, and the upgrade
   report says so. PASS: the upgrade of a real 3.x on-prem project — built by
   running 3.18.1, not a fixture. **Story 39.5 AC5 found two defects precisely
   because it insisted on that; do not substitute a fixture here.**
6. **Nothing is advertised that cannot be reached.** `uninstall
   --profile-artifacts` either works on the v7 path or leaves `--help`.
   `reconfigure` either works on a 4.x project or says plainly that it is 3.x
   only. Either way a test asserts it, because an unreachable advertised flag
   is how half of this was lost. PASS: the two commands run against a 4.x
   project, and the test.
7. **The docs say what an on-prem install gets.** `docs/on-prem-runtime.md`
   carries the guidance that does not go in the block, and the README's
   on-prem path points at it. PASS: the files.

## Why this was not caught

Worth recording, because the mechanism will drop something else otherwise.

Every Phase 5 gate checked that what the v7 installer **writes** is correct.
Nothing checked that what the 3.x installer **used to write** still has an
owner. The four modules were carved from the 3.x skill set, and F19 is not a
skill — it is installer behaviour plus a template, so it fell outside the
thing being carved and outside the thing being gated.

**Suggested follow-up, not part of this story:** a one-time sweep of the 3.x
feature set against the 4.x implementation, with every gap either carved,
withdrawn in the PRD with a reason, or written up as a story. F19 is unlikely
to be the only one.

## Source

- PO observation, 2026-12-28, reading an installed `AGENTS.md`.
- `lib/templates/instruction-block-onprem.template.md` at `v3.18.1` — the 86
  lines, and still shipped in 4.0.0 with no reader.
- `lib/v7-install/inject.js` `blockBody` — the four lines 4.x writes.
- `_bmad-output/planning-artifacts/prd/capabilities/on-prem-and-local-llm.md` —
  FR172–FR181, live.
- `_bmad-output/planning-artifacts/architecture/decisions/on-prem-and-local-llm.md`
  — P3-3, including the "primary deployment target" framing.
- `bin/cli.js:6278-6283` — bare `install`/`update`/`status`/`uninstall` route
  to `handleV7`; the 3.x handlers are unreachable.
