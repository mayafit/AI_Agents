#!/usr/bin/env node
/**
 * Story 39.1 AC2 (FR282, P5-11.6), as amended by Story 39.11 — the bundle
 * carries uv and the wheelhouse, NOT an interpreter, for
 * linux-x64 AND win-x64, each verified against a pinned SHA-256 at build time.
 *
 * The point of the SHA-256 is not tidiness. A bundle is assembled once and then
 * installed on machines with no network, so a corrupted or substituted
 * interpreter is discovered by the customer, not by us. The build is the only
 * place it is cheap to catch, which is why the mismatch case below is a hard
 * failure and not a warning.
 *
 * The downloads are 240 MB, so `fetch` and `extract` are injected here and the
 * pins are a fixture. What is tested with the REAL pins is their shape: both
 * platforms present, both artefacts each, well-formed hashes, https URLs, and a
 * CPython directory named the way uv names a managed interpreter — because an
 * interpreter uv cannot discover is, for `python-preference = "only-managed"`,
 * an interpreter that is not there.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const rt = require('../lib/bundle-runtime');

let passed = 0;
let failed = 0;
const cleanup = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}: ${err.message}`); failed++; }
}

function tmpDir(tag) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `bundle-rt-${tag}-`));
  cleanup.push(d);
  return d;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

const BODY = {
  'linux-uv': 'fixture uv linux\n',
  'linux-py': 'fixture cpython linux\n',
  'win-uv': 'fixture uv windows\n',
  'win-py': 'fixture cpython windows\n',
};

/** Fixture pins mirroring the real shape, with hashes we can actually produce. */
const FIXTURE_PINS = Object.freeze({
  'linux-x64': {
    uv: { item: 'uv', version: '0.0.1', archive: 'uv-linux.tar.gz', url: 'https://example.invalid/uv-linux.tar.gz', sha256: sha(BODY['linux-uv']), kind: 'tar.gz', dir: 'bin', strip: 1, binary: 'uv' },
    cpython: { item: 'cpython', version: '3.11.18', release: '20261110', archive: 'py-linux.tar.gz', url: 'https://example.invalid/py-linux.tar.gz', sha256: sha(BODY['linux-py']), kind: 'tar.gz', dir: 'python/cpython-3.11.18-linux-x86_64-gnu', strip: 1, binary: 'bin/python3.11' },
  },
  'win-x64': {
    uv: { item: 'uv', version: '0.0.1', archive: 'uv-win.zip', url: 'https://example.invalid/uv-win.zip', sha256: sha(BODY['win-uv']), kind: 'zip', dir: 'bin', strip: 0, binary: 'uv.exe' },
    cpython: { item: 'cpython', version: '3.11.18', release: '20261110', archive: 'py-win.tar.gz', url: 'https://example.invalid/py-win.tar.gz', sha256: sha(BODY['win-py']), kind: 'tar.gz', dir: 'python/cpython-3.11.18-windows-x86_64-none', strip: 1, binary: 'python.exe' },
  },
});

const BY_URL = {
  'https://example.invalid/uv-linux.tar.gz': BODY['linux-uv'],
  'https://example.invalid/py-linux.tar.gz': BODY['linux-py'],
  'https://example.invalid/uv-win.zip': BODY['win-uv'],
  'https://example.invalid/py-win.tar.gz': BODY['win-py'],
};

function fakeFetch(corrupt = null) {
  return (url, dest) => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, url === corrupt ? 'corrupted on the wire\n' : BY_URL[url]);
  };
}

/** Stand-in for tar/unzip: records where each archive landed. */
function fakeExtract(seen) {
  return (archive, dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'EXTRACTED'), fs.readFileSync(archive));
    seen.push({ archive: path.basename(archive), dest });
  };
}

console.log('\nStory 39.1 AC2: the offline runtime is acquired and verified (FR282)\n');

// ─── acquisition ─────────────────────────────────────────────────────────────

// Story 39.11: uv ONLY. The fixture pins still describe a cpython so that the
// test can prove it is NOT acquired - a fixture that stopped offering one
// could not tell "the build ignores it" from "the fixture forgot it".
test('both platforms are acquired, uv only, and both verify', () => {
  const out = tmpDir('ok');
  const seen = [];
  const records = rt.acquireRuntime({ out, pins: FIXTURE_PINS, fetch: fakeFetch(), extract: fakeExtract(seen) });
  assert.strictEqual(records.length, 2, `expected 2 artefacts, got ${records.length}`);
  assert.deepStrictEqual([...new Set(records.map((r) => r.platform))].sort(), ['linux-x64', 'win-x64']);
  assert.deepStrictEqual([...new Set(records.map((r) => r.item))].sort(), ['uv'],
    'an interpreter must NOT be acquired: npm strips the symbolic links a CPython contains');
  for (const r of records) {
    assert.ok(/^[0-9a-f]{64}$/.test(r.sha256), `${r.platform} ${r.item}: bad hash`);
    assert.ok(r.url.startsWith('https://'), `${r.platform} ${r.item}: not an https URL`);
    assert.ok(r.path.startsWith(`runtime/${r.platform}/`), `${r.platform} ${r.item}: wrong path ${r.path}`);
  }
  assert.strictEqual(seen.length, 2, 'not everything was extracted');
});

