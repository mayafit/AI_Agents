#!/usr/bin/env node
/**
 * Story 39.1 AC3 (FR282) — the wheelhouse is DERIVED from the PEP 723 headers
 * of the bundled scripts, not from a list somebody maintains by hand.
 *
 * This is the acceptance criterion that is easiest to fake and worst to get
 * wrong. A hardcoded list passes every "the wheelhouse contains jinja2" test
 * ever written, and then an upstream commit adds a script with a new dependency
 * and the air-gapped install fails at the customer's first skill activation —
 * months later, with no network to fix it from.
 *
 * So the test is a DIFFERENCE, not a membership check: enumerate the fixture
 * tree, add a script whose header declares a package nothing else declares,
 * enumerate again, and require the resolved set to have moved and to contain
 * exactly the new package. A hardcoded list cannot pass that. The test also
 * requires the extension tree (`--extra-skills`) to contribute, since our own
 * modules' dependencies are the half an upstream-only scan would miss.
 *
 * It runs the enumeration step alone (`--enumerate-only`), which needs no
 * network and no index, so it belongs in the ordinary test chain.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const SCRIPT = path.join(repoRoot, 'scripts', 'build-wheelhouse.py');

let passed = 0;
let failed = 0;
let skipped = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function skip(name, reason) { console.log(`  - SKIP ${name}: ${reason}`); skipped++; }

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `wheelhouse-${tag}-`));
  cleanup.push(d);
  return d;
}

function writeFiles(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}

/** A PEP 723 script header declaring `deps`. */
function pep723(deps) {
  return [
    '# /// script',
    '# requires-python = ">=3.11"',
    `# dependencies = [${deps.map((d) => `"${d}"`).join(', ')}]`,
    '# ///',
    'print("fixture")',
    '',
  ].join('\n');
}

function hasUv() {
  const r = spawnSync('uv', ['--version'], { encoding: 'utf8', shell: false, windowsHide: true });
  return !r.error && r.status === 0;
}

/** `build-wheelhouse.py --enumerate-only` over a snapshot and an extension tree. */
function enumerate(snapshot, extras = []) {
  const { runUv } = require('../lib/runtime/uv');
  const argv = [SCRIPT, '--snapshot', snapshot, '--enumerate-only'];
  for (const e of extras) argv.push('--extra-skills', e);
  argv.push('--snapshot-commit', '1'.repeat(40));
  const r = runUv(argv, { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status !== 0) throw new Error(`enumerate failed (exit ${r.status}): ${(r.stderr || r.stdout || '').trim().split('\n').slice(-5).join(' | ')}`);
  return JSON.parse(r.stdout);
}

function makeSnapshot(extraScripts = {}) {
  const d = tmpDir('snapshot');
  writeFiles(d, {
    'skills/bmad-build/scripts/render_skill.py': pep723(['jinja2>=3.1']),
    'skills/bmad-build/scripts/tickets.py': pep723(['pyyaml>=6.0.2,<7']),
    // Upstream's own unit tests declare pytest and are never run by a skill
    // activation, so they must NOT reach the wheelhouse.
    'skills/bmad-build/scripts/tests/test_render.py': pep723(['pytest>=8']),
    ...extraScripts,
  });
  return d;
}

/**
 * An extension tree. It always has a `skills/` folder: the enumeration refuses
 * an `--extra-skills` tree without one, which is itself worth knowing — it is
 * why `buildWheelhouse` passes the WHOLE extension checkout and not a subfolder.
 */
function makeExtensions(scripts = {}) {
  const d = tmpDir('extensions');
  writeFiles(d, {
    'README.md': '# extensions fixture\n',
    'skills/ma-standards/scripts/noop.py': 'print("no dependencies")\n',
    ...scripts,
  });
  return d;
}

console.log('\nStory 39.1 AC3: the wheelhouse is derived from the PEP 723 headers (FR282)\n');

if (!fs.existsSync(SCRIPT)) {
  skip('all cases', `no ${SCRIPT}`);
} else if (!hasUv()) {
  skip('all cases', 'uv is not on PATH (the enumeration runs through uv, the single uv execution site)');
} else {
  const snapshot = makeSnapshot();
  const extensions = makeExtensions();
  const base = enumerate(snapshot, [extensions]);

  test('the baseline set is exactly what the fixture headers declare', () => {
    assert.deepStrictEqual(base.dependencies, ['jinja2', 'pyyaml']);
  });

  test('upstream unit-test scripts are excluded (pytest never reaches the wheelhouse)', () => {
    assert.ok(!base.dependencies.includes('pytest'), 'pytest was collected from a tests/ script');
  });

  test('DERIVATION a new script with a new header MOVES the set', () => {
    const grown = makeSnapshot({ 'skills/bmad-new/scripts/thing.py': pep723(['httpx>=0.27']) });
    const after = enumerate(grown, [extensions]);
    assert.notDeepStrictEqual(after.dependencies, base.dependencies,
      'the resolved set did not move when a script declared a new package — the set is not derived from the headers');
    assert.deepStrictEqual(after.dependencies, ['httpx', 'jinja2', 'pyyaml']);
  });

  test('DERIVATION removing a script REMOVES its dependency', () => {
    const d = tmpDir('shrunk');
    writeFiles(d, { 'skills/bmad-build/scripts/render_skill.py': pep723(['jinja2>=3.1']) });
    const after = enumerate(d, [extensions]);
    assert.deepStrictEqual(after.dependencies, ['jinja2'], 'a removed script left its dependency behind');
  });

  test('DERIVATION the EXTENSION tree contributes its own dependencies', () => {
    const ext = makeExtensions({ 'skills/ma-jira/scripts/publish.py': pep723(['requests>=2.32']) });
    const after = enumerate(snapshot, [ext]);
    assert.ok(after.dependencies.includes('requests'),
      'the extension tree\'s dependency was not collected; --extra-skills is not being scanned');
    assert.deepStrictEqual(after.dependencies, ['jinja2', 'pyyaml', 'requests']);
  });

  test('the version CONSTRAINTS are carried, not just the names', () => {
    assert.ok(base.requirements.some((r) => /^pyyaml>=6\.0\.2,<7$/.test(r)),
      `the declared constraint was lost: ${JSON.stringify(base.requirements)}`);
  });

  test('every script with dependencies is listed with its source, so the set is auditable', () => {
    assert.ok(Array.isArray(base.scripts_with_dependencies) && base.scripts_with_dependencies.length >= 2,
      'the enumeration does not say which scripts it read');
    assert.ok(base.scripts_with_dependencies.every((s) => /^(snapshot|extra:)/.test(s)),
      `a script is listed without its source: ${JSON.stringify(base.scripts_with_dependencies)}`);
  });

  test('the builder passes BOTH trees to the enumeration (static check of lib/bundle.js)', () => {
    const src = fs.readFileSync(path.join(repoRoot, 'lib', 'bundle.js'), 'utf8');
    const fn = src.slice(src.indexOf('function buildWheelhouse('));
    assert.ok(/'--snapshot', coreDir/.test(fn), 'buildWheelhouse does not pass the snapshot');
    assert.ok(/'--extra-skills', extensionsDir/.test(fn), 'buildWheelhouse does not pass the extension tree');
  });
}

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped\n`);
process.exit(failed ? 1 : 0);
