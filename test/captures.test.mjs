import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCaptureRecorder, CaptureEvidenceError, writeCaptureCompletion } from '../gate/captures.mjs';
import { captureIndex } from '../gate/run.mjs';

const external = process.env.CAOS_TEMP_ROOT || process.env.RUNNER_TEMP;
if (!external) throw new Error('Capture tests require explicit CAOS_TEMP_ROOT or CI RUNNER_TEMP');
mkdirSync(external, { recursive: true });
const work = mkdtempSync(join(external, 'shell-capture-contract-'));
// Actual original blank2x2 Chromium153.0.8010.12 viewport,94bytes; no scientific data.
const png = readFileSync(new URL('./fixtures/capture-2x2.png', import.meta.url));
const requested = { kind: 'normal', route: '/app', mode: '390x844 light en', trail: '', width: 390, height: 844, theme: 'light', lang: 'en', wide_font: false, subject: null };
const actual = { url: 'http://127.0.0.1/app?case=one', case_id: 'one', group: 'measure', subview: null, theme: 'light', lang: 'en', width: 390, height: 844, tabs: ['measure'] };
function setup(name, maxFailureCaptures = 40) {
  const out = join(work, name), failures = [];
  return { out, failures, recorder: createCaptureRecorder({ out, maxFailureCaptures, onFailure: (at, message) => failures.push({ at, message }) }) };
}
const shot = (recorder, overrides = {}) => recorder.capture({ requested, observe: async () => actual, screenshot: async () => png, ...overrides });
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

test('different executive trails, normal/wide Focus and repeated states retain every image and exact descriptor', async () => {
  const { out, recorder, failures } = setup('retained');
  for (const trail of ['pain', 'current', 'proposal']) await shot(recorder, { requested: { ...requested, kind: 'flipcard-open', trail } });
  for (const wide_font of [false, true]) await shot(recorder, { requested: { ...requested, kind: 'focus', wide_font } });
  await shot(recorder); await shot(recorder);
  const evidence = recorder.finalize();
  assert.equal(failures.length, 0);
  assert.equal(evidence.reference.images, 7);
  assert.equal(evidence.reference.succeeded, 7);
  assert.equal(new Set(evidence.records.map((row) => row.image.path)).size, 7);
  assert.equal(evidence.records[4].image.path.endsWith('_wide.png'), true);
  for (const row of evidence.records) {
    const bytes = readFileSync(join(out, row.image.path));
    assert.deepEqual(bytes, png);
    assert.equal(row.image.sha256, hash(bytes));
  }
  assert.deepEqual(evidence.records.slice(0, 3).map((r) => r.requested.trail), ['pain', 'current', 'proposal']);
  const manifest = readFileSync(join(out, 'captures.jsonl'));
  assert.equal(evidence.reference.sha256, hash(manifest));
  assert.equal(JSON.parse(manifest.toString().trim().split('\n').at(-1)).event, 'verified');
});

test('actual screenshot rejection becomes a recorded evidence failure with no invented image', async () => {
  const { recorder, failures } = setup('screenshot-failure');
  const row = await shot(recorder, { screenshot: async () => { throw new Error('explicit browser screenshot rejection'); } });
  assert.equal(row.status, 'failed'); assert.equal(row.image, null);
  assert.match(row.error, /explicit browser screenshot rejection/);
  assert.equal(failures.length, 1);
  assert.equal(recorder.finalize().reference.failed, 1);
});

test('empty, truncated and CRC-damaged PNG bytes never become accepted captures', async () => {
  const { recorder, failures } = setup('invalid-png');
  const badCrc = Buffer.from(png); badCrc[29] ^= 1;
  for (const bytes of [Buffer.alloc(0), png.subarray(0, png.length - 4), badCrc]) {
    const row = await shot(recorder, { screenshot: async () => bytes });
    assert.equal(row.status, 'failed'); assert.equal(row.image, null);
  }
  assert.equal(failures.length, 3);
  assert.equal(recorder.finalize().reference.images, 0);
});

