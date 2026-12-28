# Story 39.5 — Epic 39 gate record: ma-agents `4.0.0` on dist-tag `latest`, BMAD v7 at `v7.3.0`

## Verdict

**GO, with two acceptance criteria not run.**

The release is qualified on an upstream GA tag, every precondition of AC1 is
met without waiver, and the gate found and fixed two real defects before
publication. **AC2 and AC3 — the `--network none` end-to-end installs on
linux-x64 and win-x64 — were not run**, deferred at the PO's direction on
2026-12-28 because the Docker Linux engine on the release machine would not
start (`npipe:////./pipe/dockerDesktopLinuxEngine` not found, and launching
Docker Desktop did not bring it up). The PO's instruction was to roll out and
test by hand, patching later if anything surfaces. See "Not verified" below
for exactly what that leaves open; nothing in this record claims those two
criteria passed.

## Commit qualified

| Item | Value | Authority |
|---|---|---|
| ma-agents commit | `64bff2f` on `feat/39-5-release-gate-ga` | this worktree |
| Package version | `4.0.0` | `package.json` |
| `bmadRef.core` | `8ab4695d53138a554fb473030fd11cfb47c6dafc` = the **annotated tag `v7.3.0`**, tagged 2026-12-23 | `git ls-remote --tags` of BMAD-METHOD; GitHub release `v7.3.0` is `prerelease=false` and the latest release |
| `bmadRef.extensions` | `v4.0.0`, cut at `8da22fe` | `ma-bmad-extensions`; NFR86 holds (`package.json` version == `bmadRef.extensions`) |
| `bmadRef.skillsCli` | `1.10.1` | `package.json` |
| `bmadRef.tea` | `v4.10.3`; no cis | `package.json` |
| Why the GA extension tag is not at `v4.0.0-beta.11` | beta.11 declares bmad `7.2.1` in its module records (7 occurrences); `main` at `8da22fe` declares `7.3.0` (10). Tagging at beta.11 would have shipped extensions out of step with a core pinned at `v7.3.0`. `8da22fe` also carries the Amelia migration (Story 41.1). | `git grep -ohE '7\.[0-9]+\.[0-9]+' <ref> -- '*.toml'` on both refs |

## AC by AC

