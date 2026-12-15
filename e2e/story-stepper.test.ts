import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { startHarness } from './harness.ts';

test('SHW-076 mobile StoryFrame tabs snap as complete readable steps', async () => {
  const captureBase = process.env.CAOS_TEMP_ROOT ? resolve(process.env.CAOS_TEMP_ROOT) : tmpdir();
  const captureDir = await mkdtemp(join(captureBase, 'shell-262-story-stepper-'));
  type Layout = {
    viewport: { left:number; right:number };
    controls: { text:string|null; left:number; right:number; width:number }[];
    row: { left:number; right:number; width:number; scrollLeft:number };
    active: { left:number; right:number; width:number; selected:string|null; current:string|null; text:string|null; scrollCut:number };
    textRects: { left:number; right:number; top:number; bottom:number }[];
    visible: { step:number; left:number; right:number; intersects:boolean; fullyVisible:boolean }[];
    pageOverflow:boolean;
  };
  const captures: { file: string; sha256: string; width: number; lang: string; theme: string; layout?: Layout }[] = [];
  await mkdir(captureDir, { recursive: true });
  const h = await startHarness(`
    import React, { useEffect, useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter, useLocation, useNavigate } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    import { useLangStore } from './src/lib/lang';
    const verbs = [
      { en: 'Read the case', es: 'Leer el caso' },
      { en: 'Compare the evidence', es: 'Comparar la evidencia' },
      { en: 'Find the turning point', es: 'Encontrar el punto de inflexión' },
      { en: 'Inspect the model assumptions', es: 'Inspeccionar los supuestos del modelo' },
      { en: 'Review the complete sensitivity analysis', es: 'Revisar el análisis completo de sensibilidad' },
      { en: 'Inspect all documented evidence for the final decision', es: 'Inspeccionar toda la evidencia documentada para la decisión final' },
    ];
    function App() {
      const [count, setCount] = useState(6);
      const location = useLocation(), navigate = useNavigate();
      useEffect(() => {
        (window as any).setStoryProfile = (lang: 'en' | 'es', theme: 'light' | 'dark', nextCount: 3 | 6) => {
          useLangStore.getState().setLang(lang);
          document.documentElement.setAttribute('data-theme', theme);
          setCount(nextCount);
          navigate('/story/step-1');
        };
        (window as any).goToStoryStep = (step: number) => navigate('/story/step-' + step);
      }, [navigate]);
      const activeId = location.pathname.split('/').pop() || 'step-1';
      const steps = verbs.slice(0, count).map((verb, i) => ({ id: 'step-' + (i + 1), number: i + 1, verb,
        headline: { en: 'Evidence from the same observed history', es: 'Evidencia de la misma historia observada' },
        summary: 'Recorded case', href: '/story/step-' + (i + 1), accent: 1, stage: <p>Actual stage</p>, panel: <p>Evidence panel</p> }));
      return <StoryFrame steps={steps} activeId={activeId} onStepChange={(id) => navigate('/story/' + id)} />;
    }
    createRoot(document.getElementById('root')!).render(<MemoryRouter initialEntries={['/story/step-1']}><App /></MemoryRouter>);
  `);
  try {
    const page = await h.browser.newPage();
    await page.goto(h.address);
    const tabs = page.locator('[data-story-link]');
    await tabs.last().waitFor();
    for (const width of [320, 360, 390, 430, 520]) for (const lang of ['en', 'es']) for (const theme of ['light', 'dark']) for (const count of [3, 6]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(({ lang, theme, count }) => (window as any).setStoryProfile(lang, theme, count), { lang, theme, count });
      await page.waitForFunction((n) => document.querySelectorAll('[data-story-link]').length === n && document.querySelector('[data-story-step="step-1"]'), count);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const check = async (index: number, method: string) => {
        const result = await page.evaluate((i) => {
          const row = document.querySelector('.caos-story-stepper')!.getBoundingClientRect();
          const links = [...document.querySelectorAll('[data-story-link]')];
          const tab = links[i] as HTMLElement;
          const rect = tab.getBoundingClientRect();
          const verb = tab.querySelector('.caos-story-step-verb')!;
          const range = document.createRange(); range.selectNodeContents(verb);
          const textRects = [...range.getClientRects()].map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }));
          const visible = links.map((node, step) => {
            const r = node.getBoundingClientRect();
            const intersects = Math.min(r.right, row.right) - Math.max(r.left, row.left) > 1;
            return { step, left: r.left, right: r.right, intersects, fullyVisible: r.left >= row.left - 1 && r.right <= row.right + 1 };
          }).filter(item => item.intersects);
          const controls = [...document.querySelectorAll('.caos-story-controls button')].map(node => {
            const r = node.getBoundingClientRect();
            return { text: node.textContent, left: r.left, right: r.right, width: r.width };
          });
          return { viewport: { left: 0, right: innerWidth }, controls, row: { left: row.left, right: row.right, width: row.width, scrollLeft: (document.querySelector('.caos-story-stepper') as HTMLElement).scrollLeft }, active: { left: rect.left, right: rect.right, width: rect.width,
            selected: tab.getAttribute('aria-selected'), current: tab.getAttribute('aria-current'), text: verb.textContent,
            scrollCut: verb.scrollWidth - verb.clientWidth }, textRects, visible,
            pageOverflow: document.documentElement.scrollWidth > innerWidth };
        }, index);
        assert.equal(result.active.selected, 'true', `${width}px ${lang}/${theme} ${method}: active tab ${index + 1} is selected`);
        assert.equal(result.active.current, 'step', `${width}px ${lang}/${theme} ${method}: active tab has current-step semantics`);
        assert.ok(result.active.left >= result.row.left - 1 && result.active.right <= result.row.right + 1,
          `${width}px ${lang}/${theme} ${method}: active tab is complete in the scrollport (${result.active.left}–${result.active.right}; row ${result.row.left}–${result.row.right})`);
        assert.ok(result.textRects.length > 0 && result.textRects.every(r => r.left >= result.row.left - 1 && r.right <= result.row.right + 1),
          `${width}px ${lang}/${theme} ${method}: full verb text is visible (${JSON.stringify(result.textRects)})`);
        assert.ok(result.visible.every(item => item.fullyVisible),
          `${width}px ${lang}/${theme} ${method}: no neighbouring tab label is cut at the scrollport edge (${JSON.stringify(result.visible)})`);
        assert.ok(result.controls.every(item => item.left >= result.viewport.left - 1 && item.right <= result.viewport.right + 1),
          `${width}px ${lang}/${theme} ${method}: every previous/play/next control is fully visible (${JSON.stringify(result.controls)})`);
        assert.ok(result.active.scrollCut <= 0, `${width}px ${lang}/${theme} ${method}: active verb is not clipped`);
        assert.equal(result.pageOverflow, false, `${width}px ${lang}/${theme} ${method}: the document does not scroll horizontally`);
        return result;
      };

      for (let i = 0; i < count; i++) {
        await tabs.nth(i).click();
        await page.waitForFunction((n) => document.querySelector(`[data-story-step="step-${n}"]`), i + 1);
        await check(i, 'pointer');
        await tabs.nth(i).focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction((n) => document.querySelector(`[data-story-step="step-${n}"]`), i + 1);
        await check(i, 'keyboard Enter');
        await page.evaluate((step) => (window as any).goToStoryStep(step), i + 1);
        await page.waitForFunction((n) => document.querySelector(`[data-story-step="step-${n}"]`), i + 1);
        await check(i, 'direct route');
        if (width === 320 && count === 6 && i === count - 1) {
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          const layout = await check(i, 'native capture');
          const file = `phone-320-${lang}-${theme}-step-6.png`;
          const png = await page.screenshot({ path: join(captureDir, file) });
          captures.push({ file, sha256: createHash('sha256').update(png).digest('hex'), width, lang, theme, layout });
        }
      }
      await page.getByRole('button', { name: lang === 'en' ? 'Previous step' : 'Paso anterior' }).click();
      await page.waitForFunction((n) => document.querySelector(`[data-story-step="step-${n}"]`), count - 1);
      await check(count - 2, 'Previous control');
      await page.getByRole('button', { name: lang === 'en' ? 'Next step' : 'Paso siguiente' }).click();
      await page.waitForFunction((n) => document.querySelector(`[data-story-step="step-${n}"]`), count);
      await check(count - 1, 'Next control');
      const resizedWidth = width === 520 ? 320 : [320, 360, 390, 430, 520][[320, 360, 390, 430, 520].indexOf(width) + 1]!;
      await page.setViewportSize({ width: resizedWidth, height: 844 });
      await page.waitForFunction(() => {
        const row = document.querySelector('.caos-story-stepper')?.getBoundingClientRect();
        const active = document.querySelector('.caos-story-step[aria-current="step"]')?.getBoundingClientRect();
        return Boolean(row && active && Math.abs(active.left - row.left) <= 1);
      });
      await check(count - 1, `resize to ${resizedWidth}px`);
    }
    await page.close();
    await writeFile(join(captureDir, 'captures.json'), JSON.stringify({ captures }, null, 2));
    console.log(`SHW-076 native phone captures: ${captureDir}`);
  } finally { await h.close(); }
});

