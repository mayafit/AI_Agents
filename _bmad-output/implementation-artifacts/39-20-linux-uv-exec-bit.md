# Story 39.20 — the bundled uv has to be runnable

**Status:** done
**Epic:** 39 — ma-agents 4.x (the v7 line)
**Raised by:** a customer install report, 2026-12-26

## The report

A Linux box with Python 3.12.3 on PATH, running `npx ma-agents@beta` (beta.8):

```
bundle verified: 2033 files
Python 3.11, 3.12 or 3.13 is required and was not found; nothing was written.
ma-agents 4.x does not ship an interpreter: an npm package cannot carry the
symbolic links a CPython installation contains. It ships uv and the wheels.
uv said: uv could not run: spawnSync /home/user/.cache/npm/_npx/2b903a34962961fe/
  node_modules/ma-agents/bundle/runtime/linux-x64/bin/uv EACCES
Install any one of Python 3.11, 3.12 or 3.13 ...
```

The user also reported that it did not recognise their existing 3.x install.

## Root cause

**One defect, three symptoms.**

`bundle/runtime/linux-x64/bin/uv` shipped **mode 0644**. Confirmed on the
release machine's own build:

```
-rw-r--r--  bundle/runtime/linux-x64/bin/uv
-rwxr-xr-x  bundle/runtime/win-x64/bin/uv.exe
```

Windows has no POSIX permission bits. A `bundle build` run there writes the
Linux binary without one, `npm pack` records 0644, and every Linux install
from that tarball fails the moment it tries to execute uv. **beta.4 through
beta.8 were all packed on the Windows release machine**, so all of them ship
this way.

CI never caught it because CI builds its bundle on Linux, where the bit
survives. The release machine is the only one that produces a broken bundle,
and it is the only one that publishes.

Symptom 2 — the misleading message. `findPython` returns `found: false` for
both "uv could not be executed" and "uv ran and found no interpreter", and
step 1a reported both as the second. A user with Python 3.12.3 was told to
install Python 3.12.

Symptom 3 — "it doesn't see my 3.x install". Not a separate defect. The Python
check is step **1a** and the 3.x upgrade is step **1b**; the run aborted
before legacy detection was ever reached. Correct behaviour (nothing should be
written when the runtime is unusable), but it made one defect read as two.

## What changed

**`lib/v7-install/runtime.js`** — `ensureExecutable(file)` and
`ensureRuntimeExecutables(runtimeDir)`. Sets the bit rather than preserving
it: the old copy step used `if (mode & 0o111) chmod(...)`, which carries an
executable bit across and cannot create one, and the source never had one.
Execute is mirrored from read, so 0644 → 0755 and a private 0600 → 0700 —
the fixup never widens who can read the file. A failure (read-only tree)
returns false rather than throwing; the caller's own error is the better
report.

**`lib/v7-install/sequence.js`** — called at step 1a **before** `findPython`.
This is the half that matters: step 1a runs the uv still inside the bundle,
and step 2's copy has not happened yet, so fixing only the copy would have
left the reported failure exactly as it was. Plus a separate error branch for
`could not run`, naming it as a fault in the package, not the machine.

**`scripts/publish-npm.js`** — `execBitBlockers()` refuses to publish a bundle
whose POSIX runtime binaries are not executable.

**`test/runtime-exec-bit.test.js`** — 13 cases, in the chain. The seven that
matter are POSIX-only and skip on Windows; the Linux CI leg runs them.

Fixing it in the installer rather than only in the build is deliberate: it
makes the product correct no matter how the tarball was produced, and it costs
one `chmod` per binary.

## Verification

Windows, local: 6 passed, 7 skipped. The skipped cases are the fix itself.
Linux, CI: all 13 run — see the PR.

`install-runtime`, `install-flow-parity`, `install-add-sequence`,
`package-publish-tag`, `install-required-config` all exit 0.

## Known gap

`execBitBlockers` cannot run on Windows — `fs.statSync` reports no executable
bit for any file there, so the check would refuse every publish. It returns
`[]` on win32. **The release machine is therefore the one machine the guard
cannot protect**, which is precisely where the defect came from. The installer
fix covers it; the durable answer is to pack releases on Linux, which is worth
its own story.

## Found while verifying

`scripts/build-atlas.js --check` reports a false "not what this source builds"
when `node_modules` is reached through a junction or symlink: esbuild records
the resolved path, so the bundle embeds `../OtherWorktree/node_modules/lunr/
lunr.js` instead of `node_modules/lunr/lunr.js` (1,520 bytes of difference,
242 changed lines, all of them paths). It fails closed, so it is a nuisance
rather than a hazard — but junctioned `node_modules` is the normal way
worktrees are set up in this repo, so anyone running the Story 39.13 guard
locally will hit it. Not fixed here.
