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
# Story 39.16 removed `roo-code` and `kilocode` from the loop below with the
# tools themselves. They are not simply dropped: the retired-tool check that
# follows this loop asserts the installer now REFUSES them by name, so this
# script still says something about both ids rather than forgetting they
# existed. Five tools became three plus one refusal.
#
# `multi-tool-smoke.yml` installed into each of the five coding tools and
# asserted the skills landed. It drove the 3.x installer through bare
# `install`, which on main is now the 4.x command, so those jobs were retired.
# Their coverage moves HERE, to the installer main actually ships, against the
# bundle this job already built: one install per tool, no extra bundle build.
#
# The invariant is deliberately weak on WHERE and strict on WHETHER: a tool may
# legitimately share `.agents/skills` with others, but an install that reports
# "26 skills" and exits 0 must leave those skills somewhere on disk. Asserting
# an exact directory per tool would have to encode the registry's `skillsDir`,
# and for `cline` the registry says `.cline/skills` while the Skills CLI writes
# `.agents/skills` - pinning either would make this gate a liar.
#
# The KNOWN_BROKEN list below is EMPTY, and that is a finding in itself. It
# briefly held `roo-code` (retired since), because a hand-check of
# `.agents/skills`, `.cline/skills` and `.claude/skills` found nothing for it
# and I concluded the installer wrote nothing. It wrote `.roo/skills` - a
# directory that check never looked at. The list is kept (empty) with its
# two-way assertion because the mechanism is what caught my own wrong
# diagnosis: a tool on the list that passes is a failure, so a stale pin
# cannot sit here quietly pretending a working tool is broken.
say "== every tool ends up with skills on disk (Story 39.12)"
KNOWN_BROKEN=""   # see the note above; two-way asserted, so it cannot go stale
broken_seen=""
for t in claude-code copilot cline; do
  tp="/tmp/tool-$t"
  rm -rf "$tp"; mkdir -p "$tp"
  ( cd "$tp" && node "$PKG/bin/cli.js" install --yes --scope project --tools "$t" --modules core-tools,method >/dev/null 2>&1 ) \
    || fail "install for $t exited non-zero"
  found=$(find "$tp" -maxdepth 3 -type d -name skills 2>/dev/null | head -1)
  n=0
  [ -n "$found" ] && n=$(find "$found" -mindepth 1 -maxdepth 1 -type d | wc -l)
  if [ "$n" -ge 1 ]; then
    case " $KNOWN_BROKEN " in
      *" $t "*) fail "$t now installs into ${found#$tp/} ($n skills) - it is FIXED. Remove it from KNOWN_BROKEN in this script." ;;
    esac
    say "  $t -> ${found#$tp/} ($n skills)"
  else
    case " $KNOWN_BROKEN " in
      *" $t "*) broken_seen="$broken_seen $t"; say "  $t -> NOTHING WRITTEN (known 4.x defect, pinned)" ;;
      *) fail "install for $t reported success but wrote no skills directory" ;;
    esac
  fi
done
# The pin is two-way: every tool on the list must actually still be broken.
for t in $KNOWN_BROKEN; do
  case " $broken_seen " in
    *" $t "*) ;;
    *) fail "$t is on KNOWN_BROKEN but did not fail; the pin is stale" ;;
  esac
done

# Story 39.16 AC2 — a retired tool is refused BY NAME, before anything is
# written. The weak form of this story is a tool id that quietly installs
# nothing, which is what `--tools roo-code` did for the whole of beta.4: the
# run exited 0, said "skipped", and left an empty project. So this asserts
# three things, not one: non-zero exit, the tool named in the message, and a
# project directory with no `.ma-agents` in it afterwards.
say "== retired tools are refused by name (Story 39.16)"
for t in roo-code kilocode; do
  rp="/tmp/retired-$t"
  rm -rf "$rp"; mkdir -p "$rp"
  if out=$( cd "$rp" && node "$PKG/bin/cli.js" install --yes --scope project \
      --tools "$t" --modules core-tools,method 2>&1 ); then
    fail "install --tools $t exited 0; a retired tool must be refused"
  fi
  case "$out" in
    *"$t"*) ;;
    *) fail "install --tools $t failed without naming $t: $out" ;;
  esac
  case "$out" in
    *"claude-code"*) ;;
    *) fail "install --tools $t did not name the supported tools: $out" ;;
  esac
  if [ -e "$rp/.ma-agents" ]; then
    fail "install --tools $t was refused but still wrote .ma-agents"
  fi
  say "  $t -> refused, nothing written"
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
# coding tool free to activate a Python the wheelhouse has no wheels for.
#
# Story 39.14 made that value a RANGE (`>=3.11,<3.14`), quoted, because the
# wheelhouse now carries a wheel set per supported minor. The expected string
# is READ FROM THE INSTALLED WHEELHOUSE rather than written here: a second
# hardcoded version list is what AC2 forbids, and the copy nobody edits is the
# one that goes stale - this assertion itself was that copy, still demanding
# `UV_PYTHON=3.11` after the installer had stopped writing it.
want_py=$(node -e 'process.stdout.write(require(process.argv[1]).readPythonSupport(process.argv[2]).requirement)' \
  "$PKG/lib/bundle-runtime.js" "$P/.ma-agents/runtime" 2>/dev/null)
if [ -z "$want_py" ]; then
  fail "could not read the supported Python range from the installed wheelhouse manifest"
else
  say "  the wheelhouse supports $want_py"
  grep -q "UV_PYTHON='$want_py'" "$P/AGENTS.md" \
    || fail "the block does not state UV_PYTHON='$want_py': $(grep -o 'UV_PYTHON[^\`]*' "$P/AGENTS.md" | head -1)"
  # The quoting is the assertion, not decoration: an unquoted
  # UV_PYTHON=>=3.11,<3.14 pasted into a shell is two redirections, a file
  # named `=3.11,` and an EMPTY UV_PYTHON - which disables the pin silently.
  grep -q 'UV_PYTHON=>=' "$P/AGENTS.md" \
    && fail "the block states the range unquoted; pasting it into a shell would redirect and clear UV_PYTHON"
fi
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
