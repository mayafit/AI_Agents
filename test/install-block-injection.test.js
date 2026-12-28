'use strict';
/**
 * Story 39.2 AC8 — the `ma-agents` block (FR301).
 *
 * Story 36.5 proved the SPLICE is byte-safe. This file proves the INSTALLER
 * uses it correctly: the three-writer coexistence cases re-run with the real
 * `injectBlock` as the ma-agents writer, plus the three decisions that are the
 * installer's own — which files are targets, the `CLAUDE.md` import rule with
 * its reported skip, and `--no-inject`.
 *
 * The coexistence assertion is made on bytes outside the block rather than on a
 * whole-file comparison, because that is the actual promise: another owner's
 * markers and the user's prose come through untouched, line endings included.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const inject = require('../lib/v7-install/inject');
const { MA_AGENTS_MARKERS, MA_STANDARDS_MARKERS } = require('../lib/inject/marker-block');

const UPSTREAM = Object.freeze({ start: '<!-- bmad:context -->', end: '<!-- /bmad:context -->' });

const BLOCK = Object.freeze({
  version: '4.0.0-beta.1',
  modules: ['core-tools', 'method', 'ma-ops', 'ma-standards'],
  uvConfig: '.ma-agents/uv.toml',
  pythonInstallDir: '.ma-agents/runtime/python',
  // Story 39.14: the block repeats what the activations are actually given,
  // so it carries the supported RANGE and is required rather than defaulted -
  // a block that quietly said 3.11 while uv was told something else would be
  // worse than no block, since a human would follow it.
  requiredPython: '>=3.11,<3.14',
});

function tmpProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac8-'));
  test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Write UTF-8, as a user's editor would; the writer's own I/O is byte-exact latin1. */
function write(dir, rel, text) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, 'utf8');
  return abs;
}

