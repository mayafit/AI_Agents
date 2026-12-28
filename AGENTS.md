# Project Agent Instructions

Auto-discovered by any agent that respects `AGENTS.md`. These are the rules
for working in the **ma-agents repository itself**, not the rules ma-agents
installs into other people's projects — those live in
`lib/v7-install/inject.js`.

**This file is hand-maintained.** It carried a tool-managed
`<!-- MA-AGENTS-START -->` block until 4.0.1; Story 41.4 removed it. The block
was written by a 3.x install in April 2026 and never regenerated, so it had
drifted into saying things that were wrong for this repository — it pointed at
`.opencode/skills/MANIFEST.yaml`, and it stated a different BMAD phase model
from the one further down this same file. No tool writes here now. Keep it
current by editing it.

## Skills

Read `.claude/skills/MANIFEST.yaml` to see what is available, select what the
task needs, and read only those skill files. Always load skills marked
`always_load: true`. Do not load skills that are not relevant.

## Respond in TEXT vs. create FILES

Answer in text unless a file is what was asked for. Defaulting to a file when
the user asked a question is a common failure.

- Write or change FILES for `create`, `write`, `generate`, `build`,
  `implement`, `add`, `refactor`, `fix`, `update <file>`.
- Answer in TEXT for `what do you think`, `how should we`, `discuss`,
  `explain`, `why`, `should I`, `compare`, `recommend`.
- If unsure, answer in TEXT. A text answer can become a file on request; an
  unwanted file cannot be cleanly undone.
- Never write `response.md`, `output.md` or any similar scratch file as a
  reply. A reply belongs in the conversation.
- Before writing to a path the user has not named, say the path and wait,
  unless the task makes it unambiguous.

## Stay inside the project

- Never create or modify files under `~/.claude/`, `~/.cache/`, `~/Library/`,
  `~/AppData/`, `%APPDATA%`, or any path outside the project root. Those
  writes leak between projects.
- Write outside the project root only when the user gives the absolute path in
  the request.
- Do not modify a file you have not read. A blind write destroys work
  silently.

## Use only the tools your host exposes

Call only tools this host actually offers. Do not invent editor or computer
tools remembered from elsewhere; a fabricated call is a tool-not-found error
at best and a silent no-op at worst.

## BMAD phase discipline

BMAD organises work into declared phases: **analysis, planning, architecture,
story-creation, implementation, review**. The declared phase comes from the
active skill, the story status, or the user. When none of those says, ask
before assuming.

- In a planning phase produce planning artefacts, not code.
- In architecture, capture decisions as documents; do not write application
  code.
- A story is a contract the implementer consumes later; writing the story is
  not starting it.
- Never back-date planning documents for code that already exists. Say the gap
  is there instead.

> Until 4.0.1 this file gave **two** phase models — six phases inside the stale
> tool block and four below it. The six above are the project's.

## Git workflow (every file-changing task)

No "small fix exemption": a one-line edit follows the same workflow as a
feature.

- **Worktree first.** `git worktree add ../<project>-<branch> -b <branch>`
  before changing any file. All writing happens inside that worktree, never in
  the main working tree. Scripted:
  `skills/git-workflow-skill/scripts/start-feature.sh`.
- **Never commit to the trunk.** Not `main`, not `dev`, not `master`. Commits
  land on your feature branch.
- **Conventional Commits.** `feat`, `fix`, `chore`, `docs`, `refactor`,
  `test`, `ci`.
- **A pull request is the only path into the trunk.** `gh pr create`. Never
  merge directly, and never auto-merge without explicit human approval.
- **Self-review first.** Run the `code-review` skill on your own changes and
  address what it finds before opening the PR.
- **Clean up after merge.** `git worktree remove`, then delete the branch —
  after confirming the PR actually merged.

Full procedure: `skills/git-workflow-skill/SKILL.md`, plus
`scripts/start-feature.sh` and `scripts/finish-feature.sh`.

## Project output structure

BMAD artefacts live under `_bmad-output/`:

- **`planning-artifacts/`** — PRD and its capability shards, architecture
  decisions, epics, research.
- **`implementation-artifacts/`** — story files, gate records under
  `epic-runs/`, and `sprint-status.yaml`.

4.x resolves configured paths through `_bmad/config.toml` and the files that
layer over it, not the v6 `_bmad/bmm/config.yaml` this section used to name.
