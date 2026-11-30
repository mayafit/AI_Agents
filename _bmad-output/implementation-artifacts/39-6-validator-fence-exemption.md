# Story 39.6 — Validator fence exemption: `validate_customize.py` skips fenced code blocks, and the `{{ '{' }}` escapes come back out of the standards skills

Status: done
Blocked on: none (36.4 merged; 37.2 merged 2026-11-15). Needs 36.1's GO-39 line.
Wave: 0 (Epic 39; parallel with 39.1)

**FR:** FR303 (contract validator: every owned `customize.toml` and everything `ma-atlassian-bind` writes resolves through the pinned `resolve_customization.py`, references no undefined variable, and names only slots defined at `bmadRef.core`; the validator fails on a key the target's `customize.toml` does not declare). **NFR:** NFR84 (every per-module gate stays green on both repositories). **Decisions:** P5-11.3 (configuration and customization read only through the resolver scripts).

## Story

As a **skill author writing a standards skill that shows a code sample**,
I want the contract validator to understand that a brace inside a fenced code block is sample text and not a template placeholder,
so that I can document `{name}` in an example without escaping it as `{{ '{' }}`, which disfigures the very sample a reader is meant to copy.

## Context

The epic brief (`epics.md`, "## Epic 39", Story 39.6) states the whole story: "`tools/validate_customize.py` (36.4) skips fenced code blocks in its placeholder check, so a brace inside a code sample is no finding; the extension repository's byte-identical copy is refreshed and the `{{ '{' }}` escapes 37.2 added to the standards skills are removed; a mutant with a bare `{name}` outside a fence stays red."

This is a **defect paid for in story 37.2 and deferred to here**. Story 36.4 built the validator to catch an undefined placeholder, because `render_skill.py` halts a target skill on an undeclared key — a real and sharp failure mode. The placeholder check does not distinguish prose from a fenced code block, so when Story 37.2 brought the 28 standards skills across, every brace inside a documentation code sample read as a placeholder. 37.2's fix was to escape them as `{{ '{' }}`, which is correct output but wrong source: it puts Jinja escaping into samples that readers copy verbatim.

The validator exists in **two places that must stay byte-identical**: `tools/validate_customize.py` in `ma-bmad-extensions`, and its copy in ma-agents. The "byte-identical copy is refreshed" clause in the brief is the second half of the work, not an afterthought — a fix landed in one copy only leaves the two repositories enforcing different contracts.

The risk this story carries is **loss of coverage**, not breakage: a fence exemption that is too generous stops catching real undefined placeholders. Hence AC4's mutant requirement, which the brief states explicitly.

## Acceptance Criteria

Each AC states **Re-run at GA**: `yes` means 36.7 re-asserts it after `bmadRef.core` moves.

1. **Fenced blocks are exempt (FR303).** (Re-run at GA: yes.) The placeholder check skips content inside fenced code blocks. Both fence markers are handled (``` and `~~~`), fences of more than three characters are handled, an info string (` ```python `) is handled, and a fence opened and never closed exempts to end of file rather than throwing. Indented fences inside list items are recognised. PASS: a fixture file exercising each form, with zero findings.
2. **Inline code is decided explicitly.** (Re-run at GA: yes.) Whether a single-backtick span is also exempt is **decided and stated in the validator's docstring**, with the reason, and a fixture pins the chosen behaviour either way. The brief names fenced blocks only; this AC exists so the question is answered deliberately rather than by accident of implementation.
3. **Escapes removed (37.2 debt).** (Re-run at GA: yes.) Every `{{ '{' }}` escape 37.2 added to the standards skills is removed and the sample reads as the literal text a reader should copy. A grep for `{{ '{' }}` across `skills/` returns nothing. Each touched file still renders through `render_skill.py` without a halt. PASS: the grep, plus a render of every touched skill.
4. **Coverage is not lost — mutants stay red (FR303).** (Re-run at GA: no.) A bare `{name}` **outside** a fence is still a finding. The mutant set covers: a placeholder in ordinary prose; a placeholder after a closed fence; a placeholder on the same line as, but outside, an inline-code span; and a placeholder inside a block whose fence is malformed. PASS: every mutant red with a message naming the file and line.
5. **Both copies refreshed, byte for byte (NFR84).** (Re-run at GA: yes.) `tools/validate_customize.py` in `ma-bmad-extensions` and its copy in ma-agents are byte-identical after the change, and a test asserts that identity so the two cannot drift again silently. PASS: a SHA-256 comparison in CI on both sides.
6. **Every gate green on both repositories (NFR84).** (Re-run at GA: yes.) The extension repository's `gates` and `offline` jobs pass; the ma-agents chain passes to its known baseline. The validator runs over **every** owned skill, not only the standards ones, and reports zero findings.

## Tasks / Subtasks

- [ ] T1 Read 36.4's `validate_customize.py` and its placeholder check, 37.2's escape commit, and FR303
- [ ] T2 Fence-aware scanner (AC1), with the inline-code decision recorded in the docstring (AC2)
- [ ] T3 Mutant set and fixtures (AC4) **before** removing the escapes, so the coverage proof precedes the change that relies on it
- [ ] T4 Remove the `{{ '{' }}` escapes from the standards skills; render each touched skill (AC3)
- [ ] T5 Refresh the ma-agents copy; add the byte-identity test on both sides (AC5)
- [ ] T6 CI, README, tracker rows, this file (AC6)
- [ ] T7 Commit and push `feat/39-6-validator-fence-exemption` in **both** repositories, self-review, two PRs

## Dev Notes

- **D1 Two repositories, one change.** This story lands in `ma-bmad-extensions` (validator, standards skills, CI) and in ma-agents (the validator copy and the identity test). Sequence the merges so the identity test is never red on `main`: land the extension PR first, then refresh the ma-agents copy, or gate the identity test on both being present.
- **D2 Write the mutants first.** AC4 is the only thing standing between this story and a quietly weakened validator. T3 is ordered before T4 deliberately.
- **D3 An unterminated fence should exempt, not crash.** Markdown treats an unclosed fence as running to end of document. Matching that is both correct and the safe failure direction for a validator that halts a build.
- **D4 This is a small story with a large blast radius.** The validator guards every owned `customize.toml` in both repositories. "Small" describes the diff, not the review.

## Testing

- `tools/test_validate_customize.py` (extensions) — AC1 fence forms, AC2 inline-code decision, AC4 mutants.
- A byte-identity test on both sides for AC5.
- A full validator run over every owned skill for AC6.

## Out of scope

- Any other validator rule (undefined variable, undeclared slot): unchanged.
- Changing how `render_skill.py` treats placeholders — upstream, at the pin.
- The standards skills' content beyond removing the escapes.

## Verification record

**PASS**, 2026-11-30. Merged as ma-bmad-extensions PR #13 (`8c7dbad`) and ma-agents PR #185 (`7ea865f`), both repositories' CI green (`gates`, `offline`, and the ma-agents chain). AC1/AC2/AC4: `tools/test_validate_customize.py` 8 cases, 4 of 4 mutants red. AC3: no `{{ '{' }}` remains under `skills/` (25 escapes and 7 maintainer comments removed from 7 files); a case in the test asserts it. AC5: both copies pinned to SHA-256 `5f216835d518518d3aa1e2dca33bef7e814fa587d3391fbc3beca4f33702a3e7`, asserted on each side. AC6: every gate green on both repositories.

One finding worth keeping: the first docstring illustrated the inline-span decision with two real slot names, and the ma-agents contract suite correctly refused it ("validator types the placeholder") — the validator's own rule is that no slot name is typed in its source. The examples moved to the test tool. The suite caught it; nothing shipped with it.
