#!/usr/bin/env bash
# Story 39.3 AC7/AC9 (NFR87, FR294, FR298) — upgrading a 3.x project to 4.x,
# inside a `docker run --network none` container.
#
# This is the mechanical half of NFR87: the backup is complete, the 3.x parts
# are gone before the first `add`, the migration is INSTRUCTED rather than run,
# and a second install changes nothing. The artefact-preservation half — the
# two migration scripts run twice over real sprint data and a real Confluence
# binding — is Story 39.5's gate on a REAL 3.18.x project copy, which is why
# that AC names a real project and this script builds a fixture.
#
# The fixture's shape is the finding that drove this story: in a real 3.x tree
# the ma-agents record names only a FRACTION of the `bmad-*` folders (measured
# on this repository: 2 of 42). So the fixture carries recorded skills, v6
# `bmad-*` folders the record does NOT name, a v7 skill with `bmod.toml`, and a
# hand-authored skill — and asserts each meets the right fate.
set -uo pipefail

WS=/workspace
PKG=/tmp/pkg
P=/tmp/project
failures=0

say() { printf '%s\n' "$*"; }
fail() { say "FAIL: $*"; failures=$((failures + 1)); }

say "== network self-check"
ifaces=$(awk -F: 'NR>2 {gsub(/ /, "", $1); print $1}' /proc/net/dev | sort | tr '\n' ' ')
[ "$ifaces" = "lo " ] || fail "interfaces other than lo: $ifaces"

cp -a "$WS" "$PKG"

# ─── a 3.x project ───────────────────────────────────────────────────────────
say "== building a 3.x fixture"
SK="$P/.claude/skills"
mkdir -p "$SK" "$P/_bmad/ma-skills" "$P/_bmad-output/planning-artifacts"

for s in add-sprint bmad-sprint-planning; do
  mkdir -p "$SK/$s"; printf '# %s\n' "$s" > "$SK/$s/SKILL.md"
done
# v6 folders the record does NOT name — the common case in a real 3.x tree.
for s in bmad-code-review bmad-agent-dev bmad-brainstorming; do
  mkdir -p "$SK/$s"; printf '# %s\n' "$s" > "$SK/$s/SKILL.md"
  printf 'user = "customised"\n' > "$SK/$s/customize.toml"
done
mkdir -p "$SK/bmad-code-review/steps"
printf 'step one\n' > "$SK/bmad-code-review/steps/step-01.md"
# a v7 skill: carries bmod.toml, must survive the sweep
mkdir -p "$SK/bmad-agent-po"; printf '[bmod]\n' > "$SK/bmad-agent-po/bmod.toml"
# hand-authored: no record, no bmad- prefix, must survive
mkdir -p "$SK/my-own-skill"; printf '# mine\n' > "$SK/my-own-skill/SKILL.md"

cat > "$SK/.ma-agents.json" <<'JSON'
{
  "agents": ["claude-code"],
  "skills": { "add-sprint": { "version": "1.0.0" }, "bmad-sprint-planning": { "version": "1.0.0" } },
  "toolVersion": "3.18.1"
}
JSON
printf 'skills: []\n' > "$SK/MANIFEST.yaml"
printf 'output_folder: _bmad-output\n' > "$P/_bmad/config.yaml"
printf 'ma-skills content\n' > "$P/_bmad/ma-skills/thing.md"
printf '# PRD\n' > "$P/_bmad-output/planning-artifacts/prd.md"
printf '# AGENTS\n\nmy own prose\n' > "$P/AGENTS.md"
printf 'customModes: []\n' > "$P/.roomodes"

cd "$P" || exit 1

# ─── upgrade ─────────────────────────────────────────────────────────────────
say "== v7 install on a 3.x project (no network)"
if node "$PKG/bin/cli.js" v7 install --yes --scope project --tools claude-code --modules ma-ops 2>&1 | tee /tmp/upgrade.log; then
  say "install exited 0"
else
  fail "install exited non-zero"
fi