test('SHW-055 six story tabs stay on one reachable row at mobile tablet and desktop widths', async () => {
  const h = await startHarness(`
    import React, { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    function App() {
      const [activeId, setActive] = useState('step-1');
      const steps = Array.from({ length: 6 }, (_, i) => ({ id: 'step-' + (i + 1), number: i + 1,
        verb: 'Inspect the evidence', headline: 'Six steps share one observed history', summary: 'Recorded case',
        href: '/story/' + (i + 1), accent: 1, stage: <p>Actual stage</p>, panel: <p>Evidence panel</p> }));
      return <MemoryRouter><StoryFrame steps={steps} activeId={activeId} onStepChange={setActive} /></MemoryRouter>;
    }
    createRoot(document.getElementById('root')!).render(<App />);
  `);
  try {
    const page = await h.browser.newPage();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1024 });
      await page.goto(h.address);
      const tabs = page.locator('[data-story-link]');
      await tabs.last().waitFor();
      const tops = await tabs.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
      assert.ok(Math.max(...tops) - Math.min(...tops) < 1, `all six tabs share a row at ${width}px`);
      for (let i = 0; i < 6; i++) {
        await tabs.nth(i).click();
        assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true');
      }
      await page.locator('[data-story]').focus();
      await page.keyboard.press('Home');
      assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
      await page.keyboard.press('End');
      assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
    await page.close();
  } finally { await h.close(); }
});

