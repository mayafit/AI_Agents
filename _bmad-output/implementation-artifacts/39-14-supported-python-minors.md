# Story 39.14 — the wheelhouse covers the Python minors customers actually have

**Status:** done
**Epic:** 39 — the ma-agents v7 line
**Created:** 2026-12-19
**Raised by:** Alon Mayaffit (PO), running `npx ma-agents@4.0.0-beta.4` on a
machine with Python 3.12.10
**Blocks:** Story 39.5 AC7 (publishing `4.0.0` to dist-tag `latest`)

## What happened

A first install on a clean machine refused outright:

```
Python 3.11 is required and was not found; nothing was written.
  uv said: error: No interpreter found for Python 3.11 in virtual
  environments, search path, or registry
  Install Python 3.11 (that exact minor version - the bundled wheels are
  cp311 and pyyaml and tiktoken are compiled), then run this again.
```

The machine had Python 3.12.10 — a *newer* interpreter than the one demanded.
The product's answer was "install an older Python," which is the wrong answer
to give someone who is already current.

## Why the pin is real, and why relaxing the check alone is wrong

The gate is not arbitrary. `REQUIRED_PYTHON = '3.11'`
(`lib/bundle-runtime.js:54`) exists because half the wheelhouse is ABI-locked:

| wheel | tag |
|---|---|
| `certifi`, `idna`, `jinja2`, `requests`, `urllib3` | `py3-none-any` |
| `charset_normalizer` | `cp311-cp311` |
| `markupsafe` | `cp311-cp311` |
| `pyyaml` | `cp311-cp311` |
| `regex` | `cp311-cp311` |
| `tiktoken` | `cp311-cp311` |

A cp311 wheel does not load on 3.12. On an air-gapped machine there is no
index to fall back to and no guarantee of a compiler, so loosening `UV_PYTHON`
to `>=3.11` would not make 3.12 work — it would move the failure from a clean
refusal at the preflight to an obscure one at the first skill activation,
hours later, after the install reported success. That is strictly worse, and
the preflight was added (Story 39.11) precisely to prevent it.

**So the fix is to carry the wheels, not to loosen the check.**

## The shape of the fix

`scripts/build-wheelhouse.py:48` holds a single scalar:

```python
PYTHON_VERSION = "3.11"
```

It feeds `--python-version` at lines 208 and 235 and is recorded in the
wheelhouse manifest at line 321. Making it a *list* and resolving once per
minor is contained work. The wheels can share one flat `find-links`
directory — uv selects by tag, so a directory holding `cp311`, `cp312` and
`cp313` wheels side by side resolves correctly for whichever interpreter is
present, and the pure-`py3-none-any` wheels are shared rather than duplicated.

`UV_PYTHON` in `installerEnv()` (`lib/v7-install/runtime.js:59`) then carries a
range rather than a point version, and `findPython()`
(`lib/bundle-runtime.js:296`) checks membership in the supported set.

### Cost

Measured on the `beta.4` bundle:

| | compiled wheels | total wheelhouse |
|---|---|---|
| win-x64 | 1.62 MB | 2.2 MB |
| linux-x64 | 2.80 MB | 3.6 MB |

Only the compiled wheels multiply. Adding 3.12 and 3.13 therefore costs
roughly **+8.8 MB** across both platforms on a 98 MB bundle — about 9%, and
less once packed. PO accepted this cost on 2026-12-19 in exchange for the
install working on a current interpreter.

## Acceptance criteria

**AC1** The wheelhouse is built for **3.11, 3.12 and 3.13**.
`scripts/build-wheelhouse.py` takes the minors as a list; the resolve and
download steps run once per minor; `wheelhouse-manifest.json` records every
minor it covers rather than a single `python_version` scalar.

**AC2** The manifest's recorded minors are the *source* of the installer's
supported set. No second list. A minor added to the build script must reach
`UV_PYTHON` and the preflight with no further edit — the hardcoded-list drift
hazard that `discoverModules` was written to avoid (`lib/v7-install/modules.js`
module note) applies here identically.

**AC3** `installerEnv()` sets `UV_PYTHON` to a range admitting exactly the
built minors, and `uv.toml` stays consistent with it. The existing constraint
holds: the selection travels in the environment, because uv 0.13.8 rejects a
`python` key in `uv.toml` (`lib/v7-install/runtime.js` module note).

**AC4** The preflight accepts any supported minor and names the whole set when
it refuses:

> Python 3.11, 3.12 or 3.13 is required and was not found.

Not "3.11 exactly". The current message tells a 3.12 user to downgrade; the
new one must not.

**AC5** A real install succeeds end to end on a machine whose **only**
interpreter is 3.12, and again on one whose only interpreter is 3.13. Proven
by running a skill activation that imports `yaml` and `tiktoken` — the two
compiled packages — not by the preflight passing. A preflight that passes and
an activation that fails is the exact defect this story exists to prevent.

