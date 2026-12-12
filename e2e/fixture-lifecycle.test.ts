import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Page } from '@playwright/test';
import { startHarness, type Harness } from './harness';
import { withFixturePages } from './fixture-lifecycle';

let harness: Harness;
before(async () => {
  harness = await startHarness(`document.getElementById('root').innerHTML = '<main data-ready="1">Public lifecycle fixture</main>';`);
});
after(async () => { await harness?.close(); });

test('SHR-008: actual acquired pages close after injected navigation and readiness failures', async t => {
  // These are explicit wrapper-boundary faults, never claims of naturally reproduced browser failures.
  // The source-callback Node control separately checks actual old/new owning code under those faults.
  for (const stage of ['navigation-wrapper', 'readiness-wrapper', 'second-acquisition-wrapper', 'paired-body-wrapper', 'success'] as const) {
    const baselineContexts = harness.browser.contexts().length;
    const acquired: Page[] = [], closeEvents: Page[] = [];
    const primary = Object.freeze({ publicLifecycleFault: stage });
    let thrown: unknown, returned = false;
    try {
      await withFixturePages({ origin: harness.address, diagnostic: message => t.diagnostic(message) }, async owner => {
        const page = owner.own(await harness.browser.newPage({ viewport: { width: 390, height: 844 } }));
        acquired.push(page); page.on('close', () => closeEvents.push(page));
        if (stage === 'navigation-wrapper') await Promise.reject(primary);
        await page.goto(harness.address); // Original default profile and navigation deadline; no retry.
        if (stage === 'readiness-wrapper') await Promise.reject(primary);
        await page.waitForSelector('[data-ready="1"]', { timeout: 10000 });
        // This rejects before the second creation returns a handle: only the first page is known here.
        if (stage === 'second-acquisition-wrapper') await Promise.reject(primary);
        if (stage === 'paired-body-wrapper') {
          const second = owner.own(await harness.browser.newPage({ viewport: { width: 390, height: 844 } }));
          acquired.push(second); second.on('close', () => closeEvents.push(second));
          await second.goto(harness.address);
          await second.waitForSelector('[data-ready="1"]', { timeout: 10000 });
          await Promise.reject(primary); // Two genuine owned convenience pages, then an explicit body-boundary fault.
        }
        await owner.close(page);
      });
      returned = true;
    } catch (error) { thrown = error; }
    assert.equal(returned, stage === 'success', `${stage}: the intended result is retained`);
    if (stage !== 'success') assert.strictEqual(thrown, primary, `${stage}: exact fault identity`);
    const expectedPages = stage === 'paired-body-wrapper' ? 2 : 1;
    assert.equal(acquired.length, expectedPages);
    assert.equal(closeEvents.length, expectedPages, `${stage}: one actual close event per owned page`);
    assert.equal(acquired.every(page => page.isClosed()), true, `${stage}: every actual owned page is closed`);
    assert.equal(harness.browser.contexts().length, baselineContexts, `${stage}: convenience context is reclaimed`);
    t.diagnostic(JSON.stringify({ schema: 'fixture-lifecycle-browser-control/1', stage, acquired: acquired.length,
      actual_close_events: closeEvents.length, actual_closed: acquired.every(page => page.isClosed()),
      contexts_before: baselineContexts, contexts_after: harness.browser.contexts().length }));
  }
});