test('the extracted layout is the one uv looks in, and holds no interpreter', () => {
  const out = tmpDir('layout');
  rt.acquireRuntime({ out, pins: FIXTURE_PINS, fetch: fakeFetch(), extract: fakeExtract([]) });
  for (const rel of ['runtime/linux-x64/bin', 'runtime/win-x64/bin']) {
    assert.ok(fs.existsSync(path.join(out, ...rel.split('/'))), `missing ${rel}`);
  }
  for (const rel of ['runtime/linux-x64/python', 'runtime/win-x64/python']) {
    assert.ok(!fs.existsSync(path.join(out, ...rel.split('/'))),
      `${rel} exists: the interpreter is the customer's since Story 39.11`);
  }
});

test('MUTANT a corrupted download fails the build, naming both hashes', () => {
  const out = tmpDir('corrupt');
  let message = '';
  assert.throws(
    () => rt.acquireRuntime({ out, pins: FIXTURE_PINS, fetch: fakeFetch('https://example.invalid/uv-linux.tar.gz'), extract: fakeExtract([]) }),
    (err) => { message = err.message; return true; }
  );
  assert.ok(/SHA-256 mismatch/.test(message), `not reported as a hash mismatch: ${message}`);
  assert.ok(message.includes(FIXTURE_PINS['linux-x64'].uv.sha256), 'the expected hash is not shown');
  assert.ok(/uv-linux\.tar\.gz/.test(message), 'the offending archive is not named');
});

test('MUTANT a corrupted archive is never extracted (verification comes first)', () => {
  const out = tmpDir('order');
  const seen = [];
  try {
    rt.acquireRuntime({ out, pins: FIXTURE_PINS, fetch: fakeFetch('https://example.invalid/uv-linux.tar.gz'), extract: fakeExtract(seen) });
  } catch { /* expected */ }
  assert.deepStrictEqual(seen, [], 'an unverified archive was extracted');
});

test('an unknown platform is refused, naming the ones that exist', () => {
  assert.throws(
    () => rt.acquireRuntime({ out: tmpDir('bad'), platforms: ['darwin-arm64'], pins: FIXTURE_PINS, fetch: fakeFetch(), extract: fakeExtract([]) }),
    /unknown runtime platform "darwin-arm64".*linux-x64, win-x64/s
  );
});

// ─── the real pins ───────────────────────────────────────────────────────────

test('the shipped pins cover both platforms with uv, and no interpreter', () => {
  assert.deepStrictEqual(Object.keys(rt.RUNTIME_PINS).sort(), ['linux-x64', 'win-x64']);
  for (const p of rt.PLATFORMS) {
    assert.deepStrictEqual(Object.keys(rt.RUNTIME_PINS[p]).sort(), ['uv'],
      `${p} pins something other than uv; an interpreter cannot travel in an npm tarball`);
    for (const key of ['uv']) {
      const pin = rt.RUNTIME_PINS[p][key];
      assert.ok(pin, `${p} has no ${key} pin`);
      assert.ok(/^[0-9a-f]{64}$/.test(pin.sha256), `${p} ${key}: SHA-256 is not 64 hex characters`);
      assert.ok(pin.url.startsWith('https://github.com/astral-sh/'), `${p} ${key}: unexpected source ${pin.url}`);
      assert.ok(pin.url.endsWith(pin.archive), `${p} ${key}: the URL does not end in the recorded archive name`);
      assert.ok(pin.version, `${p} ${key}: no version`);
    }
  }
  // The interpreter is gone from the bundle but NOT from the requirements.
  // Story 39.14 REMOVED REQUIRED_PYTHON rather than widening it: the supported
  // set is a property of the wheels that were actually built, so it is read
  // from the wheelhouse manifest. A constant here would be a second source
  // that drifts from the wheels the moment the build changes - which is how
  // `4.0.0-beta.4` shipped refusing every machine without a 3.11.
  assert.strictEqual(rt.REQUIRED_PYTHON, undefined,
    'a hardcoded supported version is back; it must come from readPythonSupport');
});

test('the pinned hashes are distinct (no copy-paste between platforms)', () => {
  const all = rt.PLATFORMS.map((p) => rt.RUNTIME_PINS[p].uv.sha256);
  assert.strictEqual(new Set(all).size, 2, 'two pins share a hash, so at least one is wrong');
});

