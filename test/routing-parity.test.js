#!/usr/bin/env node
/**
 * Routing-parity regression test (F2b).
 *
 * Asserts that the flagship IDE tools (claude-code, copilot, cline — five
 * until Story 39.16 retired roo-code and kilocode) all route ma-agent
 * persona skills to the SAME tree the bmad-method 6.3.0 PluginResolver
 * writes into.
 *
 * The bug this guards against:
 *   Pre-F2b, ma-agents declared copilot's `skillsDir` as
 *   `.github/copilot/skills` while bmad-method 6.3.0 wrote `github-copilot`
 *   plugin skills (including the five `ma-agent-*` personas) into
 *   `.github/skills`. The two writers landed in different trees, so the
 *   personas appeared "missing" for copilot.
 *
 * What this test checks:
 *   1. Every flagship tool's ma-agents `skillsDir` is byte-identical to
 *      the bmad-method `target_dir` resolved from
 *      `node_modules/bmad-method/tools/installer/ide/platform-codes.yaml`
 *      via the agent's `bmadPlatformCode` (defaults to the ma-agents id
 *      when no override is set).
 *   2. The `PERSONA_SKILL_IDS` source-of-truth list contains the five
 *      `ma-agent-*` skill directory names that the smoke verifier checks.
 *   3. Every persona is present under
 *      `lib/bmad-extension/skills/<persona>/SKILL.md` so a clean build
 *      will route all five into every flagship tool's tree.
 *
 * The test does NOT execute a real install — that is the smoke
 * verifier's job (`.github/scripts/multi-tool-smoke-verify.sh`). This is
 * a fast unit-level guard so a future contributor cannot reintroduce
 * the routing-divergence bug by editing `lib/agents.js` in isolation.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const PROJECT_ROOT = path.join(__dirname, '..');
const BMAD_PLATFORM_CODES_YAML = path.join(
  PROJECT_ROOT,
  'node_modules',
  'bmad-method',
  'tools',
  'installer',
  'ide',
  'platform-codes.yaml'
);
const EXTENSION_SKILLS_DIR = path.join(
  PROJECT_ROOT,
  'lib',
  'bmad-extension',
  'skills'
);

// Single source of truth for the four ma-agents persona skill directories.
// MUST stay in sync with `.github/scripts/multi-tool-smoke-verify.sh`'s
// `PERSONAS` array and `lib/bmad.js`'s on-prem prefix mapping.
// Story 30.4 removed `ma-agent-ml` (Demerzel deprecated for new installs,
// FR244-FR247) — the persona no longer ships, so it is no longer a routing
// target either.
const PERSONA_SKILL_IDS = Object.freeze([
  'ma-agent-cyber',
  'ma-agent-devops',
  'ma-agent-sre',
  'ma-agent-sqa',
]);

// Flagship tools — the matrix that the multi-tool-smoke workflow runs.
// MUST stay in sync with `.github/workflows/multi-tool-smoke.yml`'s
// matrix.tool list. A new entry here without a matrix entry (or vice
// versa) means the safety net has a hole.
// Story 39.16 retired `roo-code` and `kilocode`; five became three, here and
// in the workflow matrix together (test 4.2 below fails if they drift apart).
const FLAGSHIP_TOOL_IDS = Object.freeze([
  'claude-code',
  'copilot',
  'cline',
]);

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  \u2713 ${name}`);
    passed++;
  } catch (err) {
    console.error(`  \u2717 ${name}: ${err.message}`);
    failed++;
  }
}

const {
  getAgent,
  getBmadPlatformCode,
  PLATFORM_PATH_DIVERGENCES,
} = require('../lib/agents');
// Seed list the on-prem/deployed-skill patchers start from (lib/bmad.js). Test
// 5.4 keeps it in step with the IDE registry for EVERY tool, not just flagships.
const { TOOL_SKILL_DIRS } = require('../lib/bmad');

// Load bmad-method's platform-codes.yaml so we can compare each flagship's
// ma-agents `skillsDir` against bmad-method's authoritative target_dir.
let bmadPlatforms;
try {
  const yamlText = fs.readFileSync(BMAD_PLATFORM_CODES_YAML, 'utf-8');
  const doc = yaml.load(yamlText);
  if (!doc || typeof doc !== 'object' || !doc.platforms) {
    throw new Error('platform-codes.yaml has no `platforms` map');
  }
  bmadPlatforms = doc.platforms;
} catch (err) {
  console.error(`FATAL: cannot load bmad-method platform-codes.yaml — ${err.message}`);
  console.error('       Run `npm install` and re-run the test.');
  process.exit(1);
}

console.log('\nF2b routing-parity tests');

// ─── Test 1 — flagship tools all exist in lib/agents.js ────────────────────

test('1.1: every FLAGSHIP_TOOL_ID is registered in lib/agents.js', () => {
  for (const id of FLAGSHIP_TOOL_IDS) {
    const agent = getAgent(id);
    assert.ok(agent, `flagship tool '${id}' is not registered in lib/agents.js`);
    assert.strictEqual(
      agent.category,
      'ide',
      `flagship '${id}' must be category 'ide', got '${agent.category}'`
    );
  }
});

// Edge-case-hunter finding 1: silent skip risk. Without this test, a new
// IDE agent added to lib/agents.js whose resolved bmad-method platform
// has a `target_dir` (i.e., BMAD's plugin pipeline routes personas there)
// would be invisible to the parity safety net. The test fails loudly in
// that case so the contributor is forced to either add the new tool to
// FLAGSHIP_TOOL_IDS (and the workflow matrix) or set `nonFlagship: true`
// on the registry entry to document the deliberate omission.
//
// We resolve the bmad platform code via getBmadPlatformCode() (which
// falls back to agent.id), then check whether bmad-method declares
// installer.target_dir for that platform. If yes, the tool should be
// covered by the multi-tool smoke matrix.
const { getAllAgents } = require('../lib/agents');
test(
  '1.2: every IDE agent routed by BMAD is in FLAGSHIP_TOOL_IDS ' +
    '(or explicitly marked nonFlagship) — silent-skip guard for new tools',
  () => {
    const candidates = getAllAgents().filter((a) => {
      if (!a || a.category !== 'ide' || a.nonFlagship) return false;
      const platformCode = getBmadPlatformCode(a.id);
      const platform = bmadPlatforms[platformCode];
      // Only candidates that BMAD actually routes (have target_dir)
      // belong on the parity safety net — tools without a BMAD route
      // get only the legacy ma-agents catalog and have no personas to
      // assert against in the first place.
      return !!(platform && platform.installer && platform.installer.target_dir);
    });
    const flagshipSet = new Set(FLAGSHIP_TOOL_IDS);
    const orphans = candidates
      .map((a) => a.id)
      .filter((id) => !flagshipSet.has(id));
    if (orphans.length > 0) {
      throw new Error(
        'IDE agents routed by bmad-method but missing from FLAGSHIP_TOOL_IDS:\n  ' +
          orphans.join(', ') +
          '\n  Either add them to FLAGSHIP_TOOL_IDS + the workflow matrix, ' +
          'or set `nonFlagship: true` on the registry entry.'
      );
    }
  }
);

// ─── Test 2 — skillsDir parity with bmad-method's target_dir ───────────────

test(
  "2.1: every flagship's skillsDir matches bmad-method target_dir " +
    '(routing parity — F2b regression guard)',
  () => {
    const mismatches = [];
    for (const id of FLAGSHIP_TOOL_IDS) {
      const agent = getAgent(id);
      const platformCode = getBmadPlatformCode(id);
      const platform = bmadPlatforms[platformCode];
      if (!platform) {
        mismatches.push(
          `${id}: bmad-method has no platform '${platformCode}' (check bmadPlatformCode override in lib/agents.js)`
        );
        continue;
      }
      const target = platform.installer && platform.installer.target_dir;
      if (!target) {
        mismatches.push(
          `${id}: bmad-method platform '${platformCode}' has no installer.target_dir`
        );
        continue;
      }
      // Normalize both sides to forward slashes so the comparison is
      // OS-independent (lib/agents.js declares POSIX-style paths).
      const maAgentsDir = agent.skillsDir.replace(/\\/g, '/');
      const bmadTargetDir = target.replace(/\\/g, '/');
      if (maAgentsDir !== bmadTargetDir) {
        mismatches.push(
          `${id}: ma-agents skillsDir='${maAgentsDir}' but bmad-method target_dir='${bmadTargetDir}' for platform '${platformCode}'`
        );
      }
    }
    if (mismatches.length > 0) {
      throw new Error(
        'routing divergence detected — personas will land in a different tree than legacy ma-agents skills:\n  ' +
          mismatches.join('\n  ')
      );
    }
  }
);

// ─── Test 3 — persona source coverage ──────────────────────────────────────

test(
  '3.1: every PERSONA_SKILL_ID has a SKILL.md under lib/bmad-extension/skills/',
  () => {
    const missing = [];
    for (const id of PERSONA_SKILL_IDS) {
      const skillMd = path.join(EXTENSION_SKILLS_DIR, id, 'SKILL.md');
      if (!fs.existsSync(skillMd)) {
        missing.push(skillMd);
      }
    }
    if (missing.length > 0) {
      throw new Error(
        'persona source files missing — bundle build will not route them:\n  ' +
          missing.join('\n  ')
      );
    }
  }
);

test(
  "3.2: every PERSONA_SKILL_ID's bmad-skill-manifest.yaml declares type: agent",
  () => {
    const wrongType = [];
    for (const id of PERSONA_SKILL_IDS) {
      const manifestPath = path.join(
        EXTENSION_SKILLS_DIR,
        id,
        'bmad-skill-manifest.yaml'
      );
      if (!fs.existsSync(manifestPath)) {
        wrongType.push(`${id}: bmad-skill-manifest.yaml not found`);
        continue;
      }
      const doc = yaml.load(fs.readFileSync(manifestPath, 'utf-8'));
      if (!doc || doc.type !== 'agent') {
        wrongType.push(
          `${id}: expected type='agent', got type='${doc && doc.type}'`
        );
      }
    }
    if (wrongType.length > 0) {
      throw new Error(
        'persona manifests have wrong type (must be `type: agent` for BMAD plugin routing):\n  ' +
          wrongType.join('\n  ')
      );
    }
  }
);

// ─── Test 4 — smoke verifier and workflow agreement ────────────────────────

test(
  '4.1: multi-tool-smoke-verify.sh PERSONAS list matches PERSONA_SKILL_IDS',
  () => {
    const verifierPath = path.join(
      PROJECT_ROOT,
      '.github',
      'scripts',
      'multi-tool-smoke-verify.sh'
    );
    const text = fs.readFileSync(verifierPath, 'utf-8');
    const match = text.match(/^PERSONAS="([^"]+)"/m);
    if (!match) {
      throw new Error('PERSONAS="..." line not found in multi-tool-smoke-verify.sh');
    }
    const verifierSet = new Set(match[1].trim().split(/\s+/));
    const expectedSet = new Set(PERSONA_SKILL_IDS);
    const missing = [...expectedSet].filter((p) => !verifierSet.has(p));
    const extra = [...verifierSet].filter((p) => !expectedSet.has(p));
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(
        'PERSONAS drift between test and CI:\n' +
          (missing.length ? `  missing in verifier: ${missing.join(', ')}\n` : '') +
          (extra.length ? `  extra in verifier:   ${extra.join(', ')}` : '')
      );
    }
  }
);

test(
  '4.2: multi-tool-smoke.yml matrix tool ids match FLAGSHIP_TOOL_IDS',
  () => {
    const workflowPath = path.join(
      PROJECT_ROOT,
      '.github',
      'workflows',
      'multi-tool-smoke.yml'
    );
    const text = fs.readFileSync(workflowPath, 'utf-8');
    const matrixIds = [];
    const re = /-\s*\{\s*name:\s*([a-z0-9-]+)\s*,/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      matrixIds.push(m[1]);
    }
    if (matrixIds.length === 0) {
      throw new Error('could not parse any matrix tool ids from multi-tool-smoke.yml');
    }
    const matrixSet = new Set(matrixIds);
    const expectedSet = new Set(FLAGSHIP_TOOL_IDS);
    const missing = [...expectedSet].filter((p) => !matrixSet.has(p));
    const extra = [...matrixSet].filter((p) => !expectedSet.has(p));
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(
        'flagship-tool drift between test and CI matrix:\n' +
          (missing.length ? `  missing in workflow: ${missing.join(', ')}\n` : '') +
          (extra.length ? `  extra in workflow:   ${extra.join(', ')}` : '')
      );
    }
  }
);

test(
  "4.3: lib/bmad.js TOOL_SKILL_DIRS matches lib/agents.js skillsDir " +
    '(F1a prefix pass walks the right tree)',
  () => {
    const bmadJsPath = path.join(PROJECT_ROOT, 'lib', 'bmad.js');
    const text = fs.readFileSync(bmadJsPath, 'utf-8');
    // Match both POSIX and Windows-flavored path.join calls inside the
    // TOOL_SKILL_DIRS array. lib/bmad.js uses `path.join('.foo', 'skills')`
    // form; we extract the literal segments and reconstruct the
    // forward-slash dir for the comparison.
    const blockMatch = text.match(/TOOL_SKILL_DIRS\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/);
    if (!blockMatch) {
      throw new Error('could not locate TOOL_SKILL_DIRS in lib/bmad.js');
    }
    const block = blockMatch[1];
    const joinRe = /path\.join\(([^)]+)\)/g;
    const bmadDirs = [];
    let jm;
    while ((jm = joinRe.exec(block)) !== null) {
      const segments = jm[1]
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''));
      bmadDirs.push(segments.join('/'));
    }
    if (bmadDirs.length === 0) {
      throw new Error('could not parse any path.join entries from TOOL_SKILL_DIRS');
    }
    // Every flagship tool's skillsDir should be present in TOOL_SKILL_DIRS
    // (the on-prem prefix pass walks every IDE tree to inject the prefix).
    const bmadSet = new Set(bmadDirs);
    const drift = [];
    for (const id of FLAGSHIP_TOOL_IDS) {
      const declared = getAgent(id).skillsDir.replace(/\\/g, '/');
      if (!bmadSet.has(declared)) {
        drift.push(
          `${id}: lib/agents.js skillsDir='${declared}' is not in lib/bmad.js TOOL_SKILL_DIRS [${bmadDirs.join(', ')}]`
        );
      }
    }
    if (drift.length > 0) {
      throw new Error(
        'lib/bmad.js TOOL_SKILL_DIRS drift — F1a prefix pass will skip these tools:\n  ' +
          drift.join('\n  ')
      );
    }
  }
);

test(
  "4.4: multi-tool-smoke.yml matrix skills_dir for each flagship matches lib/agents.js",
  () => {
    const workflowPath = path.join(
      PROJECT_ROOT,
      '.github',
      'workflows',
      'multi-tool-smoke.yml'
    );
    const text = fs.readFileSync(workflowPath, 'utf-8');
    // Match `- { name: foo, skills_dir: .bar/skills }` rows.
    const rowRe = /-\s*\{\s*name:\s*([a-z0-9-]+)\s*,\s*skills_dir:\s*([^\s}]+)/g;
    const matrix = {};
    let m;
    while ((m = rowRe.exec(text)) !== null) {
      matrix[m[1]] = m[2];
    }
    const drift = [];
    for (const id of FLAGSHIP_TOOL_IDS) {
      const agent = getAgent(id);
      const declared = agent.skillsDir.replace(/\\/g, '/');
      const matrixDir = matrix[id];
      if (!matrixDir) {
        drift.push(`${id}: missing from matrix`);
        continue;
      }
      if (matrixDir !== declared) {
        drift.push(
          `${id}: workflow skills_dir='${matrixDir}' but lib/agents.js skillsDir='${declared}'`
        );
      }
    }
    if (drift.length > 0) {
      throw new Error(
        'CI matrix and lib/agents.js disagree on skills_dir:\n  ' + drift.join('\n  ')
      );
    }
  }
);

// ─── Section 5 — full two-table reconciliation ──────────────────────────────
//
// Bug `antigravity-path-divergence`. Section 1 only compares the five flagship
// tools. Antigravity is not flagship, so nothing compared `.antigravity/skills`
// (ours) against `.agent/skills` (upstream) and a whole skill tree was created
// in real projects that ma-agents' post-deploy patchers could not see.
//
// These tests enumerate EVERY tool in BOTH tables. A divergence is allowed only
// when it is declared in `lib/agents.js::PLATFORM_PATH_DIVERGENCES` with the
// exact paths on both sides and a reason — so the next divergence surfaces here
// at build time instead of in a user's project, and a declaration cannot rot
// into cover for a different divergence.

/**
 * What a declared divergence's `reason` must satisfy. Returns null when the
 * reason is acceptable, else a short description of the problem.
 *
 * A pure length floor is NOT a quality rule: `'x'.repeat(40)` passes one, and a
 * mutant that replaced a real reason with exactly that survived the suite. A
 * rule that looks like it enforces substance and does not is worse than no rule,
 * so this asks for three independent, mechanically checkable properties:
 *
 *   1. at least MIN_CHARS characters — an explanation is not a sentence fragment;
 *   2. at least MIN_DISTINCT_WORDS distinct word tokens — kills filler, repeated
 *      tokens, and lorem-ipsum padding, which a length check cannot see;
 *   3. it names at least one of the two paths it is excusing — a reason that
 *      cannot be traced back to the divergence it explains is boilerplate, and
 *      this is what stops one entry rotting into cover for another.
 *
 * What it deliberately does NOT claim: that the prose is true, current, or
 * persuasive. Only a human review can establish that. This is a floor against
 * mechanical filler, and 5.5(f)/(g) pin exactly that boundary.
 */