| AC | Result | Evidence |
|---|---|---|
| 1 Upstream GA tag, GO-39.5 and Story 39.7 | **PASS** | `bmadRef.core` `8ab4695d…` equals the annotated tag `v7.3.0` (not a commit on `main`); the GitHub release is `prerelease=false` and latest. AC1's own quoted test — "preview alpha" in `docs/start/install-bmad.md` — is **2 hits at `e734d3a`, 0 at the pin**. Story 36.7's record (`epic-runs/epic-36/36-7-ga-regate.md`) carries the 2026-12-27 re-run section with verdict **GO-39.5**, merged to `main` in `c128ec3` (PR #249). Story 39.7 is `done`, carried as the 39.8 acceptance of its AC6 as INCONCLUSIVE, **not** re-asserted as a PASS here and the six adoption runs not repeated. `node scripts/publish-npm.js --tag latest --dry-run` refuses on exactly two things — the FR281 pre-release rule and the missing bundle — and **no longer names `39-7-adoption-block-protection`**, which is the AC's stated test that the fence has cleared. None of the three preconditions was waived. |
| 2 `--network none` end to end on linux-x64 | **NOT RUN** | Deferred by the PO, 2026-12-28. The Docker Linux engine would not start on the release machine. Partial, non-substituting evidence: CI's `offline-runtime` job proves v7 skills activate under `--network none`, but it is not AC2's test — it does not install from the package tarball, and it produces no per-module `setup.py --status` timings, so the "`could-not-check` within 10 s per module" clause is unmeasured. |
| 3 `--network none` end to end on win-x64 | **NOT RUN** | Deferred by the PO, 2026-12-28, with AC2. No run log and no before/after comparison of the user profile; the 36.2 finding that the interpreter installs with `--no-bin --no-registry` and writes nothing outside the runtime folder is **not** re-confirmed at this pin. |
| 4 Multi-tool smoke | **PASS, after a defect fix** | All seven supported tools install **68 skills** each: `claude-code`→`claude-code`, `gemini`→`gemini-cli`, `copilot`→`github-copilot`, `cline`, `cursor`, `antigravity`, `opencode`. This failed first: `v7 install --tools gemini` exited 1 with `[SKILLS_INVALID_AGENTS] Invalid agents: gemini / fix: Did you mean gemini-cli?`. Root cause: one field, `getBmadPlatformCode`, was answering for two upstream tables that have diverged — v6's `platform-codes.yaml` says `gemini`, the v7 Skills CLI says `gemini-cli`; they agree on `copilot` (`github-copilot` in both), which is what hid it. Fixed by a separate `getSkillsCliAgent` accessor used only by the v7 installer, leaving `PLATFORM_PATH_DIVERGENCES` keyed on the v6 code. A first attempt that renamed the shared field was rejected by `routing-parity` 5.1/5.2 and reverted. `test/routing-parity.test.js` 16/16; `test/agents.test.js` 25/25 with three new cases pinning the split. |
| 5 Upgrade of a real 3.18.x project copy | **PASS on the artefact clauses, with one stated gap, after a defect fix** | The subject is a real project, not the fixture: created by actually running `npx -y ma-agents@3.18.1 install --yes`, then given accumulated state (a `sprint-status.yaml` with epics, 3 backlog items, sprint-11 closed and sprint-12 active; `epics.md`; a hand-edited `project-context.md`; a user-authored `.claude/skills/my-house-rules/SKILL.md`), committed to git — 5882 files tracked, 6275 files in the pre-upgrade snapshot. **The upgrade first aborted** with `EISDIR: illegal operation on a directory, read` at `lib/v7-install/inject.js:208`: `.clinerules` is Cline's rules-**folder** convention and 3.18.1 creates `.clinerules/workflows/` itself, so `existsSync` was true and `readFileSync` threw. It exited 1 *after* the skills were written, leaving the project half-upgraded; no fixture caught it because fixtures write `.clinerules` as a file. Fixed (`64bff2f`): the target is skipped and reported, other targets still written; `test/install-block-injection.test.js` 18/18. After the fix the upgrade exits 0 and prints `! .clinerules: exists as a directory, not a file… left untouched`. Artefacts: every accumulated artefact **present**; all six backlog/sprint keys **found**; `my-house-rules` reported `kept (not in any 3.x record)`. **Gap, stated not waived:** of 5375 files the upgrade removed, 5257 are recoverable from a `.ma-agents-backup-*` directory and **118 are not**. All 118 are 3.x skill metadata (34 × `bmad-skill-manifest.yaml`, 34 × `.gitkeep`, 7 × `template.md`, and 43 step files) inside skill folders that the v7 Skills CLI **overwrote in place** with the 4.x skill of the same name — so the removal step never saw them to back them up. No user-authored file is among them. AC5's wording ("the backup holds every pre-upgrade file") is absolute, so this is recorded as not fully met. **Not run:** the two migration scripts twice with the second run changing nothing, and the confirmation that each report lists every input it read. |
| 6 Every gate of NFR84 at the GA commit | **PASS** | Full chain `node .github/scripts/run-test-chain.js --allowlist test/known-failures-linux.json` against the GA bundle leaves exactly one failure, `test/bundle-survives-npm.test.js`, which dies on `tar (child): Cannot connect to C: resolve failed` — Git-Bash GNU tar reading a drive letter as a hostname, a Windows-local artefact; the job is green in CI. `test/release-gate-epic-36.test.js` 17 passed, 0 failed. Extension-side, at the GA tree: `tools/test_bind.py --tree` 19/0, `tools/test_pin.py --tree` 8/8, `tools/test_apply_block.py --tree` 48/0, `test/adoption-block-protection.test.js` 51/0, `test/instruction-file-coexistence.test.js` 48/0, `test/customize-contract-v7.test.js` 70/0. |
| 7 `4.0.0` on dist-tag `latest` | see "Publication" | recorded at publication below |
| 8 CHANGELOG | **PASS** | `CHANGELOG.md` `## [4.0.0] - 2026-12-28`, with an "Upgrading from 3.x" block carrying the Node floor (≥ 22.20.0) and the Python prerequisite, the two renames (`bmad-dev-epic` → `ma-ops-dev-epic`, `bmad-knowledge` → `ma-knowledge-atlas`, both verified present in the `v4.0.0` extension tree), the retired sprint skills with their `bmad-agent-po` mapping per FR296 and P5-11.8 — including the five that have **no** equivalent — and the upgrade instruction. The AC2/AC3 deferral is stated in the entry itself. |
| 9 Retrospective | **PASS** | `epic-runs/epic-39/phase-5-retrospective.md` |
| 10 Gate record | this file | verdict, commit-qualified table, AC-by-AC, CI runs, and the explicit "Not verified" list below |

## Not verified

Carried forward openly. None of these is waived; each is a known gap in the GA
evidence.

1. **AC2** — air-gapped tarball install on linux-x64 with per-module `--status`
   timings. Not run (Docker). The "within 10 s per module" clause is unmeasured.
2. **AC3** — the same on win-x64, plus the user-profile before/after comparison
   and the `--no-bin --no-registry` finding. Not run (Docker).
3. **AC5, backup completeness** — 118 of 5375 removed files are not in any
   backup, as detailed in the AC5 row. No user-authored file among them.
4. **AC5, idempotence** — the two migration scripts were not run twice, and the
   "every input it read" clause of the reports was not confirmed.
5. **Story 39.7 AC6** — stays INCONCLUSIVE, as Story 39.8 accepted. Three of
   three mitigation runs byte-identical, zero of three control runs reproduced
   the deletion, so the behavioural half of the mitigation is still undemonstrated.
6. **Story 36.7 T3** — still incomplete. Story 36.1 AC8 agent activations and
   AC9(b) were never re-run at this pin; carried from the 36.7 GO as needing a
   PO waiver or a follow-up story.
7. **No behavioural adopt run at v7.3.0**, so Story 39.7's AC6 stays
   INCONCLUSIVE at this pin specifically.
8. `test/bundle-survives-npm.test.js` passes only in CI from this machine; the
   local failure is a Git-Bash tar artefact, not a product finding.

## Defects this gate found

Both were on paths no fixture covered, and both are fixed in `64bff2f` and its
predecessor.

| # | Defect | Effect before the fix |
|---|---|---|
| 1 | `getBmadPlatformCode` answered for two diverged upstream tables | `v7 install --tools gemini` exited 1 for the whole beta line; gemini could not be installed at all |
| 2 | `injectBlock` called `readFileSync` on a path that can be a directory | Every real upgrade of a 3.x project with Cline installed aborted with `EISDIR` **after** writing the skills, leaving the project half-upgraded |

## Publication

**Published 2026-12-28T15:31:53Z.** AC7 is met: `4.0.0` is on dist-tag
`latest`, and `npx ma-agents` now resolves to 4.x.

| Item | Value |
|---|---|
| Version | `4.0.0` |
| Dist-tag | `latest` (registry `dist-tags.latest` = `4.0.0`, read back from `https://registry.npmjs.org/ma-agents`) |
| Tarball | shasum `e5cec35c4345b53ca275ce846e2c6477cfbcc97d`, 3787 files, 124,512,966 bytes unpacked — the shasum `npm publish` reported |
| `beta` tag | left at `4.0.0-beta.11`. The series is closed, not withdrawn; the eleven betas stay installable |
| Propagation | npm accepted the upload and answered `+ ma-agents@4.0.0` with "being processed". The version did not appear on the registry for roughly **28 minutes**. It was a slow queue, not a failure — worth recording, because mid-wait the gap looked exactly like a failed publish and the tempting move was to publish again |
| Closes | the `4.0.0-beta.N` series (eleven betas, 2026-11-15 to 2026-12-18) |
| 3.x | frozen at `v3.18.1` on `maint/3.x`; its status as the on-prem release ends here, and the documentation says so |
