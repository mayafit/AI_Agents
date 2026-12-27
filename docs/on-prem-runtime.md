# On-Prem Runtime for the 4.x Line (uv + the machine's Python + Wheelhouse)

This page covers the offline runtime that BMAD v7 skills need: what ma-agents ships, what the machine must already have, and how to verify an installation.

Every BMAD v7 skill activates by running a Python script through uv:

```bash
uv run --no-cache "{project-root}/_bmad/scripts/render_skill.py" --project-root "{project-root}" --skill "{skill-root}"
```

`--no-cache` builds a fresh, temporary environment on every run and ignores any uv cache. On a machine with no network, the scripts' third-party dependencies (declared in each script's PEP 723 header) can therefore only come from a local **wheelhouse**, and the interpreter can only come from a local **uv-managed Python**. This page describes that runtime, how skills find it, and what the errors look like when something is missing.

Everything below was recorded on 2026-11-14 against BMAD-METHOD `e734d3ac3c0f4ea31cc2c2bbbe79e86e54f2cae6` (the initial `bmadRef.core`) with uv 0.13.8, in a `node:22-bookworm` container started with `--network none` and on a Windows 11 host (Story 36.2).

It was re-run on 2026-12-11 against BMAD-METHOD `v7.2.0`, commit `c978bf8542c3f13f734dc70356266d40514c3a94` (Story 36.7). The activation and checking commands below, and their expected output, stayed the same. The source tree moved: the skills now sit in `skills/<module>/<skill>/`, but they install side by side as before.

The pin moved again on 2026-12-13, to BMAD-METHOD `v7.2.1`, commit `5b9138e610fb5f9d16e302b4be3f5f031f440864` (Story 39.9, Decision P5-14), with the bundled extension tree moving to `ma-bmad-extensions` `v4.0.0-beta.2`. The wheelhouse was rebuilt from that snapshot as part of the bundle build — both platforms, uv 0.13.8, CPython 3.11.18 (`python-build-standalone` 20261110) — and the bundles verified: win-x64 6057 files, linux-x64 6949 files. **The activation timings and error messages below have not been re-measured at this pin**; Story 39.10 re-measures what the re-pin touches.

The pin moved again on 2026-12-26, to BMAD-METHOD **`v7.3.0`**, commit `8ab4695d53138a554fb473030fd11cfb47c6dafc` (Story 41.1), with the bundled extension tree at `ma-bmad-extensions` `v4.0.0-beta.11`. The bundle was rebuilt from that snapshot: **1998 files** (2033 at `v7.2.1`), `manifest.json` sha256 `aaf67a7accf8b15cf2cd1f48db1613b6c493ae3f0ed843cdd4d25bd6ad6ff5b6`, both platforms. The runtime itself did not move — uv 0.13.8, the same per-minor wheelhouse for 3.11/3.12/3.13 — and a real air-gapped install at the new pin wrote `_bmad/config.toml` and 66 skills. **The activation timings below are still the `e734d3a` measurements and have not been re-measured since.**

Two things moved upstream at `v7.3.0` that matter on-prem. `bmad-ingest` became `bmad-distill` and `bmad-qa-generate-e2e-tests` was dropped — ma-agents referenced neither. And `bmad-build` / `bmad-build-auto` are deprecated in favour of `bmad-agent-dev` (Amelia); they still ship, so nothing breaks, and the `ma-ops` and `ma-atlassian` modules now require `bmad-agent-dev` instead.

One step changed, for a project set up by hand (`ma-agents v7 install` does it for you). At `v7.2.0`, `setup.py` asks two questions of its own: `core-tools.design_system` (default `""`) and `method.repo_topology` (default `"monorepo"`). It refuses to create the project while either is unanswered. List the questions, write the answers, then pass them:

```bash
SETUP=".claude/skills/bmad/scripts/setup.py --project-root $PWD --skill $PWD/.claude/skills/bmad --root $PWD/.claude/skills"
uv run --no-cache $SETUP --list-config-questions     # a JSON list of {module, key, prompt, default, scope}
cat > /tmp/answers.toml <<'EOF'
[modules."core-tools"]
"design_system" = ""

[modules."method"]
"repo_topology" = "monorepo"
EOF
uv run --no-cache $SETUP --module-answers /tmp/answers.toml
```

## Prerequisites

| Install | You need |
|---|---|
| Offline (air-gapped, from the ma-agents 4.x package) | Node.js ≥ 22.20 and npm (the bundled Skills CLI 1.10.1 declares `engines.node >=22.20.0` and fails on Node 20). Git. **Python 3.11, 3.12 or 3.13** — any one of them, provided by the machine (see below). uv and the wheelhouse come from the bundle. |
| Online | Node.js ≥ 22.20, npm, Git, uv, Python 3.11-3.13 (uv can download a managed Python on first use). |