test('findPython reports what uv said rather than deciding for itself', () => {
  const req = '>=3.11,<3.14';
  const found = rt.findPython({ run: () => ({ status: 0, stdout: '/usr/bin/python3.12\n' }), uv: 'uv', required: req });
  assert.deepStrictEqual(found, { found: true, selected: '/usr/bin/python3.12' });

  const missing = rt.findPython({ run: () => ({ status: 1, stderr: 'No interpreter found for >=3.11,<3.14' }), uv: 'uv', required: req });
  assert.strictEqual(missing.found, false);
  assert.match(missing.reason, /No interpreter found/, "uv's own words must reach the refusal");

  // FR304: one uv runner. A findPython that spawned uv itself would be a
  // second one, and the install fixtures - which inject a runner - could not
  // see it at all.
  assert.throws(() => rt.findPython({ uv: 'uv', required: req }), /needs a runner for uv/);

  // Story 39.14: `required` has NO default. A default would be the hardcoded
  // version returning through the side door, and it would be wrong silently -
  // the caller would get a confident preflight against the wrong set.
  assert.throws(() => rt.findPython({ run: () => ({ status: 0, stdout: '/x' }), uv: 'uv' }),
    /needs the required Python/);
});

test('findPython asks uv for the REQUIRED version, not whatever it fancies', () => {
  let argv = null;
  rt.findPython({ run: (a) => { argv = a; return { status: 0, stdout: '/x' }; }, uv: 'uv', required: '>=3.11,<3.14' });
  // POSITIONAL, and the whole range. `uv python find` with no argument ignores
  // UV_PYTHON entirely and returns the newest interpreter it can see, so the
  // specifier has to be the argument or the preflight checks nothing.
  assert.deepStrictEqual(argv, ['python', 'find', '>=3.11,<3.14']);

  // And it asks for what it is GIVEN, rather than a set it knows itself.
  rt.findPython({ run: (a) => { argv = a; return { status: 0, stdout: '/x' }; }, uv: 'uv', required: '>=3.12,<3.15' });
  assert.deepStrictEqual(argv, ['python', 'find', '>=3.12,<3.15']);
});

test('hostPlatform names this machine only when it is a target', () => {
  const h = rt.hostPlatform();
  assert.ok(h === '' || rt.PLATFORMS.includes(h), `hostPlatform returned ${JSON.stringify(h)}`);
  if (process.platform === 'linux' && process.arch === 'x64') assert.strictEqual(h, 'linux-x64');
  if (process.platform === 'win32' && process.arch === 'x64') assert.strictEqual(h, 'win-x64');
});

test('findPython reports, rather than claims, when it cannot ask', () => {
  // Replaces Story 39.1's checkHostInterpreter, which ran the BUNDLED
  // interpreter. There is none to run; the equivalent honesty requirement is
  // that a uv it cannot reach produces a reason, not a false negative dressed
  // as a verdict.
  const r = rt.findPython({ run: () => { throw new Error('uv is not here'); }, uv: 'uv', required: '>=3.11,<3.14' });
  assert.strictEqual(r.found, false, 'claimed to have found an interpreter it never asked about');
  assert.ok(r.reason && r.reason.length > 5, 'no reason given');
  assert.match(r.reason, /uv is not here/, 'the underlying cause is swallowed');
});

test('every findPython call site passes `required`', () => {
  // Making `required` mandatory turns a silently wrong answer into a thrown
  // error, which is the right trade — but only if no call site is left
  // throwing. `lib/bundle.js`'s build-host report was, and nothing caught it
  // until a real `bundle build` ran, because that path needs the network and
  // uv. This is a static check, and it is honest about being one: it reads
  // the call sites rather than executing them.
  const dir = path.join(__dirname, '..', 'lib');
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!/^(node_modules|dist|bmad-cache|bmad-extension-plugin)$/.test(e.name)) walk(p); }
      else if (e.name.endsWith('.js')) files.push(p);
    }
  };
  walk(dir);
  const bad = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/(?<!function\s)findPython\(\{/g)) {
      // The call ends at the matching close; `required:` must be inside it.
      const slice = text.slice(m.index, m.index + 600);
      const end = slice.indexOf('});');
      const call = end === -1 ? slice : slice.slice(0, end);
      if (!/\brequired\s*:/.test(call)) {
        const line = text.slice(0, m.index).split('\n').length;
        bad.push(`${path.relative(dir, f)}:${line}`);
      }
    }
  }
  assert.deepStrictEqual(bad, [], `findPython called without a required Python at ${bad.join(', ')}`);
});

for (const c of cleanup) { try { fs.rmSync(c, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ } }
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
