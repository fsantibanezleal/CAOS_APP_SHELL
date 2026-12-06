import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startHarness } from './harness.ts';

const evidence = process.env.CAOS_STORY_TABLET_EVIDENCE_DIR;
const widths = [390, 760, 761, 768, 900, 901, 1280];
const entry = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import { MemoryRouter } from 'react-router';
  import { AppShell } from './src/shell/AppShell';
  import { StoryFrame } from './src/workbench/StoryFrame';
  import { Stage } from './src/workbench/Stage';
  import { useLangStore } from './src/lib/lang';
  const query = new URLSearchParams(location.search), es = query.get('lang') === 'es';
  useLangStore.setState({ lang: es ? 'es' : 'en' });
  document.documentElement.lang = es ? 'es' : 'en';
  document.documentElement.dataset.theme = query.get('theme') || 'light';
  const ordinary = query.has('document');
  const config = { product: { name: 'Viewport fixture' }, routes: [], links: { github: 'https://github.com/fsantibanezleal/CAOS_APP_SHELL' },
    version: '0.26.005', license: 'MIT', visibility: 'public', contain: true, immersiveRoutes: ['/story'] };
  const controls = Array.from({ length: 23 }, (_, i) => <button key={i} data-evidence-row={i} style={{ display: 'block', width: '100%', minHeight: 60 }}>
    {es ? 'Método observado' : 'Observed method'} {i + 1}</button>);
  function Drawing() { return <Stage label={es ? 'Serie observada' : 'Observed series'}>{size =>
    <svg data-actual-drawing="" viewBox={'0 0 ' + size.width + ' ' + size.height} style={{ display: 'block', width: '100%', height: '100%' }}>
      <rect width={size.width} height={size.height} fill="var(--color-surface-2)" />
      <path d={'M 35 ' + (size.height - 35) + ' L ' + (size.width - 20) + ' ' + (size.height - 35)} stroke="var(--color-fg)" />
      <polyline points={[[.1,.7],[.25,.3],[.45,.6],[.65,.4],[.85,.2]].map(([x,y]) => [x * size.width,y * (size.height - 55)].join(',')).join(' ')} fill="none" stroke="var(--color-accent)" />
      <text data-axis-label="" x={size.width / 2} y={size.height - 10} fill="var(--color-fg)" textAnchor="middle">{es ? 'Índice observado' : 'Observed index'}</text>
    </svg>}</Stage>; }
  const steps = [1, 2, 3].map(number => ({ id: 's' + number, number, verb: es ? 'Comparar' : 'Compare',
    headline: es ? '23 métodos comparten la misma historia' : '23 methods share the same history',
    summary: es ? 'Inspecciona el gráfico y la evidencia.' : 'Inspect the plot and the evidence.', href: '/story/s' + number, accent: number,
    stage: <Drawing />, panel: <div data-evidence-list="">{controls}</div> }));
  createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[ordinary ? '/document' : '/story/s1']}>
    <AppShell config={config}>{ordinary ? <article className="page-body" data-document=""><h1>{es ? 'Documento' : 'Document'}</h1>{controls}</article>
      : <StoryFrame steps={steps} activeId="s1" onStepChange={() => {}} mobileStageMinHeight={620} />}</AppShell>
  </MemoryRouter>);
`;

test('SHW-071 immersive stories retain their viewport with tall evidence across tablet boundaries', async () => {
  if (evidence) await mkdir(evidence, { recursive: true });
  const h = await startHarness(entry), rows: unknown[] = [];
  try {
    const page = await h.browser.newPage();
    for (const width of widths) for (const lang of ['en', 'es']) for (const theme of ['light', 'dark']) {
      const where = `${width}-${lang}-${theme}`;
      await page.setViewportSize({ width, height: 1024 });
      await page.goto(`${h.address}?lang=${lang}&theme=${theme}`);
      await page.locator('[data-axis-label]').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
      const m = await page.evaluate(() => {
        const panel = document.querySelector<HTMLElement>('[data-stage-panel]')!;
        return { story: document.querySelector('[data-story]')!.getBoundingClientRect().toJSON(),
          drawing: document.querySelector('[data-actual-drawing]')!.getBoundingClientRect().toJSON(),
          axis: document.querySelector('[data-axis-label]')!.getBoundingClientRect().toJSON(),
          panelClient: panel.clientHeight, panelScroll: panel.scrollHeight, pageScroll: document.documentElement.scrollHeight,
          pageWidth: document.documentElement.scrollWidth };
      });
      rows.push({ where, ...m });
      assert.ok(m.pageWidth <= width + 1, `${where}: no horizontal document overflow`);
      if (width > 760) {
        assert.ok(m.story.top >= -1 && m.story.bottom <= 1025, `${where}: immersive story stays in viewport ${JSON.stringify(m)}`);
        assert.ok(m.drawing.top >= -1 && m.drawing.bottom <= 1025, `${where}: full drawing stays in viewport`);
        assert.ok(m.axis.bottom <= 1025, `${where}: actual x-axis label stays visible`);
        assert.ok(m.pageScroll <= 1025, `${where}: the document does not grow with evidence`);
        assert.ok(m.panelScroll > m.panelClient + 500, `${where}: tall evidence scrolls independently`);
      } else {
        assert.ok(m.story.height > 1024 && m.pageScroll > 1024, `${where}: phone story retains document flow`);
        assert.ok(m.drawing.height >= 618, `${where}: requested phone stage floor remains`);
      }
      const last = page.locator('[data-evidence-row="22"]');
      await last.scrollIntoViewIfNeeded();
      await last.click();
      const lastRect = await last.evaluate(el => el.getBoundingClientRect().toJSON());
      if (evidence) await page.screenshot({ path: join(evidence, `story-${where}.png`) });
      assert.ok(lastRect.top >= -1 && lastRect.bottom <= 1025, `${where}: final evidence control is reachable ${JSON.stringify(lastRect)}`);
      if (width > 760) assert.equal(await page.evaluate(() => document.documentElement.scrollTop), 0, `${where}: evidence scroll leaves document fixed`);
    }
    await page.close();
  } finally {
    if (evidence) await writeFile(join(evidence, 'story-geometry.json'), JSON.stringify(rows, null, 2));
    await h.close();
  }
});

test('SHW-071 nonimmersive documents retain tablet document flow', async () => {
  const h = await startHarness(entry);
  try {
    const page = await h.browser.newPage();
    for (const width of widths) for (const lang of ['en', 'es']) for (const theme of ['light', 'dark']) {
      const where = `${width}-${lang}-${theme}`;
      await page.setViewportSize({ width, height: 1024 });
      await page.goto(`${h.address}?document=1&lang=${lang}&theme=${theme}`);
      await page.locator('[data-document]').waitFor();
      assert.equal(await page.locator('.app-shell').evaluate(el => el.classList.contains('immersive')), false);
      const before = await page.evaluate(() => ({ document: document.documentElement.scrollHeight, main: document.querySelector('main')!.scrollHeight, mainClient: document.querySelector('main')!.clientHeight }));
      if (width <= 900) assert.ok(before.document > 1024, `${where}: ordinary tablet document still scrolls`);
      else assert.ok(before.main > before.mainClient, `${where}: desktop document retains contained scrolling`);
      const last = page.locator('[data-evidence-row="22"]');
      await last.click();
      assert.equal(await last.evaluate(el => { const b = el.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), true, `${where}: ordinary final control remains reachable`);
    }
    await page.close();
  } finally { await h.close(); }
});