## Runtime folder

The installer copies the runtime for the host platform to `<project-root>/.ma-agents/runtime/` (project scope) or `~/.ma-agents/runtime/` (global scope):

```
<runtime>/
  bin/uv                      uv 0.13.8 (uv.exe, uvx.exe, uvw.exe on Windows)
  wheelhouse/
    wheelhouse-manifest.json  scripts, dependency set, supported Python minors,
                              per-minor pins, wheels with SHA-256, snapshot commit
    linux-x64/  or  win-x64/  one wheel per pinned package PER SUPPORTED MINOR,
                              in one flat folder; pure-Python wheels shared
```

There is **no `python/` directory**. Story 39.11 (2026-12-14) removed the
vendored interpreter: npm strips symbolic links from a published tarball, and a
python-build-standalone CPython contains 1,049 of them, so `4.0.0-beta.2`
reached customers with those files missing and `v7 install` refused. uv and the
wheelhouse contain none, which is why they still ship.

The interpreter is now the machine's own, and it must be one of **3.11, 3.12
or 3.13**: `pyyaml` and `tiktoken` are compiled C extensions, so a wheel loads
only into the minor it was built for, with no network to fall back to. The
wheelhouse therefore carries a whole wheel set per supported minor, in one flat
per-platform folder — `pyyaml-6.0.5-cp311-...`, `-cp312-...` and `-cp313-...`
side by side, with the pure-Python wheels shared. `uv` picks the one that fits
the interpreter it selected. `uv.toml` says
`python-preference = "only-system"`; `python-downloads = "never"` still
applies, and matters more than before — a uv permitted to download an
interpreter would turn an air-gapped failure into a silent network call.

`v7 install` locates it with `uv python find '>=3.11,<3.14'` **before writing anything**
and refuses, quoting what uv said, when there is none.

| Platform | uv | Wheelhouse | Total shipped |
|---|---|---|---|
| linux-x64 | `uv-x86_64-unknown-linux-gnu.tar.gz`, 37 MB | 20 wheels, 3 minors | 37 MB + wheelhouse |
| win-x64 | `uv-x86_64-pc-windows-msvc.zip`, 32 MB | 20 wheels, 3 minors | 32 MB + wheelhouse |

> The wheel counts and sizes above are **not re-measured since Story 39.14**
> made the wheelhouse multi-minor. 5 of the 10 packages are compiled and now
> ship once per supported minor (15 wheels instead of 5), while the 5 pure
> `py3-none-any` wheels are still shared — so expect roughly 3x the compiled
> bytes, around +9 MB for the pair. Re-measure after the next bundle build.

Python is not in the table because it is not shipped. Check the machine has it:

```bash
python3 --version        # 3.11.x, 3.12.x or 3.13.x
<runtime>/bin/uv python find '>=3.11,<3.14'   # what the installer itself asks
```

Wheelhouse at `e734d3a`: the scripts declare `jinja2>=3.1` (`render_skill.py`), `pyyaml>=6.0.2,<7` (`tickets.py`, `scan_legacy_module.py`) and `tiktoken` (`count_tokens.py`, `prepass.py` in `bmad-toolsmith`). Resolved for each supported minor they give `jinja2`, `markupsafe` (platform wheels), `pyyaml` (platform wheels), `tiktoken`, `regex`, `requests`, `charset-normalizer`, `certifi`, `idna` and `urllib3`. At `v7.2.0` more scripts declare `pyyaml` (33 of 69, against 3 of 50 at `e734d3a`), but the requirement lines and the resolved wheel set are the same.

## How skills find the runtime

### Installed by ma-agents (project scope)

The installer writes `<project-root>/.ma-agents/uv.toml`:

```toml
python-preference = "only-system"
python-downloads = "never"
find-links = ["<runtime>/wheelhouse/<platform>"]
offline = true
no-cache = true
```

Skill activations select that file through `UV_CONFIG_FILE`, and also need `UV_PYTHON`, because uv has no `uv.toml` key for the interpreter version: uv 0.13.8 rejects `python` in `uv.toml` (`TOML parse error`), exactly as it rejects `python-install-dir`. `only-system` says use the machine's interpreters; it does not say WHICH, and a machine with a 3.14 ahead of the supported ones would get 3.14, which no wheel in the wheelhouse fits. Since Story 39.14 the value is the supported RANGE rather than one minor, because the wheelhouse now carries a wheel set per supported minor; the range is read from the wheelhouse manifest, never written out a second time. The injected `ma-agents` instruction block tells the coding tool to set both:

```bash
UV_CONFIG_FILE=<project-root>/.ma-agents/uv.toml
UV_PYTHON='>=3.11,<3.14'
```

