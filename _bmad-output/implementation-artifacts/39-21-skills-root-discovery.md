# Story 39.21 — find the skills where they actually are

**Status:** done
**Epic:** 39 — ma-agents 4.x (the v7 line)
**Raised by:** a customer install transcript, 2026-12-26 (the same Linux run as [39.20](39-20-linux-uv-exec-bit.md))

## The report

An install for `antigravity` and `opencode`, after the 39.20 fix let it get
past the Python check:

```
  ! BMAD setup was not run: setup.py not found under any active skills folder
  ...
  Installed.
```

Exit 0. The skills were on disk. `_bmad/config.toml` did not exist, and the
answers the user had just typed — polyrepo, the Knowledge Atlas folder, the
design-system path — were recorded in `install.json` and applied to nothing.

## Root cause

`lib/agents.js` carries a `skillsDir` per tool, chosen from bmad-method 6.x's
`platform-codes.yaml`. **The v7 Skills CLI keeps its own table and does not
consult ours.** v7 collapsed most tools onto one shared `.agents/skills`
tree, so the two disagree for four of the six supported tools. Measured, one
install each:

| tool | registry says | v7 writes | agrees |
|---|---|---|---|
| claude-code | `.claude/skills` | `.claude/skills` | yes |
| copilot | `.agents/skills` | `.agents/skills` | yes |
| antigravity | `.agent/skills` | `.agents/skills` | **no** |
| opencode | `.opencode/skills` | `.agents/skills` | **no** |
| cline | `.cline/skills` | `.agents/skills` | **no** |
| cursor | `.cursor/skills` | `.agents/skills` | **no** |

`findSetupPy` looked under the registry's path, missed
`bmad/scripts/setup.py`, and the whole of step 5-6 was skipped — behind a
`!` line, three screens up from `Installed.`

**CI never saw it because the install smoke runs claude-code**, one of the
two tools whose entry happens to agree.

The per-tool table is simply the wrong model for v7: `skills list --json`
reports one `.agents/skills` tree serving `["Antigravity", "Cline", "Gemini
CLI", "GitHub Copilot", "OpenCode"]` at once.

## What changed

**Ask the tool that did the work.** `listInstalledSkills()` runs
`skills list --json` and reads the absolute `path` of each installed skill;
`rootsFromEntries()` takes their parents. Observation, not a table.

**The registry stays as a fallback.** `mergeRoots(discovered, declared)` puts
the observed roots first — `setup.py` documents `--root` as "the first holding
a skill wins" — and keeps the declared ones behind them. Every failure path
(no CLI, non-zero exit, unparseable output, a spawn that throws) returns `[]`,
so this can only ever add roots. Discovery is an improvement on the registry,
never a new way for an install to die.

**A missed setup is now fatal — but only when it is our bug.** The throw
fires when the `bmad` skill *is* installed and its `setup.py` still cannot be
found. A module selection that never brings `bmad` in has nothing to
configure, and a CLI that could not be listed leaves us no better informed
than before; both keep the old note. The message names every root it
searched and says plainly that no `_bmad/config.toml` was written.

**`status` discovers the same way.** It is the command someone runs when a
skill complains about its configuration; against the table it reported
`setup.py --status not available` on a project that was configured fine.

## Verification

End-to-end, real bundle, `--tools antigravity`:

| | before | after |
|---|---|---|
| `! BMAD setup was not run` | printed | gone |
| `_bmad/config.toml` | **absent** | present |
| `v7 status` | `not available` | `setup.py --status` |
| second run | — | `Already installed and unchanged` |

18 cases in `test/skills-root-discovery.test.js`, in the chain, including a
mutant that pins the reported bug: searching only the registry's
`.agent/skills` must fail to find a `setup.py` that is really at
`.agents/skills`, and the merged list must find it.

`install-flow-parity` 20, `install-add-sequence`, `install-update-status`,
`module-discovery` all exit 0. Full chain: 141/144, the three failures
(`customize-contract-v7`, `release-gate-epic-36`, `bundle-survives-npm`) all
fail identically with the change stashed — they need a two-platform bundle
this worktree does not carry.

## Checked and NOT a defect

`--tools gemini` was initially reported here as "installs nothing and says
`Installed.`". That was a measurement error — `$?` after a pipe reads the
exit of `tail`. The real behaviour is correct: the Skills CLI rejects
`gemini` (`[SKILLS_INVALID_AGENTS] ... Did you mean gemini-cli?`), the error
is printed and the install exits **1** without claiming success. The tool-id
mismatch against the CLI's agent names is still worth its own story; it is
not a silent failure.
