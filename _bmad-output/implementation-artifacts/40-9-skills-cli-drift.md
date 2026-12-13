# Story 40.9 — Close the Skills CLI drift: `ci.yml` `SKILLS_CLI` `1.7.6` against `bmadRef.skillsCli` `1.10.1`

Status: done
Blocked on: none. Runs in parallel with 40.8 and does not block it, 39.9 or the chain; it should merge **before 39.10 begins**.
Wave: 5 (Epic 40; 40.8 ∥ 40.9)

**FR:** FR280 (`bmadRef` records the Skills CLI version), FR283 (the bundle carries the Skills CLI at `bmadRef.skillsCli`), **NFR:** NFR84 (each module installs alone from a local folder and from a tag with the Skills CLI). **Decisions:** none new; the finding sits beside **P5-14** and is recorded in the Sprint Change Proposal 2026-12-13 §3.6 (PO answer Q5). **Source:** `_bmad-output/planning-artifacts/sprint-change-proposal-2026-12-13.md` §3.6, §4.3 (Epic 40 entry), §5 (Q5).

## Story

As the **ma-agents release owner**,
I want the extension repository's CI to prove the modules against the same Skills CLI version `ma-agents` ships,
so that the per-module NFR84 gate is not evidence about a CLI two minor versions behind the shipped one.

## Context

**A pre-existing finding, not caused by the re-pin and not caused by anything else in the 2026-12-13 proposal.** `ma-bmad-extensions` `.github/workflows/ci.yml:20` sets `SKILLS_CLI: 1.7.6`. `ma-agents` `package.json` `bmadRef.skillsCli` is `1.10.1`, re-picked by Story 36.7 AC3 as the latest `skills` on npm. `tools/pack-skills-cli.mjs` packs exactly the version `ci.yml` names, and `install_test.py`, `offline_activation.py` and `test_epic_38_gate.py` all run against it. So the per-module NFR84 gate has been proving the modules against a CLI two minor versions behind the one `ma-agents` actually ships. 40.6 did not close it.

**Why it does not block the chain.** Decided from what the two versions differ in, not from caution (proposal §3.6):

- The differences known from our own measurements are additive. 36.7 AC3: at `1.10.1` the dependency set is `tar ^7.5.22`, `yaml ^2.9.1` and `nostics ^1.4.0` (new), with 8 packages vendored, and the install lock gains a `commit` field beside `ref`. 37.6 D2 recorded `1.7.6`'s tag-clone behaviour (`git clone --depth 1 --branch <tag>`, `ref` and `sourceType: git` in the lock). Neither delta removes a flag, a command or a recorded key.
- Nothing in the chain touches the CLI: 40.8 moves a pin and four version lines; 39.9 rebuilds a bundle that already uses `1.10.1`; 39.10 re-measures `setup.py`, not the CLI.
- The shipped path is already proven at `1.10.1`: 36.7's AC2, AC4 and AC13 ran the **bundled** `1.10.1` CLI against the GA tree and recorded "same". What is unproven is the extension repository's *own* gate at that version, not the behaviour.
- `install_test.py` asserts update states and installed skill sets and makes **no assertion about lock-file internals** (verified in the proposal), so the new `commit` field should not break it.

**Why it should still merge before 39.10 begins.** 39.10 is the record that 39.5 and 36.7 both cite, and it should name **one** Skills CLI version across both repositories rather than explain two. If this story slips, it does not stop 40.8 or 39.9.

**The 40.5 gate record.** Appending this story to closed Epic 40 carries the same condition as 40.8: the 40.5 record gains a dated pointer, added by the docs change that creates this story. This story does not touch it.

## Acceptance Criteria

1. **`SKILLS_CLI` equals `bmadRef.skillsCli`.** `ci.yml` `SKILLS_CLI` moves from `1.7.6` to `1.10.1`, the value of `bmadRef.skillsCli` in `ma-agents` `package.json` at the time of the change; no `1.7.6` remains in the extension repository's CI or tools. PASS: the env line, the `package.json` value it was read against, and a grep for `1.7.6`.
2. **The whole extensions CI is green at `1.10.1`, the tag-install and offline-activation jobs included.** Every job passes with `tools/pack-skills-cli.mjs` packing `1.10.1`; `install_test.py`, `offline_activation.py` and `test_epic_38_gate.py` pass against it. PASS: the CI run URL and the job list. If any of them fails, the failure is recorded and fixed in this story or reported to the PO; it is not skipped.
3. **The lock-file `commit` field is shown not to matter.** The verification record states whether `install_test.py` (or any other test) reads lock-file internals at `1.10.1`, and whether the new `commit` field, the new vendored dependencies or the `1.7.6` tag-clone assumption of 37.6 D2 required any change. Expected: none. PASS: the recorded finding, with the change named if there was one.
4. **A check fails if the two repositories' values diverge again.** A check in `tools/`, in the same shape as `tools/test_pin.py`'s fence on `BMAD_CORE`, compares `ci.yml` `SKILLS_CLI` with `ma-agents` `package.json` `bmadRef.skillsCli` and fails when they differ. It is wired into `ci.yml`, and a mutant that sets `SKILLS_CLI` to a different version goes red. The verification record states how the check reaches the other repository's value and what it does when that value cannot be read (it must not pass silently). PASS: the check and its mutant.
5. **The finding is labelled as pre-existing.** The story record states that the drift predates the 2026-12-13 proposal and is not caused by the re-pin; no document describes it as a consequence of 40.8. PASS: the verification record's first paragraph.
6. **Nothing else moves.** The change does not touch `BMAD_CORE`, `PIN`, any `bmod.toml` record or `bmadRef` in `ma-agents`. PASS: the diff.