For global scope, the installer writes the same keys to the uv user configuration file (`~/.config/uv/uv.toml` on Linux and macOS, `%APPDATA%\uv\uv.toml` on Windows).

### Manual install (environment only)

The installer exports these for its own uv calls. Set the same six variables to run skills from a shell without `uv.toml`:

```bash
# Linux
export UV_PYTHON='>=3.11,<3.14'
export UV_PYTHON_PREFERENCE=only-system
export UV_PYTHON_DOWNLOADS=never
export UV_FIND_LINKS="<runtime>/wheelhouse/linux-x64"
export UV_OFFLINE=1
export UV_NO_CACHE=1
export PATH="<runtime>/bin:$PATH"
```

```powershell
# Windows (PowerShell)
$env:UV_PYTHON = "3.11"
$env:UV_PYTHON_PREFERENCE = "only-system"
$env:UV_PYTHON_DOWNLOADS = "never"
$env:UV_FIND_LINKS = "<runtime>\wheelhouse\win-x64"
$env:UV_OFFLINE = "1"
$env:UV_NO_CACHE = "1"
$env:PATH = "<runtime>\bin;$env:PATH"
```

Do not set `UV_PYTHON`. `UV_OFFLINE=1` (or `offline = true`) is required, not optional: without it uv also queries PyPI even when every wheel is in `find-links` (see Troubleshooting).

## Checking an installation

Run from the project root, with the environment or `UV_CONFIG_FILE` set. Each command exits 0 offline:

```bash
uv run --no-cache _bmad/scripts/render_skill.py --project-root "$PWD" --skill "$PWD/.claude/skills/bmad-build"
uv run --no-cache _bmad/scripts/render_skill.py --project-root "$PWD" --skill "$PWD/.claude/skills/bmad-agent-po"
uv run --no-cache _bmad/scripts/resolve_config.py --project-root "$PWD" --key core.output_folder
uv run --no-cache _bmad/scripts/resolve_customization.py --skill "$PWD/.claude/skills/bmad-build" --project-root "$PWD" --key workflow
uv run --no-cache _bmad/method/scripts/tickets.py --project-root "$PWD" status <initiative-folder>
uv run --no-cache .claude/skills/bmad/scripts/setup.py --project-root "$PWD" --skill "$PWD/.claude/skills/bmad" --root "$PWD/.claude/skills" --status
```

Expected first lines: `Installed 2 packages in …ms` then `# Build New Preview Workflow` (bmad-build) or `# Sofia — Product Owner` (bmad-agent-po); a JSON object for `resolve_config.py`, `resolve_customization.py` and `setup.py --status`; `Installed 1 package in …ms` then a JSON object with `"tickets"` for `tickets.py`. Offline, `setup.py --status` reports every module `could-not-check` (`Temporary failure in name resolution`) with `"current": true`; that is expected.

Each activation takes about 1–2.5 s (container on a Windows bind mount: median 1.9 s; Windows host: 1.0 s; container-local disk: 0.8 s), because every `--no-cache` run builds its environment from the wheelhouse.

## Troubleshooting

