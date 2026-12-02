'use strict';
/**
 * Where a v7 install puts things (Story 39.2, FR298, FR282; Decision P5-11.10).
 *
 * Scope is a PARAMETER of path resolution, never a branch repeated per install
 * step (D3). Every step asks this module where its file goes, so a `project`
 * install and a `global` install run the same code over different paths and
 * cannot drift apart step by step.
 *
 * The one place the two scopes genuinely differ is the uv configuration file:
 * a project install writes its own `uv.toml` inside `.ma-agents/` and points
 * skill activations at it with `UV_CONFIG_FILE`, while a global install writes
 * the same keys to uv's USER configuration file, whose location is uv's to
 * decide and differs per platform.
 */

const os = require('os');
const path = require('path');

const SCOPES = Object.freeze(['project', 'global']);
const DIR = '.ma-agents';

/**
 * uv's user configuration file.
 *
 * uv reads `$XDG_CONFIG_HOME/uv/uv.toml` (falling back to `~/.config`) on Linux
 * and macOS and `%APPDATA%\uv\uv.toml` on Windows. Taken from the environment
 * rather than hardcoded to `~/.config` so a machine that moves either variable
 * is still written to the file uv will actually read.
 */
function uvUserConfigPath({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  if (platform === 'win32') {
    const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return path.join(appData, 'uv', 'uv.toml');
  }
  const base = env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(base, 'uv', 'uv.toml');
}

/**
 * Every path one install writes to.
 *
 * `projectRoot` is where the project-scoped files go and, for a GLOBAL install,
 * is still the directory whose instruction files are injected: the modules are
 * installed for the user, but the `ma-agents` block belongs to the project the
 * user ran the command in (D3).
 */
function resolveScope({ scope = 'project', projectRoot = process.cwd(), home = os.homedir(), platform = process.platform, env = process.env } = {}) {
  if (!SCOPES.includes(scope)) {
    throw new Error(`unknown install scope ${JSON.stringify(scope)}; expected ${SCOPES.join(' or ')}`);
  }
  const root = path.resolve(projectRoot);
  const base = scope === 'global' ? path.join(home, DIR) : path.join(root, DIR);
  return {
    scope,
    projectRoot: root,
    /** `.ma-agents/`, at the project or at the user. */
    base,
    runtimeDir: path.join(base, 'runtime'),
    skillsCliDir: path.join(base, 'skills-cli'),
    installRecord: path.join(base, 'install.json'),
    /** Project: our own uv.toml. Global: uv's user configuration file. */
    uvConfig: scope === 'global'
      ? uvUserConfigPath({ platform, env, home })
      : path.join(base, 'uv.toml'),
    /** True when `uvConfig` is a file uv owns and other tools may also write. */
    uvConfigIsShared: scope === 'global',
  };
}

module.exports = { SCOPES, DIR, resolveScope, uvUserConfigPath };
