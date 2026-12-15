import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { chromium, type Page } from 'playwright';
import { runGate } from '../gate/run.mjs';
import { CaptureEvidenceError } from '../gate/captures.mjs';
import { buildFixture } from '../test/gate-fixture/build.mjs';

const external = process.env.CAOS_TEMP_ROOT || process.env.RUNNER_TEMP;
if (!external) throw new Error('Capture browser controls require explicit CAOS_TEMP_ROOT or CI RUNNER_TEMP');
mkdirSync(external, { recursive: true });
const work = mkdtempSync(join(external, 'shell-capture-browser-'));
const site = join(work, 'site');
before(async () => {
  assert.ok(resolve(site).startsWith(resolve(work) + sep));
  assert.equal(existsSync(site), false, 'the fixture builder only receives this new owned child');
  await buildFixture(site);
});
const base = { serve: site, routes: '/introduction', expectBrand: 'GateFixture', sizes: '1280x800', themes: 'light', langs: 'en', idleMs: 600, wideFont: false };
const events = (out: string) => readFileSync(join(out, 'captures.jsonl'), 'utf8').trim().split('\n').map((row) => JSON.parse(row));

// Inject only an explicit screenshot/filesystem fault at the actual browser boundary.
// The real browser, HTTP server, UI traversal, measurements and verdict all execute.
async function withScreenshotHook(hook: (page: Page) => Promise<void>, job: () => Promise<void>) {
  const original = chromium.launch;
  chromium.launch = async function (options) {
    const browser = await original.call(chromium, options);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async function (contextOptions) {
      const context = await newContext(contextOptions);
      const newPage = context.newPage.bind(context);
      context.newPage = async function () {
        const page = await newPage(), screenshot = page.screenshot.bind(page);
        page.screenshot = async function (options) {
          if (options?.type === 'png' && !options.clip) await hook(page);
          return screenshot(options);
        };
        return page;
      };
      return context;
    };
    return browser;
  };
  try { await job(); } finally { chromium.launch = original; }
}

test('actual gate retains real normal/wide Focus and executive captures with verified identity and index', { timeout: 600_000 }, async () => {
  const out = join(work, 'positive');
  const report = await runGate({ ...base, routes: '/app,/introduction', wideFont: true, wideFontSizes: '1280x800', out });
  assert.equal(report.ok, true, JSON.stringify(report.failures));
  assert.equal(report.captureManifest.complete, true);
  const records = events(out).filter((row) => row.event === 'finished');
  assert.ok(records.some((row) => row.requested.kind === 'flipcard-open'));
  assert.ok(records.some((row) => row.requested.kind === 'focus' && row.requested.wide_font));
  assert.ok(records.some((row) => row.requested.kind === 'focus' && !row.requested.wide_font));
  assert.equal(new Set(records.map((row) => row.image.path)).size, records.length);
  assert.equal(report.captures, records.length);
  const index = readFileSync(join(out, 'index.html'), 'utf8');
  for (const row of records) {
    const bytes = readFileSync(join(out, row.image.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.image.sha256);
    assert.deepEqual(row.before, row.after);
    assert.ok(index.includes(row.image.path)); assert.ok(index.includes(row.image.sha256));
  }
});

test('actual screenshot rejection makes G14/nonzero without an implicit extra failure screenshot', { timeout: 600_000 }, async () => {
  const out = join(work, 'screenshot-rejection'); let injected = false;
  await withScreenshotHook(async () => { if (!injected) { injected = true; throw new Error('explicit required screenshot rejection'); } }, async () => {
    const report = await runGate({ ...base, out });
    assert.equal(injected, true); assert.equal(report.ok, false);
    assert.equal(report.checks.G14, 1, JSON.stringify(report.failures));
    assert.ok(report.failures.every((row) => row.check === 'G14'), JSON.stringify(report.failures));
    const records = events(out).filter((row) => row.event === 'finished');
    assert.equal(records.filter((row) => row.status === 'failed' && row.image === null).length, 1);
    assert.equal(records.some((row) => row.requested.kind === 'failure'), false);
  });
});

test('actual late unclaimed-image verification changes verdict and counts before completion', { timeout: 600_000 }, async () => {
  const out = join(work, 'late-verification'); let injected = false;
  await withScreenshotHook(async () => { if (!injected) { injected = true; writeFileSync(join(out, 'shots/unclaimed.png'), 'explicit unclaimed evidence'); } }, async () => {
    const report = await runGate({ ...base, out });
    assert.equal(injected, true); assert.equal(report.ok, false);
    assert.equal(report.captureManifest.complete, false);
    assert.equal(report.checks.G14, 1, JSON.stringify(report.failures));
    assert.equal(JSON.parse(readFileSync(join(out, 'gate-report.json'), 'utf8')).ok, false);
    assert.ok(report.failures.some((row) => /unclaimed/.test(row.message)));
  });
});

test('actual flipcard manifest failure escapes the broad card catch and leaves no completion report', { timeout: 600_000 }, async () => {
  const out = join(work, 'fatal-card-manifest'); let injected = false;
  await withScreenshotHook(async (page) => {
    if (!injected && await page.evaluate(() => (window as unknown as { __caosGate: { cards(): { cards: { shown: boolean; open: boolean }[] } } }).__caosGate.cards().cards.some((card) => card.shown && card.open))) {
      injected = true;
      renameSync(join(out, 'captures.jsonl'), join(out, 'retained-before-fault.jsonl'));
      mkdirSync(join(out, 'captures.jsonl'));
    }
  }, async () => {
    await assert.rejects(runGate({ ...base, out }), CaptureEvidenceError);
    assert.equal(injected, true);
    assert.equal(existsSync(join(out, 'gate-report.json')), false);
  });
});