const REASON_MIN_CHARS = 40;
const REASON_MIN_DISTINCT_WORDS = 8;

function reasonProblem(entry) {
  const reason = entry && entry.reason;
  if (typeof reason !== 'string') return `not a string (${JSON.stringify(reason)})`;
  const trimmed = reason.trim();
  if (trimmed.length < REASON_MIN_CHARS) {
    return `shorter than ${REASON_MIN_CHARS} chars (${trimmed.length})`;
  }
  const words = trimmed.toLowerCase().match(/[a-z][a-z'’-]{2,}/g) || [];
  const distinct = new Set(words);
  if (distinct.size < REASON_MIN_DISTINCT_WORDS) {
    return `only ${distinct.size} distinct word${distinct.size === 1 ? '' : 's'} — ` +
      `filler, not an explanation (need >=${REASON_MIN_DISTINCT_WORDS})`;
  }
  const paths = [entry.maSkillsDir, entry.bmadTargetDir]
    .filter((p) => typeof p === 'string' && p.length > 0);
  if (paths.length > 0 && !paths.some((p) => trimmed.includes(p))) {
    return `never names either recorded path (${paths.join(' / ')}) — untraceable boilerplate`;
  }
  return null;
}

/**
 * Pure auditor over the two path tables. Extracted so the tests can run it
 * against a synthetic registry and prove the check actually fires (5.5) —
 * a guard that never goes red proves nothing.
 *
 * @param {Array} registry     agent objects ({ id, category, skillsDir })
 * @param {Object} platforms   bmad-method platform map (code -> { installer })
 * @param {Object} divergences declared divergences, keyed by bmad platform code
 * @param {Function} codeFor   agent id -> bmad platform code
 * @returns {{findings: string[], compared: number, unmapped: string[]}}
 */
function auditPathTables(registry, platforms, divergences, codeFor) {
  const findings = [];
  const unmapped = [];
  let compared = 0;
  const seenCodes = new Set();
  const allAgentCodes = new Set(registry.map((a) => codeFor(a.id)));

  for (const agent of registry) {
    const code = codeFor(agent.id);
    const upstream = platforms[code] && platforms[code].installer;
    if (!upstream || !upstream.target_dir) {
      // No upstream platform for this agent (the `bmm-*` BMAD personas). There
      // is nothing to diverge FROM — but a declaration for it would be bogus.
      unmapped.push(agent.id);
      if (Object.prototype.hasOwnProperty.call(divergences, code)) {
        findings.push(
          `${agent.id}: PLATFORM_PATH_DIVERGENCES declares '${code}' but bmad-method has no such platform`
        );
      }
      continue;
    }
    seenCodes.add(code);
    compared++;

    const ours = String(agent.skillsDir).replace(/\\/g, '/');
    const theirs = String(upstream.target_dir).replace(/\\/g, '/');
    const declared = divergences[code];

    if (ours === theirs) {
      if (declared) {
        findings.push(
          `${agent.id}: paths now AGREE ('${ours}') but a divergence is still declared for '${code}' — delete the stale entry`
        );
      }
      continue;
    }

    if (!declared) {
      findings.push(
        `${agent.id}: UNRECORDED path divergence — lib/agents.js skillsDir='${ours}' vs ` +
          `bmad-method platform '${code}' target_dir='${theirs}'. Align the paths, or declare ` +
          `the divergence in lib/agents.js::PLATFORM_PATH_DIVERGENCES with a reason.`
      );
      continue;
    }
    if (declared.maSkillsDir !== ours) {
      findings.push(
        `${agent.id}: stale declaration — records maSkillsDir='${declared.maSkillsDir}' but registry says '${ours}'`
      );
    }
    if (declared.bmadTargetDir !== theirs) {
      findings.push(
        `${agent.id}: stale declaration — records bmadTargetDir='${declared.bmadTargetDir}' but upstream says '${theirs}'`
      );
    }
    const problem = reasonProblem(declared);
    if (problem) {
      findings.push(`${agent.id}: declared divergence needs a real reason — ${problem}`);
    }
  }

  // A declaration keyed to a platform no agent in the registry maps to is dead
  // weight that would silently excuse a future entry of the same name.
  for (const code of Object.keys(divergences)) {
    if (!allAgentCodes.has(code)) {
      findings.push(`PLATFORM_PATH_DIVERGENCES has an orphan entry '${code}' — no registered agent maps to it`);
    }
  }

  return { findings, compared, unmapped };
}

test(
  '5.1: every registered tool matches its bmad-method target_dir, or the divergence is declared',
  () => {
    const { findings, compared } = auditPathTables(
      getAllAgents(),
      bmadPlatforms,
      PLATFORM_PATH_DIVERGENCES,
      getBmadPlatformCode
    );
    // 8 before Story 39.16 retired two tools; the guard is anti-vacuity, so
    // it tracks the registry's real size rather than pinning a number nobody
    // revisits. Lowered deliberately, with the count stated.
    assert.ok(
      compared >= 6,
      `anti-vacuity: expected at least 6 tools to be compared against upstream, got ${compared}`
    );
    if (findings.length > 0) {
      throw new Error(
        'ma-agents and bmad-method path tables disagree:\n  ' + findings.join('\n  ')
      );
    }
  }
);

test('5.2: every declared divergence names a registered agent and is still real', () => {
  const codes = new Set(getAllAgents().map((a) => getBmadPlatformCode(a.id)));
  for (const [code, entry] of Object.entries(PLATFORM_PATH_DIVERGENCES)) {
    assert.ok(codes.has(code), `PLATFORM_PATH_DIVERGENCES key '${code}' matches no registered agent`);
    assert.ok(
      bmadPlatforms[code] && bmadPlatforms[code].installer,
      `PLATFORM_PATH_DIVERGENCES key '${code}' matches no bmad-method platform`
    );
    assert.ok(entry.maSkillsDir && entry.bmadTargetDir, `${code}: divergence must record BOTH paths`);
    assert.notStrictEqual(
      entry.maSkillsDir,
      entry.bmadTargetDir,
      `${code}: a "divergence" whose two paths are equal is not a divergence`
    );
  }
});

test('5.3: Antigravity resolves to exactly ONE skill tree (both writers agree)', () => {
  const ours = getAgent('antigravity').skillsDir.replace(/\\/g, '/');
  const theirs = bmadPlatforms[getBmadPlatformCode('antigravity')].installer.target_dir;
  assert.strictEqual(
    ours,
    theirs,
    `Antigravity must not be split across two trees: ma-agents writes '${ours}', ` +
      `bmad-method writes '${theirs}'. Upstream platform-codes.yaml is the authority ` +
      `on which directory the tool reads.`
  );
  assert.ok(
    !PLATFORM_PATH_DIVERGENCES.antigravity,
    'antigravity must not carry a declared divergence — it is aligned'
  );
});

test('5.3b: every agent\'s getProjectPath() agrees with its own skillsDir', () => {
  // The other half of "exactly one tree": the standalone install loop writes to
  // getProjectPath() while every drift guard, patcher and reconciler reasons
  // about skillsDir. If those two disagree the registry splits a tool across two
  // trees all by itself — the same failure mode as the upstream divergence, one
  // layer in. (This is how `.antigravity/skills` had to be changed in two places.)
  const drift = [];
  for (const agent of getAllAgents()) {
    const fromString = path.join(process.cwd(), ...agent.skillsDir.split(/[\\/]/));
    const fromFn = agent.getProjectPath();
    if (fromFn !== fromString) {
      drift.push(`${agent.id}: skillsDir -> '${fromString}' but getProjectPath() -> '${fromFn}'`);
    }
  }
  if (drift.length > 0) {
    throw new Error('lib/agents.js splits a tool across two project paths:\n  ' + drift.join('\n  '));
  }
});

test('5.4: lib/bmad.js TOOL_SKILL_DIRS seeds EVERY IDE tool tree, not just the flagships', () => {
  const seed = new Set(TOOL_SKILL_DIRS.map((d) => d.replace(/\\/g, '/')));
  const expected = new Set(
    getAllAgents()
      .filter((a) => a.category === 'ide')
      .map((a) => a.skillsDir.replace(/\\/g, '/'))
  );
  const missing = [...expected].filter((d) => !seed.has(d));
  const extra = [...seed].filter((d) => !expected.has(d));
  if (missing.length || extra.length) {
    throw new Error(
      'lib/bmad.js TOOL_SKILL_DIRS drifted from the lib/agents.js IDE registry:\n' +
        (missing.length ? `  missing from TOOL_SKILL_DIRS: ${missing.join(', ')}\n` : '') +
        (extra.length ? `  not an IDE skillsDir:          ${extra.join(', ')}` : '')
    );
  }
});

test('5.5: the divergence auditor actually fires (mutation control)', () => {
  const fakePlatforms = { widget: { installer: { target_dir: '.widget/skills' } } };
  const codeFor = (id) => id;

  // A reason that satisfies the real rule, so the branches under test are the
  // only thing each case can trip. Names a path on purpose (see reasonProblem).
  const goodReason =
    'Upstream routes this tool to .widget/skills while the registry keeps its own ' +
    'workspace tree; both are patched, so nothing goes unseen and realigning is a ' +
    'compatibility call for its own story.';

  // (a) undeclared divergence must be reported
  const undeclared = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.wid/skills' }],
    fakePlatforms,
    {},
    codeFor
  );
  assert.strictEqual(undeclared.findings.length, 1, 'an undeclared divergence must produce exactly one finding');
  assert.ok(/UNRECORDED path divergence/.test(undeclared.findings[0]));

  // (b) a declaration whose recorded paths have gone stale must be reported
  const stale = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.wid/skills' }],
    fakePlatforms,
    { widget: { maSkillsDir: '.OLD/skills', bmadTargetDir: '.widget/skills', reason: goodReason } },
    codeFor
  );
  assert.ok(
    stale.findings.some((f) => /stale declaration/.test(f)),
    'a declaration whose recorded ma path no longer matches must be reported'
  );

  // (c) a declaration left behind after the paths were aligned must be reported
  const resolved = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.widget/skills' }],
    fakePlatforms,
    { widget: { maSkillsDir: '.wid/skills', bmadTargetDir: '.widget/skills', reason: goodReason } },
    codeFor
  );
  assert.ok(
    resolved.findings.some((f) => /paths now AGREE/.test(f)),
    'a stale declaration over aligned paths must be reported'
  );

  // (d) the aligned, undeclared case is clean — the auditor is not just "always red"
  const clean = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.widget/skills' }],
    fakePlatforms,
    {},
    codeFor
  );
  assert.deepStrictEqual(clean.findings, [], 'an aligned tool must produce no findings');

  // (e) ORPHAN-KEY branch — a declaration keyed to a platform no registered
  // agent maps to. Previously unexercised: 5.5 claimed to cover "each" branch
  // and covered three of them. An orphan silently pre-excuses a future entry of
  // the same name, which is exactly the rot this section exists to stop.
  const orphan = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.widget/skills' }],
    fakePlatforms,
    { gizmo: { maSkillsDir: '.giz/skills', bmadTargetDir: '.gizmo/skills', reason: goodReason } },
    codeFor
  );
  assert.ok(
    orphan.findings.some((f) => /orphan entry 'gizmo'/.test(f)),
    'a declaration matching no registered agent must be reported as an orphan'
  );

  // (e2) the neighbouring unmapped-agent branch: an agent upstream has never
  // heard of cannot diverge, but a declaration for it is bogus and must fire.
  const bogus = auditPathTables(
    [{ id: 'ghost', category: 'ide', skillsDir: '.ghost/skills' }],
    fakePlatforms,
    { ghost: { maSkillsDir: '.ghost/skills', bmadTargetDir: '.ghostly/skills', reason: goodReason } },
    codeFor
  );
  assert.ok(
    bogus.findings.some((f) => /bmad-method has no such platform/.test(f)),
    'a declaration naming a platform bmad-method does not ship must be reported'
  );
  assert.deepStrictEqual(bogus.unmapped, ['ghost'], 'the unmapped agent must still be reported as unmapped');

  // (f) SHORT-REASON branch — also previously unexercised.
  const shortReason = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.wid/skills' }],
    fakePlatforms,
    { widget: { maSkillsDir: '.wid/skills', bmadTargetDir: '.widget/skills', reason: 'because' } },
    codeFor
  );
  assert.ok(
    shortReason.findings.some((f) => /needs a real reason — shorter than/.test(f)),
    'a one-word reason must be reported'
  );

  // (g) FILLER branch — the mutation that survived before this round. A reason
  // of exactly 40 literal `x`s clears every length floor and explains nothing.
  const filler = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.wid/skills' }],
    fakePlatforms,
    { widget: { maSkillsDir: '.wid/skills', bmadTargetDir: '.widget/skills', reason: 'x'.repeat(40) } },
    codeFor
  );
  assert.ok(
    filler.findings.some((f) => /distinct word/.test(f)),
    "40 literal 'x's must NOT pass as a reason — this is the MX1 mutant"
  );

  // (g2) …and a long, well-formed sentence that never names either path is
  // boilerplate: it cannot be traced to the divergence it claims to excuse.
  const untraceable = auditPathTables(
    [{ id: 'widget', category: 'ide', skillsDir: '.wid/skills' }],
    fakePlatforms,
    {
      widget: {
        maSkillsDir: '.wid/skills',
        bmadTargetDir: '.widget/skills',
        reason: 'This divergence is intentional and has been reviewed by the team at length.',
      },
    },
    codeFor
  );
  assert.ok(
    untraceable.findings.some((f) => /never names either recorded path/.test(f)),
    'a reason that names neither path must be reported'
  );

  // (h) every declaration SHIPPED in lib/agents.js clears the strengthened rule —
  // the rule is a floor on real entries, not a bar only synthetic ones can clear.
  for (const [code, entry] of Object.entries(PLATFORM_PATH_DIVERGENCES)) {
    assert.strictEqual(reasonProblem(entry), null, `shipped divergence '${code}' has a weak reason`);
  }
});