test('SHW-058 a panel taller than the layout never shrinks or cuts the step row (known defect 57)', async () => {
  // .caos-story is a flex column; the layout's basis is its content, so a tall panel overflowed the column and every item
  // shrank in proportion. The stepper scrolls on x, so its automatic minimum height is 0: it lost 4 to 6 px (ChancaDEM, G5).
  const h = await startHarness(`
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    const tall = new URLSearchParams(location.search).get('tall') === '1';
    const steps = Array.from({ length: 5 }, (_, i) => ({ id: 'step-' + (i + 1), number: i + 1,
      verb: 'Inspect the evidence', headline: 'Five steps share one observed history', summary: 'Recorded case',
      href: '/story/' + (i + 1), accent: 1, stage: <p>Actual stage</p>,
      panel: <div style={{ height: tall ? 3000 : 40 }}>Evidence panel</div> }));
    createRoot(document.getElementById('root')!).render(
      <MemoryRouter><div style={{ height: '700px', display: 'flex', flexDirection: 'column' }}>
        <StoryFrame steps={steps} activeId="step-1" onStepChange={() => {}} />
      </div></MemoryRouter>);
  `);
  try {
    const page = await h.browser.newPage();
    for (const width of [1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const measure = async (tall: boolean) => {
        await page.goto(`${h.address}?tall=${tall ? 1 : 0}`);
        await page.locator('[data-story-link]').last().waitFor();
        return page.locator('.caos-story-stepper').evaluate((el) => ({ height: el.getBoundingClientRect().height, cut: el.scrollHeight - el.clientHeight }));
      };
      const short = await measure(false);
      const tall = await measure(true);
      assert.ok(Math.abs(tall.height - short.height) < 0.5, `the step row keeps its height under a tall panel at ${width}px: ${short.height} then ${tall.height}`);
      assert.ok(tall.cut <= 0, `the step row is not cut under a tall panel at ${width}px (${tall.cut} px hidden)`);
    }
    await page.close();
  } finally { await h.close(); }
});

test('SHW-062 at a phone width every step verb of the story stepper is whole and every step is reachable (review m4)', async () => {
  // ChancaDEM on 0.23.2: at 390 px the 90 px columns cut the verbs to "M...", "Mi...", "Re..." and steps 4 and 5 sat off-screen.
  const h = await startHarness(`
    import React, { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    import { useLangStore } from './src/lib/lang';
    const lang = new URLSearchParams(location.search).get('lang') === 'es' ? 'es' : 'en';
    useLangStore.setState({ lang });
    const verbs = [
      { en: 'Measure', es: 'Medir' }, { en: 'Look inside', es: 'Mirar dentro' }, { en: 'Solve', es: 'Resolver' },
      { en: 'Compare', es: 'Comparar' }, { en: 'Operate', es: 'Operar' }, { en: 'Inspect the evidence', es: 'Inspeccionar la evidencia' },
    ];
    function App() {
      const [activeId, setActive] = useState('step-1');
      const steps = verbs.map((verb, i) => ({ id: 'step-' + (i + 1), number: i + 1, verb,
        headline: 'Six steps share one observed history', summary: 'Recorded case',
        href: '/story/' + (i + 1), accent: 1, stage: <p>Actual stage</p>, panel: <p>Evidence panel</p> }));
      return <MemoryRouter><StoryFrame steps={steps} activeId={activeId} onStepChange={setActive} /></MemoryRouter>;
    }
    createRoot(document.getElementById('root')!).render(<App />);
  `);
  try {
    const page = await h.browser.newPage();
    for (const width of [320, 390]) for (const lang of ['en', 'es']) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${h.address}?lang=${lang}`);
      const tabs = page.locator('[data-story-link]');
      await tabs.last().waitFor();
      const verbs = await page.locator('.caos-story-step-verb').evaluateAll((nodes) => nodes.map((n) => ({ text: (n as HTMLElement).innerText, cut: n.scrollWidth - n.clientWidth })));
      for (const verb of verbs) assert.ok(verb.cut <= 0, `${width} ${lang}: the verb "${verb.text}" is whole (${verb.cut} px cut)`);
      const tops = await tabs.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
      assert.ok(Math.max(...tops) - Math.min(...tops) < 1, `${width} ${lang}: the steps share one row`);
      const inView = async (i: number) => page.evaluate((index) => {
        const row = document.querySelector('.caos-story-stepper')!.getBoundingClientRect();
        const tab = document.querySelectorAll('[data-story-link]')[index]!.getBoundingClientRect();
        return tab.left >= row.left - 1 && tab.right <= row.right + 1 && tab.right <= innerWidth + 1;
      }, i);
      // the keyboard moves the row to the active step, so the last step is reachable without a pointer
      await page.locator('[data-story]').focus();
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
      assert.ok(await inView(5), `${width} ${lang}: End shows the last step whole inside the row`);
      await page.keyboard.press('Home');
      await page.waitForTimeout(400);
      assert.ok(await inView(0), `${width} ${lang}: Home shows the first step whole inside the row`);
      for (let i = 0; i < 6; i += 1) {
        await tabs.nth(i).click();
        assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true', `${width} ${lang}: step ${i + 1} is reachable by pointer`);
        await page.waitForTimeout(350);
        assert.ok(await inView(i), `${width} ${lang}: the active step ${i + 1} is shown whole inside the row`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width} ${lang}: no horizontal page scroll`);
    }
    await page.close();
  } finally { await h.close(); }
});