/** The file as bytes, which is the level every coexistence promise is made at. */
function bytes(abs) {
  return fs.readFileSync(abs, 'latin1');
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Everything in `text` except the ma-agents block and the one line ending that introduces it. */
function outsideMaAgents(text) {
  const re = new RegExp(
    `(?:\\r?\\n)?${escapeRe(MA_AGENTS_MARKERS.start)}[\\s\\S]*?${escapeRe(MA_AGENTS_MARKERS.end)}(?:\\r?\\n)?`
  );
  return text.replace(re, '');
}

// ─── the body ────────────────────────────────────────────────────────────────

test('the body names the modules, the entry point and the two uv settings', () => {
  const body = inject.blockBody(BLOCK);
  assert.ok(body.includes('Installed by ma-agents 4.0.0-beta.1. Modules: core-tools, method, ma-ops, ma-standards.'), body);
  assert.ok(body.includes('invoke the `bmad` skill'), body);
  assert.ok(body.includes('UV_CONFIG_FILE=.ma-agents/uv.toml'), body);
  // Story 39.11: the second setting is UV_PYTHON, not an install directory.
  // uv.toml can carry neither, so both must reach the coding tool through the
  // block - and UV_PYTHON must constrain the version, since `only-system`
  // alone lets a machine activate an interpreter no wheel in the wheelhouse
  // fits. Story 39.14: the constraint is the supported range.
  assert.ok(body.includes("UV_PYTHON='>=3.11,<3.14'"), body);
  // QUOTED. Unquoted, `UV_PYTHON=>=3.11,<3.14` is two shell redirections and
  // leaves the variable EMPTY, silently disabling the guard the line states.
  assert.ok(!/UV_PYTHON=>/.test(body), `the specifier is unquoted and would redirect in a shell:\n${body}`);
  assert.ok(!/UV_PYTHON=3\.11\b/.test(body),
    `the block still pins one minor, so a 3.12 user would be told to use 3.11:\n${body}`);
  assert.ok(!body.includes('UV_PYTHON_INSTALL_DIR'), `no managed-interpreter directory may be named:\n${body}`);
});

test('the body carries no marker lines of its own', () => {
  const body = inject.blockBody(BLOCK);
  for (const m of [MA_AGENTS_MARKERS.start, MA_AGENTS_MARKERS.end, MA_STANDARDS_MARKERS.start, UPSTREAM.start]) {
    assert.ok(!body.includes(m), `body must not contain ${m}`);
  }
});

test('a body without the settings it exists to carry is refused', () => {
  assert.throws(() => inject.blockBody({ ...BLOCK, uvConfig: '' }), /uvConfig/);
  assert.throws(() => inject.blockBody({ ...BLOCK, version: '' }), /version/);
  assert.throws(() => inject.blockBody({ ...BLOCK, requiredPython: undefined }), /requiredPython/);
});

// ─── targets ─────────────────────────────────────────────────────────────────

test('AGENTS.md is always a target, created when absent', () => {
  const dir = tmpProject();
  const r = inject.injectBlock({ projectRoot: dir, ...BLOCK });
  assert.deepStrictEqual(r.written.map((w) => w.file), ['AGENTS.md']);
  assert.strictEqual(r.written[0].action, 'created');
  assert.ok(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8').includes(MA_AGENTS_MARKERS.start));
});

test('the optional files are targets only when they already exist', () => {
  const dir = tmpProject();
  write(dir, 'CLAUDE.md', '# Project\n');
  write(dir, path.join('.github', 'copilot-instructions.md'), '# Copilot\n');
  const r = inject.injectBlock({ projectRoot: dir, ...BLOCK });
  assert.deepStrictEqual(r.written.map((w) => w.file).sort(),
    ['.github/copilot-instructions.md', 'AGENTS.md', 'CLAUDE.md'].sort());
  assert.ok(!fs.existsSync(path.join(dir, '.clinerules')), 'an absent optional file is never created');
});

test('.roomodes is never a target — it is structural JSON, not prose', () => {
  const dir = tmpProject();
  const before = write(dir, '.roomodes', '{"customModes":[]}\n');
  inject.injectBlock({ projectRoot: dir, ...BLOCK });
  assert.strictEqual(fs.readFileSync(before, 'utf8'), '{"customModes":[]}\n');
});

// ─── the import rule ─────────────────────────────────────────────────────────

test('an import-only CLAUDE.md is recognised, in every ordinary spelling', () => {
  for (const text of ['@AGENTS.md\n', '\n@AGENTS.md\n\n', '@AGENTS.md\n@docs/extra.md\n', '@./AGENTS.md\n']) {
    assert.ok(inject.isImportOnly(text), JSON.stringify(text));
  }
});

test('a CLAUDE.md with any prose of its own is not import-only', () => {
  for (const text of ['# Project\n@AGENTS.md\n', '@AGENTS.md\nAlways run the tests.\n', '', '\n\n', 'See @AGENTS.md\n']) {
    assert.ok(!inject.isImportOnly(text), JSON.stringify(text));
  }
});

test('an import-only CLAUDE.md gets no block, AGENTS.md carries it, and the skip is reported', () => {
  const dir = tmpProject();
  const claude = write(dir, 'CLAUDE.md', '@AGENTS.md\n');
  const r = inject.injectBlock({ projectRoot: dir, ...BLOCK });
  assert.strictEqual(fs.readFileSync(claude, 'utf8'), '@AGENTS.md\n', 'the pointer must be left exactly as it was');
  assert.deepStrictEqual(r.written.map((w) => w.file), ['AGENTS.md']);
  assert.strictEqual(r.skipped.length, 1);
  assert.strictEqual(r.skipped[0].file, 'CLAUDE.md');
  assert.match(r.skipped[0].reason, /import/);
  assert.match(r.skipped[0].reason, /AGENTS\.md/, 'the report must say where the block went instead');
});

// ─── --no-inject ─────────────────────────────────────────────────────────────

test('--no-inject writes nothing at all', () => {
  const dir = tmpProject();
  write(dir, 'CLAUDE.md', '# Project\n');
  const r = inject.injectBlock({ projectRoot: dir, ...BLOCK, noInject: true });
  assert.deepStrictEqual(r, { written: [], skipped: [], disabled: true });
  assert.ok(!fs.existsSync(path.join(dir, 'AGENTS.md')), 'not even AGENTS.md');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), '# Project\n');
});

// ─── coexistence (Story 36.5's cases, installer as the third writer) ─────────