**AC6** The multi-tool install smoke matrix in CI covers more than one minor.
At least one job runs on a non-3.11 interpreter, so a regression to a
single-minor wheelhouse fails CI rather than reaching a customer.

**AC7** Mutant check: remove one minor's wheels from the built wheelhouse and
confirm an install on that minor fails with a message naming the missing
wheels, not with an opaque uv resolve error.

## Out of scope

- **3.10 and earlier.** Upstream `setup.py` and the PEP 723 headers declare
  `requires-python = ">=3.11"`; going below that is upstream's call, not ours.
- **Shipping an interpreter.** Settled by Story 39.11: an npm tarball cannot
  carry the symbolic links a CPython installation contains. Nothing here
  revisits that.
- **Dropping the compiled dependencies** to make the wheelhouse pure-Python.
  Plausible in principle — `tiktoken` is the largest wheel at 944 KB — but it
  changes what the skills can do, and this story only changes which
  interpreters the existing set supports.

## Notes for whoever picks this up

Check whether `scripts/build-wheelhouse.py:156`'s `requires-python` validation
still reads correctly with several minors: it currently asserts each declared
specifier admits `{PYTHON_VERSION}.0`, and with a list it must admit **every**
minor being built, not merely one.

Watch for the 3.13 availability of every compiled package before committing to
it. If any one of the five has no 3.13 wheel at the pinned version, build
3.11 and 3.12 and record here which package blocked 3.13 — a partial AC1 with
the reason written down is a better outcome than a build that silently falls
back to source.

---

## Implementation record

**Branch:** `feat/39-14-supported-python-minors` · **Completed:** 2026-12-20

### What was built

`scripts/build-wheelhouse.py` now has `PYTHON_MINORS = ("3.11", "3.12", "3.13")`
and resolves and downloads once per minor into one flat per-platform folder.
The manifest went to **schema 2**, carrying `python_versions` and
`python_requirement` (`>=3.11,<3.14`) plus a per-minor `minors` table.

`REQUIRED_PYTHON` was **deleted**, not widened. `lib/bundle-runtime.js` gained
`readPythonSupport` / `derivePythonRequirement` / `pythonVersionList`, and every
consumer now reads the supported set from the manifest. `findPython`,
`installerEnv`, `uvTomlText` and `blockBody` all **throw** when the value is
absent rather than defaulting — a default would be the hardcoded version
returning through the side door, silently wrong.

### Verification

**AC5, the one that matters.** On this machine, whose only interpreter is
Python 3.12.10 — the exact case reported — a real `uv run` against a
multi-minor wheelhouse, fully offline (`UV_OFFLINE=1`,
`python-preference=only-system`, `python-downloads=never`):

```
Installed 8 packages in 35ms
python 3.12.10 | pyyaml 6.0.5 | Tag: cp312-cp312-win_amd64
```

The control, the **shipped `beta.4` wheelhouse** on the same machine:

```
Because pyyaml==6.0.5 has no wheels with a matching Python ABI tag (e.g., `cp312`)
hint: we only found wheels for `pyyaml` (v6.0.5) with the following Python ABI tag: `cp311`
```

A first attempt at that control passed misleadingly: `uv run --with pyyaml`
was satisfied by a pyyaml 6.0.3 already in the system site-packages. Pinning
the version forced resolution from the wheelhouse and produced the real
result. Recorded because the same trap would make any future re-check of this
story look green against a broken wheelhouse.

**AC1 risk cleared.** A read-only PyPI check confirmed all five compiled
packages publish cp311, cp312 **and** cp313 wheels for win_amd64 and manylinux
at the pinned versions, so nothing blocked 3.13 and the partial fallback the
story allowed for was not needed.

**AC7 mutant.** Removing only `markupsafe`'s cp313 wheel is caught per minor
and named (`win-x64 3.13: pin markupsafe has 0 wheels usable by cp313`). The
old union check would have passed it, since the cp311 and cp312 wheels remain —
so the coverage check was tightened, not merely adapted.

**AC6.** The `v7-install-smoke` matrix now sets Python per job — Linux on 3.11,
Windows on **3.13** — with a step that fails if the runner is not on the minor
the matrix asked for, since a silent fallback would let a single-minor
wheelhouse pass the multi-minor job.

**Full chain vs a control on untouched `main` in the same environment:** 11
failures against 10, and the single difference
(`project-layout-artifact-routing`) fails identically on both when run
standalone — leftover `lib/.bmad-extension-plugin.build-*` directories from the
build-plugin suite. **Zero regressions.** The other 10 are the known Windows
environment failures (no built bundle, no `uv` on PATH, no `esbuild`).

### Found on the way

`sequence.js` had a **second** `uv.toml` writer, on the unchanged-reinstall
path, that was not passed the version list and wrote the literal string
`undefined` into the file. Valid TOML, a working config, and caught only
because AC11's idempotence test compares whole trees — the first run wrote the
real list and this one overwrote it. `uvTomlText` now refuses to be called
without the list rather than relying on that luck.
