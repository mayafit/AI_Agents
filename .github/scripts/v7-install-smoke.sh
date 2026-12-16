#!/usr/bin/env bash
# Story 39.2 AC12 (FR298, NFR84) — `ma-agents v7 install` end to end, inside a
# `docker run --network none` container.
#
# This is the first step at which the v7 flow is run as a user would run it:
# the real bundle, the real Skills CLI, the real runtime, and a real project
# directory. Everything before it was tested against fixtures, which cannot
# catch a wrong argv shape or a Skills CLI that refuses a flag.
#
# The full `--network none` proof over every module is Story 39.5's. What runs
# here is the smoke AC12 asks for: at least one module installed with no
# network at all, then `status`, then a second `install` that must change
# nothing (AC11).
#
# Mounts (prepared by the workflow while the runner still had network):
#   /workspace  the repository, read-only; bundle/ built by `ma-agents bundle build`
set -uo pipefail

WS=/workspace
PKG=/tmp/pkg          # writable copy: the installer verifies and reads its own bundle
P=/tmp/project        # the scratch project
failures=0

say() { printf '%s\n' "$*"; }
fail() { say "FAIL: $*"; failures=$((failures + 1)); }

# ─── self-check: no network ──────────────────────────────────────────────────
say "== network self-check"
ifaces=$(awk -F: 'NR>2 {gsub(/ /, "", $1); print $1}' /proc/net/dev | sort | tr '\n' ' ')
say "interfaces: $ifaces"
[ "$ifaces" = "lo " ] || fail "interfaces other than lo: $ifaces"
if getent hosts registry.npmjs.org >/dev/null 2>&1; then fail "registry.npmjs.org resolves"; else say "npm registry does not resolve (expected)"; fi

# ─── the package ─────────────────────────────────────────────────────────────
cp -a "$WS" "$PKG"
mkdir -p "$P"
cd "$P" || exit 1
say "== node $(node --version)"

# ─── install ─────────────────────────────────────────────────────────────────
say "== v7 install (no network)"
if node "$PKG/bin/cli.js" v7 install --yes --scope project --tools claude-code --modules ma-ops; then
  say "install exited 0"
else
  fail "install exited $?"
fi

# ─── Story 39.12: every tool, not just claude-code ───────────────────────────
# `multi-tool-smoke.yml` used to install into each of the five coding tools and
# assert the skills landed in that tool's directory. It drove the 3.x installer
# through bare `install`, which on main is now the 4.x command, so those jobs
# were retired here. Their coverage is NOT dropped - it moves to the installer
# that main actually ships, and runs against the bundle this job already built,
# so it costs one install per tool and no extra bundle build.
say "== every tool writes into its own skills directory (Story 39.12)"
tool_dir() {
  case "$1" in
    claude-code) echo ".claude/skills" ;;
    copilot|roo-code|kilocode) echo ".agents/skills" ;;
    cline) echo ".cline/skills" ;;
    *) echo "" ;;
  esac
}
for t in claude-code copilot cline roo-code kilocode; do
  d=$(tool_dir "$t")
  [ -n "$d" ] || fail "no skills directory known for $t"
  tp="/tmp/tool-$t"   # sibling of $P; the per-tool scratch project
  mkdir -p "$tp"
  ( cd "$tp" && node "$PKG/bin/cli.js" install --yes --scope project --tools "$t" --modules core-tools,method >/dev/null 2>&1 ) \
    || fail "install for $t exited non-zero"
  [ -d "$tp/$d" ] || fail "install for $t wrote no $d"
  n=$(find "$tp/$d" -mindepth 1 -maxdepth 1 -type d | wc -l)
  [ "$n" -ge 1 ] || fail "install for $t left $d empty"
  say "  $t -> $d ($n skills)"
done

say "== what it wrote"
[ -f "$P/.ma-agents/install.json" ] || fail "no .ma-agents/install.json"
[ -f "$P/.ma-agents/uv.toml" ] || fail "no .ma-agents/uv.toml"
[ -x "$P/.ma-agents/runtime/bin/uv" ] || fail "no runtime uv"
[ -d "$P/.ma-agents/skills-cli/node_modules" ] || fail "the Skills CLI was copied without its node_modules"
[ -f "$P/AGENTS.md" ] || fail "no AGENTS.md"
grep -q '<!-- ma-agents:start -->' "$P/AGENTS.md" || fail "AGENTS.md carries no ma-agents block"
# Story 39.11: the block names UV_PYTHON, not a managed-interpreter directory.
# Both halves are asserted - the new variable present AND the old one gone -
# because a block that dropped the setting without replacing it would leave the
# coding tool free to activate a Python the cp311 wheels do not fit.
grep -q 'UV_PYTHON=3.11' "$P/AGENTS.md" || fail "the block does not state UV_PYTHON=3.11"
grep -q 'UV_PYTHON_INSTALL_DIR' "$P/AGENTS.md" && fail "the block still names UV_PYTHON_INSTALL_DIR; there is no managed interpreter since Story 39.11"
# A KEY assignment, not the substring: uv.toml carries a comment explaining why
# `python-install-dir` is absent, and a plain `grep -q` matched that comment and
# failed a correct file.
grep -qE '^[[:space:]]*python-install-dir[[:space:]]*=' "$P/.ma-agents/uv.toml" \
  && fail "uv.toml must NOT set python-install-dir (uv 0.13.8 rejects it as an unknown field)"

say "== the skills the record claims"
node -e '
  const r = require("/tmp/project/.ma-agents/install.json");
  if (!r.installedSkills || !r.installedSkills.length) { console.error("install.json records no skills"); process.exit(1); }
  console.log("installedSkills:", r.installedSkills.join(", "));
  for (const s of r.installedSkills) {
    const fs = require("fs");
    if (!fs.existsSync("/tmp/project/.claude/skills/" + s)) {
      console.error("recorded but not on disk: " + s); process.exit(1);
    }
  }
' || fail "install.json does not match the project tree"

# ─── status ──────────────────────────────────────────────────────────────────
say "== v7 status (offline: every module reports could-not-check)"
if node "$PKG/bin/cli.js" v7 status; then say "status exited 0"; else fail "status exited $? — offline must not be an error"; fi

# ─── idempotence (AC11) ──────────────────────────────────────────────────────
say "== v7 install again: nothing may change"
before=$(find "$P" -type f -newermt '1970-01-01' -printf '%p %T@ %s\n' | sort | sha256sum)
out=$(node "$PKG/bin/cli.js" v7 install --yes --scope project --tools claude-code --modules ma-ops 2>&1) || fail "the second install exited non-zero"
printf '%s\n' "$out"
printf '%s' "$out" | grep -q 'Already installed and unchanged' || fail "the second install did not report itself a no-op"
after=$(find "$P" -type f -newermt '1970-01-01' -printf '%p %T@ %s\n' | sort | sha256sum)
[ "$before" = "$after" ] || fail "the second install changed a file's content, size or mtime"

say ""
if [ "$failures" -eq 0 ]; then say "v7 install smoke: PASS"; else say "v7 install smoke: $failures failure(s)"; fi
exit "$failures"
