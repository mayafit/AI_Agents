# Story 39.22 — the documentation a 4.x user actually reads

**Status:** done 2026-12-27
**Epic:** 39 — ma-agents 4.x on BMAD v7
**Created:** 2026-12-27
**Raised by:** Alon Mayaffit (PO), 2026-12-27, asking whether the ma-agents
documentation is current enough to build a BMAD workshop from
**Blocks:** Story 39.5 AC7 (publishing 4.0.0 to dist-tag `latest`)

## Why this is GA-blocking

Today `npx ma-agents` resolves to 3.x, so a reader who lands on a 3.x README
gets what the README describes. **The moment 4.0.0 goes to `latest` that stops
being true**: the bare command becomes 4.x and the README describes a product
the reader no longer has. The docs are more wrong after GA than before it,
which is the wrong direction for a release to move.

## What was actually wrong

Found by reading the shipped artifacts against the shipped code, not by
reading the docs against themselves.

### 1. `--help` never mentioned `v7` (code, not docs)

`npx ma-agents v7 install` is **the** 4.x install path and the only one that
works air-gapped. It appeared nowhere in `--help`, for the whole beta line. A
workshop attendee could not discover it existed.

Fixed in `bin/cli.js` with a `BMAD v7 (the air-gapped installer)` block naming
all four subcommands and the option line, and pinned by a new `cli.test.js`
case that asserts **every** subcommand by name — listing three of four is the
failure that actually happened.

### 2. README was a 3.x document

- It opened with **seven stacked `## What's New in v3.x` sections** before the
  first install instruction. First impression: a 3.x changelog.
- It advertised `roo-code` and `kilocode` persona skills. **Story 39.16
  removed both tools.**
- It stated the pin as `v7.2.1` / `5b9138e6…`. It is **`v7.3.0` /
  `8ab4695d…`** — this was flagged as unowned on 2026-12-26 and then two
  re-pins shipped past it.
- The Antigravity row read `_bmad/skills/` with instruction file
  `_bmad/bmm/agents/antigravity.md`. The registry says **`.agent/skills`** and
  `.antigravity/antigravity.md` — the code fixed that under bug
  `antigravity-path-divergence` and the table never followed. **Wrong even for
  3.x.**
- The tool table gave 3.x paths with no hint that v7 collapses most tools onto
  `.agents/skills` (Story 39.21), which is where a reader will actually find
  their files after `v7 install`.
- The v7 adoption warning still described `v7.2.0` behaviour, which **Story
  41.1 superseded**: upstream no longer confines its edits between markers and
  now requires per-section approval.

### 3. A README contract had been failing, unwatched

`test/bmad-output-policy.test.js` asserts the `## Project Knowledge:
_bmad-output/` section sits within the first few H2s. It found **9**. The test
is **not in the test chain**, so nobody saw it. It passes now, and the file is
added to the chain.

### 4. `docs/INSTALL.md` — right shape, nine releases stale

Pinned everything to `4.0.0-beta.2` (current `beta.11`), including the
bundled extensions tag and the air-gapped `npm install -g` tarball name. Its
air-gapped recipe also ended in `ma-agents install …` rather than
`ma-agents v7 install …`.

### 5. Four generated docs from a different product

`project-overview`, `architecture`, `source-tree-analysis` and
`development-guide` were all generated **2026-03-04 against 2.19.2** — before
the 3.x knowledge-store work and before the whole 4.x line. `docs/index.md`
presented them as current and claimed "Version 2.19.2", "27 skills",
"11 agents".

Not deleted: they are someone's generated artifacts and the history is real.
Each now opens with a staleness banner naming the date and version it
describes, and `docs/index.md` is a working map with a *Start here* table
instead of a stale fact sheet.

## What was deliberately NOT done

- **The workshop brief stays out of the repository**, by the PO's explicit
  instruction. There is an untracked
  `_bmad-output/workshop/ma-agents-4x-workshop-brief.md` in the stale worktree
  `.claude/worktrees/ma-agents-bmad7-docs-644b80`; it is the PO's and is not
  committed here.
- **The four generated docs were not regenerated.** Regenerating them is a
  `bmad-document-project` run and its own story; a banner is honest and cheap,
  a silent regeneration would be neither.
- **3.x content was kept**, demoted rather than deleted. 3.x is still the
  supported on-prem line until 39.5.
- `AGENTS.md` had 26 uncommitted lines in the main working tree (a Git
  Workflow section mirroring `CLAUDE.md`). Left alone — not this story's, and
  committing another author's uncommitted work silently is not mine to do.

## Verification

- `test/cli.test.js` 13 passed (12 before; the new v7 case is the 13th).
- `test/bmad-output-policy.test.js` passes for the first time, and is now in
  the chain.
- Full chain run; the only failures are the ones that fail at base in this
  environment.
- Every pin, version and path claim in the touched files was checked against
  `package.json`, `lib/agents.js` and `bin/cli.js` output rather than against
  another document.