for (const eol of ['\n', '\r\n']) {
  const label = eol === '\n' ? 'LF' : 'CRLF';

  test(`${label}: the other two owners' blocks and the user's prose survive injection`, () => {
    const dir = tmpProject();
    const initial = [
      '# AGENTS.md', '',
      'User paragraph before the blocks: money is integer cents.', '',
      UPSTREAM.start,
      '<!-- Verified 2026-08-08 against a1b2c3d. Managed by bmad-project-context. -->', '',
      '## acme-billing', '- Use vitest matchers, not jest.', '',
      UPSTREAM.end, '',
      'User paragraph between the blocks.', '',
      MA_STANDARDS_MARKERS.start,
      '## Engineering standards (ma-standards r1)', '',
      '- Work on a feature branch in a git worktree — never commit to the trunk.',
      MA_STANDARDS_MARKERS.end, '',
      'User paragraph after the blocks.', '',
    ].join(eol);
    const file = write(dir, 'AGENTS.md', initial);
    const before = bytes(file); // UTF-8 bytes, including the em dash in the prose

    const r = inject.injectBlock({ projectRoot: dir, ...BLOCK });
    assert.strictEqual(r.written[0].action, 'appended');
    const after = bytes(file);
    assert.strictEqual(outsideMaAgents(after), before,
      'every byte outside the ma-agents block must be unchanged');
    assert.ok(after.includes(MA_AGENTS_MARKERS.start) && after.includes(MA_AGENTS_MARKERS.end));
  });

  test(`${label}: a re-install with the same answers rewrites nothing`, () => {
    const dir = tmpProject();
    const file = write(dir, 'AGENTS.md', ['# AGENTS.md', '', 'Prose.', ''].join(eol));
    inject.injectBlock({ projectRoot: dir, ...BLOCK });
    const first = fs.readFileSync(file, 'latin1');
    const mtime = fs.statSync(file).mtimeMs;

    const second = inject.injectBlock({ projectRoot: dir, ...BLOCK });
    assert.strictEqual(second.written[0].action, 'unchanged');
    assert.strictEqual(fs.readFileSync(file, 'latin1'), first);
    assert.strictEqual(fs.statSync(file).mtimeMs, mtime, 'an unchanged block must not touch the mtime');
  });

  test(`${label}: a changed module list replaces only the ma-agents block`, () => {
    const dir = tmpProject();
    const file = write(dir, 'AGENTS.md', ['# AGENTS.md', '', 'Prose the user wrote.', ''].join(eol));
    inject.injectBlock({ projectRoot: dir, ...BLOCK });
    const before = fs.readFileSync(file, 'latin1');

    const r = inject.injectBlock({ projectRoot: dir, ...BLOCK, modules: [...BLOCK.modules, 'ma-atlassian'] });
    assert.strictEqual(r.written[0].action, 'replaced');
    const after = fs.readFileSync(file, 'latin1');
    assert.strictEqual(outsideMaAgents(after), outsideMaAgents(before));
    assert.ok(after.includes('ma-atlassian'));
    // the block keeps the file's own line endings
    const block = inject.currentBlock(file);
    assert.ok(block.text.includes(eol === '\r\n' ? '\r\n' : '\n'));
    if (eol === '\n') assert.ok(!block.text.includes('\r'), 'an LF file must not gain CRLF');
  });
}

test('the ma-agents writer never matches a 3.x upper-case marker', () => {
  const dir = tmpProject();
  const file = write(dir, 'AGENTS.md', '<!-- MA-AGENTS-START -->\nold 3.x content\n<!-- MA-AGENTS-END -->\n');
  inject.injectBlock({ projectRoot: dir, ...BLOCK });
  const after = fs.readFileSync(file, 'utf8');
  assert.ok(after.includes('<!-- MA-AGENTS-START -->\nold 3.x content\n<!-- MA-AGENTS-END -->'),
    'the 3.x block is the 3.x uninstall step\'s to remove, not this writer\'s');
  assert.ok(after.includes(MA_AGENTS_MARKERS.start));
});

// ── Story 39.5 AC5: a target that exists as a DIRECTORY ──────────────────────
//
// `.clinerules` is Cline's rules-FOLDER convention, and ma-agents 3.18.1
// creates `.clinerules/workflows/` itself. `existsSync` is true for it, so the
// writer went straight to `readFileSync` and threw EISDIR — which aborted
// `v7 install` with exit 1 AFTER the skills had been written, leaving a real
// 3.18.1 project half-upgraded. Found by AC5 on the first real project it
// tried, not by any fixture.

test('39.5 AC5 a target that is a directory is skipped and reported, not fatal', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-inject-dir-'));
  // the shape a real 3.x project has
  fs.mkdirSync(path.join(dir, '.clinerules', 'workflows'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Agents\n', 'utf8');

  let res;
  assert.doesNotThrow(() => {
    res = inject.injectBlock({
      projectRoot: dir,
      extra: ['.clinerules'],
      ...BLOCK,
    });
  }, 'a directory target must not throw EISDIR');

  const note = res.skipped.find((s) => s.file === '.clinerules');
  assert.ok(note, `.clinerules should be reported as skipped; got ${JSON.stringify(res.skipped)}`);
  assert.match(note.reason, /director/i, 'the reason should say why it was skipped');

  // and it is left exactly as it was: still a directory, still holding its own
  assert.ok(fs.statSync(path.join(dir, '.clinerules')).isDirectory());
  assert.ok(fs.existsSync(path.join(dir, '.clinerules', 'workflows')));

  // the real target still got the block — one bad target must not stop the rest
  assert.ok(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8').includes(MA_AGENTS_MARKERS.start),
    'AGENTS.md must still be written when another target is unusable');
});
