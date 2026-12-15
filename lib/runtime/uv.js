'use strict';
/**
 * The single uv execution site (Story 36.3, FR304, Decision P5-11.6).
 *
 * This module is the ONLY place installer JavaScript starts uv. Every call is
 * `uv` + `run --no-cache` + the caller's argv array, spawned without a shell:
 * `--no-cache` makes uv ignore any cache, so offline the bundled wheelhouse is
 * the only package source, and an argv array keeps paths and answers out of
 * shell parsing. `test/uv-transition-resilience.test.js` fails on any other uv
 * execution site under lib/, scripts/ and bin/, and on a spawn here that drops
 * `--no-cache`.
 *
 * The P5-11.6 environment (UV_PYTHON_PREFERENCE, UV_PYTHON_DOWNLOADS,
 * UV_FIND_LINKS, UV_OFFLINE, UV_NO_CACHE) is passed by the install flow
 * (Story 39.2) through `options.env`.
 *
 * There is a SECOND entry point, `runUvQuery`, for uv subcommands that are not
 * a `run` - today only `uv python find`, which Story 39.11's preflight uses to
 * locate the interpreter the customer provides. It exists because `run
 * --no-cache` is not a prefix that can be bent around a query: `uv` `run
 * --no-cache python find 3.11` tells uv to EXECUTE an interpreter on a script
 * named `find`, which is what shipped briefly and failed in CI with
 * "can't open file 'find'". The allowed heads are ENUMERATED, not opened up,
 * so this stays one execution site with a known set of invocations rather than
 * a general "run any uv" escape hatch.
 */

const childProcess = require('child_process');

/** The fixed head of every uv argv. */
const UV_RUN_HEAD = Object.freeze(['run', '--no-cache']);

/**
 * uv subcommands callable through `runUvQuery`. Read-only queries ONLY: each
 * must answer a question without installing, downloading or mutating anything,
 * since none of them carry `--no-cache` and offline guarantees rest on the
 * environment alone.
 */
const UV_QUERY_HEADS = Object.freeze([Object.freeze(['python', 'find'])]);

/** The full argv uv receives for `argv` (exported for tests and diagnostics). */
function uvArgv(argv) {
  if (!Array.isArray(argv) || argv.length === 0 || argv.some((a) => typeof a !== 'string')) {
    throw new TypeError('runUv: argv must be a non-empty array of strings');
  }
  return [...UV_RUN_HEAD, ...argv];
}

/**
 * Run `uv` `run --no-cache <argv...>` synchronously.
 *
 * @param {string[]} argv  script and its arguments, e.g. [setupPy, '--project-root', root]
 * @param {object} [options]
 * @param {string} [options.uv='uv']   uv executable (the bundled runtime's binary)
 * @param {string} [options.cwd]
 * @param {object} [options.env]      merged over process.env
 * @param {Array|string} [options.stdio]
 * @param {Function} [options.spawnSync]  injection point for tests
 * @returns {{ status: number|null, stdout: string, stderr: string, error?: Error }}
 */
function runUv(argv, options = {}) {
  uvArgv(argv); // validates
  const spawn = options.spawnSync || childProcess.spawnSync;
  const r = spawn(options.uv || 'uv', ['run', '--no-cache', ...argv], {
    cwd: options.cwd,
    env: { ...process.env, ...(options.env || {}) },
    stdio: options.stdio || ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error };
}

/**
 * Run uv with `argv` VERBATIM - no `run --no-cache` head - for one of the
 * enumerated read-only queries in UV_QUERY_HEADS.
 *
 * Same spawn discipline as runUv: argv array, no shell, caller's env merged
 * over process.env.
 *
 * @param {string[]} argv  e.g. ['python', 'find', '3.11']
 * @param {object} [options]  same shape as runUv's
 * @returns {{ status: number|null, stdout: string, stderr: string, error?: Error }}
 */
function runUvQuery(argv, options = {}) {
  if (!Array.isArray(argv) || argv.some((a) => typeof a !== 'string')) {
    throw new TypeError('runUvQuery: argv must be an array of strings');
  }
  const allowed = UV_QUERY_HEADS.some((head) => head.every((part, i) => argv[i] === part));
  if (!allowed) {
    const heads = UV_QUERY_HEADS.map((h) => h.join(' ')).join(', ');
    throw new TypeError(`runUvQuery: ${argv.join(' ')} is not an allowed uv query (${heads})`);
  }
  const spawn = options.spawnSync || childProcess.spawnSync;
  const r = spawn(options.uv || 'uv', [...argv], {
    cwd: options.cwd,
    env: { ...process.env, ...(options.env || {}) },
    stdio: options.stdio || ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error };
}

module.exports = { runUv, runUvQuery, uvArgv, UV_RUN_HEAD, UV_QUERY_HEADS };
