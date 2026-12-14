# Story 39.11 — Python 3.11 becomes a customer prerequisite; the bundle stops vendoring CPython

**Status:** review
**Epic:** 39 (the 4.x npm package — thin offline installer)
**Wave:** 6
**Blocked on:** nothing
**FR:** FR282 (**amended by this story**), FR281, FR297, FR298, FR299. **NFR:** NFR84.
**PO decision:** Alon Mayaffit, 2026-12-14 — "the customer provides Python 3.11".

---

## Why this story exists

`ma-agents@4.0.0-beta.2` was published on dist-tag `beta` on 2026-12-14 and **cannot
install**. `v7 install` refuses at bundle verification:

```
bundle verification failed: ma-bmad-extensions/.gitignore: recorded in manifest.json
but missing from the bundle
  and 1049 more problem(s); nothing has been written
```

**Cause.** npm removes two classes of file when it packs a tarball, and neither
behaviour is configurable:

1. **Symbolic links are stripped.** A symlink inside a tarball can point outside
   the package, so npm refuses to carry them. The bundled CPython contains
   **1,049** of them (`bin/python3 -> python3.11` and so on).
2. **`.gitignore` is always excluded**, because npm uses those files for its own
   packaging rules. The bundled extension tree ships one.

1,049 + 1 = the 1,050 problems the verifier reports. The installer behaved
correctly: it refused and wrote nothing.

**Why nothing caught it.** Every CI job builds the bundle locally and verifies it
**in place**; none installs from a packed tarball. Story 39.4 came closest — it
packed a real tarball, installed it and ran `--help`, `list`, `install` and
`v7 status` — but `v7 status` does not verify the bundle. **`v7 install` is the
only command that calls `requireVerifiedBundle`, and it was never run from a
packed tarball.** One command short.

This also means **Story 39.5's gate would have shipped a broken `4.0.0` to
`latest`** unless it installs from the published artefact rather than the repo
tree. AC6 closes that.

## The decision

All 1,049 symlinks are inside `python/`. uv has none. The wheelhouse has none.

| `runtime/<platform>/` | size | symlinks |
|---|---|---|
| `bin/` — uv | 37 MB | 0 |
| `python/` — CPython 3.11.18 | 154 MB | **1049** |
| `wheelhouse/` — 10 wheels | 3.6 MB | 0 |

So the PO's decision is to **stop vendoring the interpreter**. The customer
installs Python 3.11; ma-agents ships uv and the wheelhouse, which are the parts
that cannot be obtained on a disconnected machine. The packaging defect
disappears outright rather than being worked around, and the package drops from
~146 MB to roughly 40 MB.

**What this costs, stated plainly.** The 4.x line stops being installable with
Node alone. The wheelhouse carries `cp311` wheels — `pyyaml` and `tiktoken` have
compiled C extensions — so the prerequisite is **Python 3.11 specifically**, not
"Python 3". RHEL 8 ships 3.6 and RHEL 9 ships 3.9, so for many on-prem targets
this becomes "IT provides a Python 3.11 package", and on an air-gapped site that
can be slow. The PO accepted this trade on 2026-12-14.

**What upstream does:** nothing. The bundled `bmad-method` tree contains only
`skills/` — no installer, no runtime provisioning, no prerequisite documentation.
Upstream BMAD v7 assumes uv is present and can reach the network to fetch an
interpreter and the wheels on first run. The air-gapped story is entirely
ma-agents'. This story narrows our addition to the part upstream genuinely
cannot do offline.

## Acceptance criteria

**AC1 — the bundle carries no interpreter.** `acquireRuntime` acquires `uv` only.
`runtime/<platform>/` holds `bin/` and `wheelhouse/` and nothing else. The build
still resolves the wheelhouse with the bundled uv, which obtains a build-time
interpreter from the network on the build machine — that is a maintainer
dependency, not a customer one. The manifest records uv alone. `checkHostInterpreter`
and the CPython pins go, including their SHA-256 entries.
PASS: a built bundle contains zero files under any `python/` directory.

**AC2 — the bundle contains nothing npm will strip.** A test asserts, over a
built bundle, that it holds **zero symbolic links** and **zero files npm
excludes** (`.gitignore`, `.npmignore`, `.npmrc`). The extension tree's
`.gitignore` is handled at bundle-build time, and Story 39.1's rule that the
bundled tree is byte-identical to `git archive <tag>` is re-read in the light of
that: if the two cannot both hold, this story records which gives way and why,
and does not quietly break either.
PASS: both counts are zero, and each has a mutant that reddens it.

**AC3 — the installer refuses early and clearly without Python 3.11.** Before
anything is written, the install locates a Python 3.11 through the bundled uv.
If it finds none it exits non-zero naming the version it needs, where it looked,
and what to install — and **writes nothing**. The check runs on both platforms.
PASS: a run on a machine with no 3.11 produces that message and an unchanged
project tree; a run with 3.11 proceeds.

**AC4 — the uv configuration selects the customer's interpreter.**
`python-preference` becomes `only-system` in both `installerEnv` and
`uvTomlText`; `UV_PYTHON_INSTALL_DIR` is dropped, there being no managed
interpreter to point at; `python-downloads = "never"`, `offline`, `no-cache` and
`find-links` are unchanged — the machine is still disconnected. The injected
`ma-agents` block (FR301) is updated to match.
PASS: an offline skill activation runs `render_skill.py` against a system 3.11.

**AC5 — the documentation states the prerequisite.** `docs/INSTALL.md`,
`docs/on-prem-runtime.md`, `README.md` and `CHANGELOG.md` say Python 3.11 is
required, say it is 3.11 specifically and why (the `cp311` wheels), and give the
check command. The 4.x known-limitations lists stay in parity (the Epic 36 gate
asserts it).

**AC6 — the test that would have caught this.** A CI test packs the real tarball,
extracts it, and runs **`v7 install`** from the extracted package into a scratch
project — the step Story 39.4 missed. It runs on Linux, where the symlinks were.
A mutant that reintroduces a symlink into the bundle must redden it.
PASS: the test fails against a bundle built the old way and passes against the
new one.

**AC7 — FR282 is amended in the PRD.** FR282 currently reads "The bundle ships
`uv`, a Python 3.11 interpreter and a wheelhouse". It is amended in place (the
PRD is the one document that updates in place) to state that the bundle ships uv
and the wheelhouse, that Python 3.11 is a documented prerequisite, and that the
installer verifies it before writing. The changelog entry records the PO
decision and its date. No epic or completed story is edited.

**AC8 — `4.0.0-beta.3` is published on dist-tag `beta`** and installs from the
registry on a clean linux-x64 machine with Python 3.11 and no network beyond
npm. `4.0.0-beta.2` stays deprecated.
PASS: the registry state recorded, and the install run end to end from the
published artefact — not from the repo.

## Out of scope

- **Shipping one platform's runtime instead of two.** That is the remaining
  size lever and it is a separate change.
- **A downloadable runtime pack** for sites that cannot obtain Python 3.11. The
  PO chose the prerequisite without that escape hatch; if a site needs it, it is
  a new story.
- **Story 39.5's own AC wording** on installing from the registry. AC6 closes the
  test gap; whether 39.5's text also needs amending is 39.5's to decide.
- The `glob@11.1.0` deprecation warning — a transitive dependency of
  `bmad-method@6.9.0`, cosmetic, and removed when the 3.x installer goes at the
  39.5 cutover.
