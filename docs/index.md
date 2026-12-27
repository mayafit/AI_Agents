# Project Documentation Index — ma-agents

## Start here

| if you want | read |
|---|---|
| to install 4.x (BMAD v7) | [INSTALL.md](./INSTALL.md) |
| what the package is and both lines | [README.md](../README.md) |
| what changed, and when | [CHANGELOG.md](../CHANGELOG.md) |
| to run it air-gapped / on-prem | [on-prem-runtime.md](./on-prem-runtime.md) |
| to write a skill | [SKILLS_STRUCTURE.md](../SKILLS_STRUCTURE.md) |

## Project Overview

- **Type:** Monolith — CLI tool with a plugin/skill system, plus an air-gapped
  BMAD v7 installer (`v7 install`) that ships its own runtime bundle
- **Primary Language:** JavaScript (Node.js >= 22.20.0 for 4.x)
- **Entry Points:** `bin/cli.js` (CLI), `index.js` (API)
- **Two lines:** 4.x on npm `beta` (BMAD v7), 3.x on `latest` (BMAD 6.x)

For current counts of skills and agents, ask the package rather than this page:
`npx ma-agents list` and `npx ma-agents agents`.

## Generated Documentation — STALE

> [!WARNING]
> The four files below were generated on **2026-03-04 against 2.19.2** and
> have not been regenerated since. They predate the 3.x knowledge-store work
> and the entire 4.x line. Each carries its own banner. Read them as history.

- [Project Overview](./project-overview.md)
- [Architecture](./architecture.md)
- [Source Tree Analysis](./source-tree-analysis.md)
- [Development Guide](./development-guide.md)

## Existing Documentation

- [README.md](../README.md) — Full project documentation with usage, skills list, and structure
- [CONTRIBUTING.md](../CONTRIBUTING.md) — Contribution guidelines for skills, agents, PRs
- [DEVELOPMENT.md](../DEVELOPMENT.md) — Development guide with versioning, testing, and publish checklist
- [QUICK_START.md](../QUICK_START.md) — 2-minute getting started guide (3.x)
- [INSTALL.md](./INSTALL.md) — installing the 4.x beta and the `ma-*` extension modules
- [SKILLS_STRUCTURE.md](../SKILLS_STRUCTURE.md) — Skill authoring specification and agent output formats
- [LICENSE](../LICENSE) — MIT License

## Getting Started

```bash
# Clone and setup
git clone https://github.com/mayafit/AI_Agents.git
cd AI_Agents
npm install

# Run the CLI
node bin/cli.js

# Quick smoke test
node -e "const m = require('.'); console.log('Skills:', m.listSkills().length, 'Agents:', m.listAgents().length)"
```
