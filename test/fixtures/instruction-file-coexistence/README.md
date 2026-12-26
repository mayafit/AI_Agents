# Story 36.5 fixtures — instruction-file coexistence

Two templates live here and they are **not** interchangeable. They were one
file until the v7.3.0 re-pin (Story 41.1, 2026-12-26).

## `legacy-fenced-block-template.md` — FROZEN, do not re-record

The foreign marker-fenced block `test/instruction-file-coexistence.test.js`
writes alongside ours. Its markers and body are read from this file at run
time; 24 of the suite's 32 generated cases use it.

It is a verbatim copy of upstream `bmad-project-context`'s template at
BMAD-METHOD `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6` (git blob `f83ed82b…`,
MIT) — the shape upstream wrote until v7.2.1.

**This file is frozen at that content on purpose.** It no longer tracks the
pin, because at v7.3.0 upstream stopped fencing its block: the skill now calls
those markers legacy, offers to remove them, and edits `AGENTS.md` directly
through an LLM-authored diff the user approves section by section. That is not
a mechanical splice and cannot be simulated, so the suite stopped claiming to
model current upstream and now models *a* foreign fenced block — which is what
other tools still write, and what upstream itself must still handle when it
meets one.

Re-recording this file from a later pin would silently empty out those 24
cases. Two tripwires in the suite prevent it: one fails if this file loses its
fence or becomes byte-identical to the file below.

## `bmad-project-context-template.md` — tracks the pin

A verbatim copy of upstream's template at `package.json` `bmadRef.core`
(`8ab4695d…`, v7.3.0). Provenance only: `release-gate-epic-36` asserts the
bundled copy matches this one's git blob, and the coexistence suite's second
tripwire asserts it still has **no** fence.

If that tripwire ever fails, upstream has reintroduced marker fencing — good
news. Point `upstreamTemplatePath()` back at this file and the suite verifies
real coexistence again instead of a representative foreign block.

## `case-table.json`

Generated from the reference model in the suite:

```
node test/instruction-file-coexistence.test.js --write-case-table
```

Every run asserts the committed table equals the model's output.
