import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startHarness } from './harness.ts';

test('SHW-077 disclosure preserves drawing and keeps phone evidence visible', async () => {
  const h = await startHarness(`
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    const steps = [1,2,3].map(n => ({id:String(n), number:n, verb:'Inspect', headline:'Inspect the real drawing',
      summary:'Recorded evidence', href:'/story/'+n, accent:1,
      stage:<svg id="subject" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30"/></svg>,
      panel:<button id="evidence-action">Inspect evidence</button> }));
    createRoot(document.getElementById('root')!).render(<MemoryRouter><StoryFrame steps={steps} activeId="1" onStepChange={()=>{}} panelLayout="disclosure"/></MemoryRouter>);
  `);
  try {
    const page = await h.browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(h.url);
    const toggle = page.locator('[data-story-panel-toggle]');
    await toggle.waitFor();
    const drawing = await page.locator('#subject').elementHandle();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('[data-stage-panel]').isVisible(), false);
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('[data-stage-panel]').isVisible(), true);
    assert.equal(await drawing!.evaluate(el => el.isConnected), true);
    await toggle.click();
    assert.equal(await page.locator('[data-stage-panel]').isVisible(), false);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-stage-panel]').waitFor({state:'visible'});
    assert.equal(await toggle.isVisible(), false);
    assert.equal(await drawing!.evaluate(el => el.isConnected), true);
    await page.close();
  } finally { await h.close(); }
});