## Tasks / Subtasks

- [ ] T1 Read proposal §3.6, `ci.yml`, `tools/pack-skills-cli.mjs`, `install_test.py`, `offline_activation.py`, `test_epic_38_gate.py`, and `ma-agents` `package.json` `bmadRef.skillsCli`
- [ ] T2 Move `SKILLS_CLI` to `1.10.1` (AC1)
- [ ] T3 Run the full CI; read the lock-file and dependency deltas against the tests (AC2, AC3)
- [ ] T4 The cross-repository divergence check, wired into CI, with its mutant (AC4)
- [ ] T5 Tracker row; this file; PR

## Dev Notes

- **D1 This is not on the critical path.** Do not hold 40.8, 39.9 or 39.10's start on it beyond the "merge before 39.10 begins" request. If it slips, say so in the 39.10 record, which then explains two CLI versions.
- **D2 The check is the point.** The one-line env bump is easy; the story exists so the drift cannot silently return. Model it on `tools/test_pin.py`.
- **D3 Which value wins.** `ma-agents`' `bmadRef.skillsCli` is the source of truth, because that is the CLI the bundle ships. The extension repository follows it, not the reverse.
- **D4 A later `skills` release.** `bmadRef.skillsCli` is re-picked at 39.9 (as 36.7 AC3 did). If that moves the value, the divergence check of AC4 is what forces `ci.yml` to follow in the same change.

## Testing

In `ma-bmad-extensions`:

- The full CI workflow at `SKILLS_CLI` `1.10.1` (AC2).
- The divergence check with a mutant (AC4).

## Out of scope

- The re-pin and the L3 records (40.8); the tag cut and `bmadRef` (39.9).
- Changing any Skills CLI behaviour, flag or the `skills` version `ma-agents` ships.
- Re-measuring the shipped path on `1.10.1` (done by 36.7 AC2, AC4 and AC13; repeated where needed by 39.10).

## Verification record

Delivered 2026-12-13 in `ma-bmad-extensions` PR #22, squash-merged as `65232f0`. Implemented by the same background agent as 40.8, then **rebased onto 40.8's merge and re-verified in the parent session before the merge** — the two stories edit `ci.yml` two lines apart, so 40.9 was deliberately run after 40.8 rather than in parallel.

- **`SKILLS_CLI` `1.7.6` → `1.10.1`**, matching `bmadRef.skillsCli` in `ma-agents` `package.json`. The per-module NFR84 gate had been proving the modules against a CLI two minor versions behind the one the installer ships.
- **The divergence check fails closed (AC1, AC4).** `tools/test_skills_cli.py` reads `bmadRef.skillsCli` from `raw.githubusercontent.com/mayafit/AI_Agents/<ref>/package.json`, `<ref>` defaulting to `main`, or from a local checkout with `--package-json`. Network error, `HTTPError`, TLS or socket error, timeout, `IncompleteRead`, empty body, captive-portal HTML, bad JSON, a missing `bmadRef` or `skillsCli`, or an inexact version each exits 1 — **no fallback, no skip-when-offline, no cache**. A fence that goes green while blind to the thing it compares against is not a fence. `--ma-agents-ref` is validated, so the source of truth cannot be redirected by an argument.
- **`main` rather than a pinned SHA is deliberate** (story D3/D4): when Story 39.9 re-picks the value, this is what forces `ci.yml` to follow in the same change. The accepted cost — this repository goes red until it does — is recorded in the PR.
- **AC3 finding:** nothing in `tools/` or `.github/` reads an install lock at all, so the new `commit` field, the new vendored dependencies and Story 37.6 D2's tag-clone assumption required no change.
- **Mutants, run in the parent session:** `uv run tools/test_skills_cli.py --mutants` → **4 checks, 17 of 17 mutants red**, including two that exercise the HTTPS path CI actually uses. Re-run after the rebase, still 17/17.
- **CI:** `gates` and `offline` green on the rebased commit before the merge.