test('SHW-062 a step whose verb is wider than the phone row wraps inside the row, and End shows it whole (fonts of any width)', async () => {
  // 0.24.0's first candidate sized each phone step to its whole verb; Linux CI's wider system font made the last Spanish step
  // wider than a 320 px row, so no scroll could show it whole. A verb longer than any row must wrap inside a step capped at
  // the row's width, on every platform.
  const h = await startHarness(`
    import React, { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router';
    import { StoryFrame } from './src/workbench/StoryFrame';
    const verbs = ['Measure', 'Look inside', 'Solve', 'Inspect the evidence of the ten surveys of the campaign one by one'];
    function App() {
      const [activeId, setActive] = useState('step-1');
      const steps = verbs.map((verb, i) => ({ id: 'step-' + (i + 1), number: i + 1, verb,
        headline: 'Four steps share one observed history', summary: 'Recorded case',
        href: '/story/' + (i + 1), accent: 1, stage: <p>Actual stage</p>, panel: <p>Evidence panel</p> }));
      return <MemoryRouter><StoryFrame steps={steps} activeId={activeId} onStepChange={setActive} /></MemoryRouter>;
    }
    createRoot(document.getElementById('root')!).render(<App />);
  `);
  try {
    const page = await h.browser.newPage();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(h.address);
      const tabs = page.locator('[data-story-link]');
      await tabs.last().waitFor();
      await page.locator('[data-story]').focus();
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      const m = await page.evaluate(`(() => {
        const row = document.querySelector('.caos-story-stepper').getBoundingClientRect();
        const last = [...document.querySelectorAll('[data-story-link]')].pop();
        const box = last.getBoundingClientRect(), verb = last.querySelector('.caos-story-step-verb');
        return { rowLeft: row.left, rowRight: row.right, left: box.left, right: box.right, width: box.width, rowWidth: row.width,
                 cut: verb.scrollWidth - verb.clientWidth };
      })()`) as { rowLeft: number; rowRight: number; left: number; right: number; width: number; rowWidth: number; cut: number };
      assert.ok(m.width <= m.rowWidth + 1, `${width}: the long step is no wider than its row (${m.width} > ${m.rowWidth})`);
      assert.ok(m.left >= m.rowLeft - 1 && m.right <= m.rowRight + 1, `${width}: End shows the long step whole inside the row`);
      assert.ok(m.cut <= 0, `${width}: the long verb wraps, never cut (${m.cut} px)`);
    }
    await page.close();
  } finally { await h.close(); }
});