| Symptom (exit code) | Cause | Fix |
|---|---|---|
| `error: No solution found when resolving script dependencies` / `cause: Because jinja2 was not found in the cache and you require jinja2>=3.1, …` / `hint: Packages were unavailable because the network was disabled.` (1) | No wheelhouse: `UV_FIND_LINKS` (or `find-links`) is not set, or it points to an empty folder. A warm uv cache does not help: `--no-cache` ignores it. The same message names `pyyaml` for `tickets.py`. | Set `UV_FIND_LINKS` / `find-links` to `<runtime>/wheelhouse/<platform>`, and check that the folder holds the wheels listed in `wheelhouse-manifest.json`. |
| ``error: Failed to read `--find-links` directory: <path>`` / `cause: No such file or directory (os error 2)` (2) | `find-links` names a folder that does not exist (runtime not copied, or moved). | Copy the runtime again or correct the path. |
| `error: No interpreter found for Python >=3.11 in virtual environments or managed installations` / `hint: A managed Python download is available for Python >=3.11, but Python downloads are set to 'never'` (2) | **This machine has no supported Python.** Since Story 39.11 ma-agents does not ship one. uv does not try to download, by design. | Install Python 3.11, 3.12 or 3.13 — any one of them since Story 39.14, because the wheelhouse carries a wheel set for each. Confirm with `<runtime>/bin/uv python find '>=3.11,<3.14'`. |
| `error: Failed to parse: …uv.toml` / `unknown field 'python-install-dir'` (2) | `python-install-dir` written to `uv.toml`; uv has no such key. | Remove it. Nothing should write one: there is no managed interpreter since Story 39.11. |
| `error: Request failed after 3 retries in 8.8s` / `cause: Failed to fetch: https://pypi.org/simple/jinja2/` / `… dns error` (2, after about 9 s) | `UV_OFFLINE` / `offline = true` missing: uv also queries the index, even with every wheel in `find-links`. On a network that stalls instead of refusing, this can take longer. | Set `UV_OFFLINE=1` (or `offline = true`). |
| `bmad-toolsmith` `count_tokens.py` returns `"method": "fallback"` | `tiktoken` is installed from the wheelhouse but downloads its `cl100k_base` encoding file at first use, which fails offline; the script falls back to `len(text) // 4`. | See [Known limitations](#known-limitations): seed `TIKTOKEN_CACHE_DIR`, or accept estimated counts. |
| `setup.py --status` shows `could-not-check` for every module | The update check fetches `bmod.toml` from GitHub with a 10 s timeout per module. | Expected offline. |

## Known limitations

These are recorded here and in `bundle/manifest.json` (`runtime.limitations`) so that an air-gapped acceptance run reads them as known items rather than discovering them as failures.

### `tiktoken` downloads its encoding at first use

`tiktoken` is pulled in by the **`bmad-toolsmith`** skill (`count_tokens.py`, `prepass.py`). The wheelhouse carries the `tiktoken` **wheel**, so the package installs offline — but the wheel does not contain the BPE encoding data. On first use `tiktoken` fetches `cl100k_base` over the network, and on an air-gapped machine that fetch fails.

What happens then is a degradation, not a crash: `count_tokens.py` falls back to `len(text) // 4`, so token counts become estimates and every other skill is unaffected.

To get exact counts offline, seed the cache **while online** and point the activation environment at it:

```bash
# online, once
TIKTOKEN_CACHE_DIR=/path/to/tiktoken-cache uv run --no-cache <any script that imports tiktoken>

# offline, in the activation environment
TIKTOKEN_CACHE_DIR=/path/to/tiktoken-cache
```

Shipping that cache inside the bundle is deliberately **not** done here: the encoding files are not published as a versioned, hash-addressable artefact the way uv, CPython and the wheels are, so bundling them would put something unverifiable next to things the manifest can verify. Closing this properly is its own piece of work, not part of Story 39.1.

The minor-version link uv creates in `<runtime>/python` (`cpython-3.11-linux-x86_64-gnu`, a junction on Windows) points to the absolute path the runtime was built at. After the runtime is copied elsewhere the link dangles; uv still finds the versioned folder and every command above exits 0 (checked on linux-x64 with the runtime copied to a new path and the original path absent).

## Regenerating the wheelhouse

When `bmadRef.core` (or `ma-bmad-extensions`) changes, rebuild the wheelhouse from the new snapshot. This needs network access (PyPI, or the index named by `UV_INDEX_URL` / `PIP_INDEX_URL`) and uv on the build machine:

```bash
npm run build:wheelhouse -- --snapshot <BMAD-METHOD checkout at bmadRef.core> \
    [--extra-skills <ma-bmad-extensions checkout>] \
    --out <runtime> [--platform linux-x64] [--platform win-x64] \
    --require jinja2 --require pyyaml
```

`scripts/build-wheelhouse.py` reads the PEP 723 header of every `skills/**/scripts/**/*.py` (paths with a `tests` segment excluded: upstream unit tests declare `pytest` and never run in an activation), resolves the union **once per supported minor** per platform with `uv pip compile --only-binary :all:`, downloads one wheel per pin per minor with `pip download --no-deps --only-binary :all: --python-version <minor> --abi cp3XX --abi abi3 --abi none` into one flat per-platform folder, writes `<runtime>/wheelhouse/wheelhouse-manifest.json` and verifies every wheel's SHA-256. A dependency with no wheel for a platform fails the build (exit 3) and names the package and the platform. To re-check a wheelhouse later, offline:

```bash
python scripts/build-wheelhouse.py --verify <runtime>/wheelhouse
```

Compare the manifest's `dependencies` with the previous one; a new dependency is a new wheel to ship. `test/wheelhouse-coverage.test.js` checks that every declared dependency has a wheel for every platform (point it at a snapshot and manifest with `MA_WHEELHOUSE_SNAPSHOT` and `MA_WHEELHOUSE_MANIFEST`).

Pins can differ per platform: at `e734d3a` and at `v7.2.0`, `tiktoken` resolves to 0.11.0 on linux-x64 (the newest release with a `manylinux_2_17` wheel) and to 0.14.0 on win-x64.

## Alternative: an on-prem package index

Instead of a wheelhouse, uv can read an internal index that mirrors the pinned packages: set `UV_INDEX_URL=<internal index>` (or `UV_DEFAULT_INDEX`) and leave `UV_OFFLINE` unset, or keep `UV_OFFLINE=1` with `UV_FIND_LINKS` and add `UV_NO_INDEX=1` to forbid any index. ma-agents does not build or test this setup.
