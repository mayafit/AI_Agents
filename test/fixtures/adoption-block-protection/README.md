# Story 39.7 fixtures — adoption and the managed blocks

Committed so that a re-run is byte-stable. Story 39.7 D3: the scratch fixture
drifting between runs is one of the two live hypotheses for why Story 36.5 and
Story 36.7 disagreed about `AGENTS.md`; it must not drift again.

## `bmad-project-context-customize.toml`, `bmad-project-context-listing.json`

AC1. A verbatim copy of upstream's `skills/method/bmad-project-context/customize.toml`
at `package.json` `bmadRef.core` (`c978bf85…`, BMAD-METHOD v7.2.0), and the
directory listing it came from. `test/adoption-block-protection.test.js`
recomputes the copy's git blob sha1 and asserts it is the one the listing
records, so the copy cannot drift from the pin.

## `project-control/`, `project-mitigated/`

AC6. The scratch project the adopt runs are made against — the Story 36.5
layout (`AGENTS.md`: title, prose, `ma-agents` block, `## Team notes`,
`ma-standards` block, trailing line; `CLAUDE.md`: title, both blocks, one line).

The two differ by the mitigation and by nothing else:

| | AC3 tool-managed line in both blocks | AC2 `_bmad/custom/bmad-project-context.toml` |
|---|---|---|
| `project-control/` | no | no |
| `project-mitigated/` | yes | yes |

**These are NOT Story 36.5's or Story 36.7's bytes.** Neither of those was
committed: 36.5 recorded `AGENTS.md` `f5d85454…` / `CLAUDE.md` `e6dcfd8a…` and
36.7 recorded `79105ceb…` / `ac20e689…`, both as hashes of files that no longer
exist, built from a prose description. D3 says to prefer 36.5's exact bytes and,
when they cannot be reproduced, to say so and commit what was used instead.
They cannot be: a hash does not reconstruct a file. These are built to the same
described layout, and their hashes are recorded in the Story 39.7 verification
record.

## `post-adopt-run1/`

AC4. The bytes the repair path has to work on.

- `CLAUDE.md` is **exact**: 36.5 and 36.7 both recorded the post-adopt file as
  `@AGENTS.md\n`, sha256 `336cc4fb…`, and this file reproduces that hash.
- `AGENTS.md` is **reconstructed**, and D9 requires that to be said plainly:
  36.7 committed nothing and recorded this file by DESCRIPTION, not by hash.
  It is built to the shape 36.7 described for **run 1** — no `ma-agents` and no
  `ma-standards` marker pair left, the two `ma-standards` rules moved verbatim
  into a new `<!-- bmad:context -->` block, the trunk rule verbatim (run 2
  rewrote it, run 1 did not). Do not describe it anywhere as "the fixture 36.7
  produced".
