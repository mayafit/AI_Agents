# Quick Start Guide

Get a project set up in about two minutes.

## Install

Nothing to install first — `npx` fetches the package. In the root of your
project:

```bash
npx ma-agents v7 install
```

That installs BMAD-METHOD v7 and the `ma-*` extension modules out of the
bundle inside the package. It needs no network: the runtime it needs ships
with it. You need **Node.js 22.20.0 or newer** and **Python 3.11, 3.12 or
3.13** already on the machine.

The installer asks which coding tools to set up and which modules to install.
To skip the questions:

```bash
npx ma-agents v7 install --yes --tools claude-code --modules core-tools,method,ma-ops,ma-standards
```

Then check what landed:

```bash
npx ma-agents v7 status
```

Full guide, including air-gapped machines: **[docs/INSTALL.md](docs/INSTALL.md)**.

## Installing a single skill

Separately from the v7 installer, you can drop one skill into one or more
tools:

```bash
npx ma-agents                                         # interactive wizard
npx ma-agents install code-review claude-code copilot # direct
npx ma-agents list                                    # what's available
npx ma-agents agents                                  # which tools are supported
```

> **A project-level install also generates `_bmad-output/project-context.md`** —
> a constitutional document that tells AI agents which skills to load and how
> to run missions in this project. It is never overwritten on reinstall, and
> its MANIFEST paths are kept up to date on every subsequent install. See
> [Project Context](README.md#project-context) in the README.

## Using installed skills

**Claude Code:**

```bash
claude-code
> /code-review
```

**Other tools:** check that tool's documentation for how it invokes custom
skills or prompts.

## Adding your own skill

1. Scaffold it:

   ```bash
   npx ma-agents create-skill my-skill
   ```

2. Edit `skills/my-skill/SKILL.md` and `skill.json`.

3. Validate it:

   ```bash
   npx ma-agents validate-skill my-skill
   ```

See [SKILLS_STRUCTURE.md](SKILLS_STRUCTURE.md) for the authoring
specification.

## Adding a coding tool

Add an entry to `lib/agents.js` giving the tool's `id`, `name`, `skillsDir`,
`instructionFiles` and template, then run `node bin/cli.js agents` to confirm
it is listed. See [Adding a New Agent](README.md#adding-a-new-agent) in the
README.

## Need help?

- The full [README.md](README.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