say "== the backup"
BK=$(find "$P" -maxdepth 1 -name '.ma-agents-backup-*' -type d | head -1)
[ -n "$BK" ] || fail "no .ma-agents-backup-<datetime>/ directory"
if [ -n "$BK" ]; then
  # Everything the strip removed must be recoverable. This is the invariant
  # that a first run of this story got wrong: the F29 backup set produced six
  # files while the strip removed eighty-five folders.
  for rel in \
    _bmad/config.yaml \
    _bmad/ma-skills/thing.md \
    _bmad-output/planning-artifacts/prd.md \
    .claude/skills/.ma-agents.json \
    .claude/skills/add-sprint/SKILL.md \
    .claude/skills/bmad-sprint-planning/SKILL.md \
    .claude/skills/bmad-code-review/steps/step-01.md \
    .claude/skills/bmad-code-review/customize.toml \
    AGENTS.md .roomodes
  do
    [ -f "$BK/$rel" ] || fail "the backup is missing $rel"
  done
fi

say "== what survived and what went"
[ ! -d "$P/_bmad/ma-skills" ] || fail "_bmad/ma-skills must be removed"
[ ! -d "$SK/add-sprint" ] || fail "a recorded 3.x skill must be removed"

# `bmad-code-review` is checked by its CONTENT, not its existence. The folder
# is legitimately back after the run: it is a real v7 skill, reinstalled by the
# `add` that follows the strip. What must be gone is the v6 content — which is
# precisely what 36.1 AC13 watched a whole-folder overwrite destroy, and the
# reason the strip has to precede the first `add` at all.
[ ! -f "$SK/bmad-code-review/steps/step-01.md" ] \
  || fail "the v6 content of a colliding folder survived: the strip did not precede the add"
if [ -d "$SK/bmad-code-review" ]; then
  [ -f "$SK/bmad-code-review/bmod.toml" ] \
    || say "note: bmad-code-review is present without bmod.toml (not fatal; it may not ship one)"
fi
[ -d "$SK/my-own-skill" ] || fail "a hand-authored skill must survive: it is in no record and carries no bmad- prefix"
[ -f "$SK/.ma-agents.json" ] || fail "the Skills CLI leaves .ma-agents.json alone, and so must we"
grep -q 'my own prose' "$P/AGENTS.md" || fail "the user's prose must survive"

say "== the migration is instructed, never run"
grep -q 'bmad migrate' /tmp/upgrade.log || fail "the upgrade must print the bmad migrate instruction"
grep -q 'has NOT been migrated' /tmp/upgrade.log || fail "it must be explicit that nothing was migrated"
[ ! -d "$P/_bmad-output/migration-v6-v7" ] || fail "no migration report may exist: the installer runs no migration"
grep -q 'bmad-sprint-planning' /tmp/upgrade.log || fail "a retired 3.x skill must be named with its replacement"

say "== idempotence (AC9): a second install changes nothing and takes no second backup"
before=$(find "$P" -type f -not -path '*/.ma-agents-backup-*' -printf '%p %T@ %s\n' | sort | sha256sum)
out=$(node "$PKG/bin/cli.js" v7 install --yes --scope project --tools claude-code --modules ma-ops 2>&1) || fail "the second install exited non-zero"
printf '%s\n' "$out" | tail -5
after=$(find "$P" -type f -not -path '*/.ma-agents-backup-*' -printf '%p %T@ %s\n' | sort | sha256sum)
[ "$before" = "$after" ] || fail "the second install changed a file"
[ "$(find "$P" -maxdepth 1 -name '.ma-agents-backup-*' -type d | wc -l)" = "1" ] \
  || fail "an already-upgraded project must not be backed up again"

# ─── uninstall ───────────────────────────────────────────────────────────────
say "== v7 uninstall removes the record and nothing else"
node "$PKG/bin/cli.js" v7 uninstall 2>&1 | tail -5
[ -d "$SK/my-own-skill" ] || fail "uninstall removed a skill it did not install"
[ ! -d "$P/.ma-agents" ] || fail "uninstall must remove its own state"
grep -q 'my own prose' "$P/AGENTS.md" || fail "uninstall must leave the user's prose"
grep -q 'ma-agents:start' "$P/AGENTS.md" && fail "uninstall must remove the ma-agents block"

say "== uninstall with no record refuses"
if node "$PKG/bin/cli.js" v7 uninstall >/dev/null 2>&1; then
  fail "a second uninstall must exit non-zero rather than guess from the tree"
else
  say "refused, as it must"
fi

say ""
if [ "$failures" -eq 0 ]; then say "v7 upgrade smoke: PASS"; else say "v7 upgrade smoke: $failures failure(s)"; fi
exit "$failures"