test('5.6: every upstream target_dir is a dot-prefixed container (the confinement invariant)', () => {
  // `discoverDeployedSkillTrees` scans DOT-prefixed containers only, at most one
  // level of nesting deep. That confinement is what keeps a source checkout's own
  // `lib/bmad-extension/skills/` and `skills/` trees permanently out of reach of
  // an install-time patcher. Nothing asserted the property it rests on: a future
  // upstream platform with a non-dot or depth-3 target_dir would escape BOTH the
  // section-5 audit (which only compares tools WE register — 35 upstream
  // platforms are not registered) and the disk scan, silently.
  const reachable = (target) => {
    const parts = String(target).replace(/\\/g, '/').replace(/\/+$/, '').split('/');
    return parts[0].startsWith('.') && parts.length <= 3;
  };

  // Mutation control: the predicate must actually reject, or this test is a
  // rubber stamp over data that happens to be uniform today.
  assert.ok(reachable('.claude/skills'), 'a dot container must be reachable');
  assert.ok(reachable('.github/copilot/skills'), 'a depth-2 dot container must be reachable');
  assert.ok(!reachable('skills'), 'a non-dot container must be rejected');
  assert.ok(!reachable('tools/ide/plugins/skills'), 'a depth-3 container must be rejected');

  const offenders = [];
  let checked = 0;
  for (const [code, platform] of Object.entries(bmadPlatforms)) {
    const target = platform && platform.installer && platform.installer.target_dir;
    if (!target) continue;
    checked++;
    if (!reachable(target)) offenders.push(`${code} -> '${target}'`);
  }
  assert.ok(checked >= 40, `anti-vacuity: expected >=40 upstream target_dirs, got ${checked}`);
  if (offenders.length > 0) {
    throw new Error(
      'bmad-method ships a target_dir outside the dot-container convention that\n' +
        'lib/bmad.js discoverDeployedSkillTrees() is confined to, so a tree there would\n' +
        'never be discovered (and section 5 only compares tools ma-agents registers):\n  ' +
        offenders.join('\n  ')
    );
  }
});

// Informational — upstream ships far more platforms than ma-agents registers.
// Those are deliberate non-adoptions (see the DEFERRED note at the bottom of
// lib/agents.js), not divergences: a tool we do not register has no ma-agents
// path to disagree with. Printed so the gap is visible, never asserted on.
{
  const registered = new Set(getAllAgents().map((a) => getBmadPlatformCode(a.id)));
  const notAdopted = Object.keys(bmadPlatforms).filter((k) => !registered.has(k));
  console.log(
    `  i upstream platforms not registered in lib/agents.js: ${notAdopted.length} ` +
      `(informational — not a divergence)`
  );
}

// ─── Summary ───────────────────────────────────────────────────────────────

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