test('an identity-changing screenshot retains its failed image and both actual observations in the index', async () => {
  const { recorder, failures } = setup('state-change'); let calls = 0;
  const row = await shot(recorder, { observe: async () => ({ ...actual, case_id: calls++ ? 'two' : 'one' }) });
  assert.equal(row.status, 'failed'); assert.ok(row.image);
  assert.equal(row.before.case_id, 'one'); assert.equal(row.after.case_id, 'two');
  const evidence = recorder.finalize();
  assert.equal(evidence.reference.images, 1); assert.equal(evidence.reference.succeeded, 0);
  const report = { failures: [], expectBrand: 'test', base: 'http://127.0.0.1', ok: false, states: 1, captureManifest: evidence.reference };
  const html = captureIndex(report, [row.image.path.slice(6)], evidence.records);
  assert.ok(html.includes(row.image.path)); assert.ok(html.includes(row.image.sha256));
  assert.ok(html.includes('one')); assert.ok(html.includes('two')); assert.ok(html.includes('Capture manifest'));
  assert.equal(failures.length, 1);
});

test('only extra failure captures are capped and every skipped attempt is explicit', async () => {
  const { recorder } = setup('cap', 1); let screenshots = 0;
  const call = (failure) => shot(recorder, { failure, screenshot: async () => { screenshots++; return png; } });
  assert.equal((await call(true)).status, 'succeeded'); const skipped = await call(true);
  assert.equal((await call(false)).status, 'succeeded'); assert.equal((await call(false)).status, 'succeeded');
  assert.equal(skipped.status, 'skipped'); assert.equal(skipped.image, null);
  assert.equal(screenshots, 3);
  assert.deepEqual(recorder.finalize().reference.skipped, 1);
});

test('an exclusive destination collision preserves prior bytes and fails final unclaimed-file verification', async () => {
  const { out, recorder, failures } = setup('collision');
  const target = join(out, 'shots/app_000001_normal_390x844_light_en.png');
  writeFileSync(target, 'prior evidence');
  const row = await shot(recorder);
  assert.equal(row.status, 'failed'); assert.equal(row.image, null);
  assert.match(row.error, /EEXIST/);
  assert.equal(readFileSync(target, 'utf8'), 'prior evidence');
  assert.equal(recorder.finalize().reference.complete, false);
  assert.equal(failures.length, 2);
});

for (const mode of ['changed', 'missing', 'extra', 'manifest']) test(`finalization rejects ${mode} retained evidence before a verdict is accepted`, async () => {
  const { out, recorder, failures } = setup(`verify-${mode}`);
  const row = await shot(recorder);
  assert.equal(row.status, 'succeeded');
  if (mode === 'changed') writeFileSync(join(out, row.image.path), 'changed');
  if (mode === 'missing') renameSync(join(out, row.image.path), join(out, 'removed.png'));
  if (mode === 'extra') writeFileSync(join(out, 'shots/unclaimed.png'), png);
  if (mode === 'manifest') writeFileSync(join(out, 'captures.jsonl'), '{}\n');
  assert.equal(recorder.finalize().reference.complete, false);
  assert.equal(failures.length, 1);
});

test('a manifest append failure is typed fatal and leaves no completion marker', async () => {
  const { out, recorder } = setup('manifest-fatal');
  renameSync(join(out, 'captures.jsonl'), join(out, 'retained.jsonl'));
  mkdirSync(join(out, 'captures.jsonl'));
  await assert.rejects(shot(recorder), CaptureEvidenceError);
  assert.equal(existsSync(join(out, 'gate-report.json')), false);
});

test('freshness refusal preserves interrupted evidence before opening another capture writer', async () => {
  const { out, recorder } = setup('freshness'); assert.equal((await shot(recorder)).status, 'succeeded');
  const before = readFileSync(join(out, 'captures.jsonl'));
  const names = readdirSync(join(out, 'shots'));
  assert.throws(() => createCaptureRecorder({ out, onFailure: () => {} }), /fresh --out/);
  assert.deepEqual(readFileSync(join(out, 'captures.jsonl')), before);
  assert.deepEqual(readdirSync(join(out, 'shots')), names);
});

test('index write failure cannot leave an accepted report and report success is the last marker', () => {
  const out = join(work, 'completion'); mkdirSync(out); mkdirSync(join(out, 'index.html'));
  assert.throws(() => writeCaptureCompletion(out, { ok: true }, 'index'));
  assert.equal(existsSync(join(out, 'gate-report.json')), false);
  const good = join(work, 'completion-good'); mkdirSync(good);
  writeCaptureCompletion(good, { ok: true }, 'index');
  assert.equal(readFileSync(join(good, 'index.html'), 'utf8'), 'index');
  assert.deepEqual(JSON.parse(readFileSync(join(good, 'gate-report.json'), 'utf8')), { ok: true });
  assert.throws(() => writeCaptureCompletion(good, { ok: false }, 'different'), /not fresh/);
});
