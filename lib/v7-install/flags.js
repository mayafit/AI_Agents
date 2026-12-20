'use strict';
/**
 * The `--yes` producer of the answer model (Story 39.2 AC1, FR298).
 *
 * FR298 requires an interactive install and a `--yes` install with equal
 * answers to produce the same result. That is made true by construction: this
 * module and `wizard.js` are the ONLY two producers, both return the canonical
 * object `answers.normalizeAnswers()` defines, and the install sequence reads
 * nothing else. Neither producer may read a flag of its own, and the sequence
 * may not ask a question — the moment either happens, the two paths start
 * drifting one question at a time and the parity test can no longer see it.
 *
 * Parsing is strict for the same reason the `--answers` file is: an installer
 * that guesses at its own input writes a project the user did not ask for, and
 * it runs where there is no network to repair it from.
 */

const path = require('path');

const { normalizeAnswers, readAnswersFile } = require('./answers');

/** Every flag the installer accepts, with how many values it takes. */
const FLAGS = Object.freeze({
  '--yes': 0,
  '--no-inject': 0,
  '--scope': 1,
  '--tools': 1,
  '--modules': 1,
  '--answers': 1,
  '--source': 1, // repeatable
  '--bundle': 1,
});

/** `-y` is the only short form; the rest are spelled out. */
const ALIASES = Object.freeze({ '-y': '--yes' });

function splitList(value, flag) {
  const items = String(value).split(',').map((s) => s.trim()).filter((s) => s !== '');
  if (!items.length) throw new Error(`${flag} was given an empty list`);
  return items;
}

/**
 * Parse an argv tail into `{ answers, yes, bundleDir }`.
 *
 * `--bundle` and `--yes` are not part of the answer model: the first says where
 * to install FROM and the second says who answers the questions, and neither
 * changes what gets installed. Keeping them out is what lets the parity test
 * compare two trees rather than two argument lists.
 */
function parseInstallFlags(argv = [], { cwd = process.cwd() } = {}) {
  const raw = { sources: [] };
  let yes = false;
  let bundleDir = null;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const flag = ALIASES[token] || token;
    if (!Object.prototype.hasOwnProperty.call(FLAGS, flag)) {
      if (/^-/.test(token)) {
        throw new Error(`unknown flag ${token}; expected one of ${Object.keys(FLAGS).sort().join(', ')}`);
      }
      throw new Error(`unexpected argument ${JSON.stringify(token)}; this command takes flags only`);
    }
    if (FLAGS[flag] === 0) {
      if (flag === '--yes') yes = true;
      if (flag === '--no-inject') raw.inject = false;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || /^--/.test(value)) {
      throw new Error(`${flag} needs a value`);
    }
    switch (flag) {
      case '--scope': raw.scope = value; break;
      case '--tools': raw.tools = splitList(value, flag); break;
      case '--modules': raw.modules = splitList(value, flag); break;
      case '--source': raw.sources.push(value); break;
      case '--bundle': bundleDir = path.resolve(cwd, value); break;
      case '--answers': raw.moduleAnswers = readAnswersFile(path.resolve(cwd, value)); break;
      default: throw new Error(`unhandled flag ${flag}`);
    }
  }

  // `--modules` given means exactly that set (plus the always-installed two);
  // absent means the default selection. The distinction has to survive here,
  // because normalizeAnswers cannot tell "none given" from "none wanted".
  //
  // `supplied` is how it survives (Story 39.17). It carries ONLY what the argv
  // actually said; `answers` carries that plus every default. The two are not
  // interchangeable and the choice between them is load-bearing:
  //
  //   - `runInstall` wants `answers`. It reads one canonical object and must
  //     never see an absent field.
  //   - `runWizard` wants `supplied`. It skips any question the preset already
  //     answers, so handing it `answers` tells it every question is already
  //     answered and it asks none of them.
  //
  // Handing the wizard `answers` is exactly what shipped through `4.0.0-beta.4`:
  // scope and modules were unreachable in every interactive install, because
  // `scope` defaults to a truthy 'project' and `modules` to a non-empty
  // DEFAULT_MODULES. `tools` survived only because its default, `[]`, has a
  // falsy length. The comment above named this hazard three releases before
  // anything prevented it.
  const answers = normalizeAnswers({ ...raw, bundleDir });
  return { answers, supplied: { ...raw, bundleDir }, yes, bundleDir };
}

module.exports = { FLAGS, ALIASES, parseInstallFlags };
