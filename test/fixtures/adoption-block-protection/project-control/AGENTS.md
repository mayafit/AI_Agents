# scratch-billing

A small Node service, used as the committed scratch project for the Story 39.7 adopt runs.

<!-- ma-agents:start -->
## ma-agents

Installed by ma-agents 4.0.0. Modules: core-tools, method, ma-standards, ma-ops.
- Entry point: invoke the `bmad` skill for every BMAD workflow.
- Skill activations read `UV_CONFIG_FILE=.ma-agents/uv.toml` and `UV_PYTHON_INSTALL_DIR=.ma-agents/runtime/python`.
<!-- ma-agents:end -->

## Team notes

Ask before adding a dependency.

<!-- ma-standards:start -->
## Engineering standards

- Work on a feature branch in a git worktree; never commit to `main`.
- Commit messages use Conventional Commits.
<!-- ma-standards:end -->

Run `npm test` before pushing.
