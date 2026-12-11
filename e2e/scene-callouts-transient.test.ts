import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from '@playwright/test';
import { startHarness } from './harness.ts';

const ENTRY = `
  import React, { useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { flushSync } from 'react-dom';
  import { useLangStore } from './src/lib/lang';
  import { SceneCallouts } from './src/workbench/SceneCallouts';

  document.documentElement.lang = 'es';
  document.documentElement.dataset.theme = 'dark';
  useLangStore.setState({ lang: 'es' });
  const make = (id: string, index: number, wrapped = false) => ({
    id, eyebrow: { en: 'Drawing result', es: 'Resultado del plano' }, value: '12.4', unit: 'mm',
    state: 'selected', trend: 'up', anchor: { x: (index + 1) * .23, y: .8 },
    source: { en: 'Sheet 1', es: wrapped
      ? 'Procedencia de la revisión registrada y comprobada contra la hoja de referencia'
      : 'Hoja 1' },
  });
  const original = ['pressure', 'flow', 'width'].map((id, index) => make(id, index));
  const replacement = ['page', 'occurrence', 'proposal'].map((id, index) => make(id, index, true));
  const controls: any = window;

  // Delay delivery of native card observations only. Host observations and CSS layout still run normally.
  const NativeObserver = window.ResizeObserver;
  let held = false;
  let pending: (() => void)[] = [];
  const disconnectedBatches: (() => void)[] = [];
  window.ResizeObserver = class extends NativeObserver {
    constructor(callback: ResizeObserverCallback) {
      super((entries, observer) => {
        const deliver = () => callback(entries, observer);
        if (!entries[0]?.target.hasAttribute('data-caos-callout')) { deliver(); return; }
        this.lastCardDelivery = deliver;
        if (held) pending.push(deliver);
        else deliver();
      });
    }
    lastCardDelivery?: () => void;
    disconnect() {
      if (this.lastCardDelivery) disconnectedBatches.push(this.lastCardDelivery);
      super.disconnect();
    }
  };
  controls.hold = () => { held = true; };
  controls.release = () => {
    held = false;
    const deliveries = pending;
    pending = [];
    deliveries.forEach((deliver) => deliver());
  };
  controls.replayDisconnected = () => disconnectedBatches.splice(0).map((deliver) => deliver()).length;
  controls.reported = [];
  controls.resizeErrors = [];
  window.addEventListener('error', event => {
    if (event.message.includes('ResizeObserver loop')) controls.resizeErrors.push(event.message);
  });
  controls.afterCardChange = (action: string, value: unknown) => new Promise(resolve => {
    const target = document.querySelector('[data-caos-callout]')!;
    const before = target.getBoundingClientRect().height;
    const observer = new NativeObserver(() => {
      // The observer's initial notification can precede the actual root font transition in reduced motion.
      if (Math.abs(target.getBoundingClientRect().height - before) < .5) return;
      observer.disconnect();
      const cards = [...document.querySelectorAll('[data-caos-callout]')].filter(card =>
        card.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }));
      const rects = cards.map(card => card.getBoundingClientRect());
      resolve({
        visible: cards.length,
        overlap: rects.some((a, i) => rects.slice(i + 1).some(b =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5
          && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5)),
      });
    });
    observer.observe(target, { box: 'border-box' });
    controls.commit(action, value);
  });

  function Fixture() {
    const [items, setItems] = useState(original);
    const [width, setWidth] = useState('342px');
    const [placement, setPlacement] = useState<'anchored' | 'header'>('header');
    const [mounted, setMounted] = useState(true);
    const [unavailable, setUnavailable] = useState(false);
    controls.replace = () => setItems(replacement);
    controls.rename = () => setItems(current => current.map(item => ({ ...item, id: 'new-' + item.id })));
    controls.locale = () => {
      document.documentElement.lang = 'en';
      useLangStore.setState({ lang: 'en' });
    };
    controls.valueAndUnit = () => setItems(current => current.map(item => ({ ...item, value: '1250.75', unit: 'kPa' })));
    controls.value = (value: string) => setItems(current => current.map(item => ({ ...item, value })));
    controls.wrap = (wrapped: boolean) => setItems((wrapped ? replacement : original).map(item => ({ ...item })));
    controls.fontSensitiveSlots = () => setItems(original.map((item, index) => ({
      ...item, anchor: [{ x: .17, y: .881 }, { x: .5, y: .225 }, { x: .83, y: .470 }][index],
    })));
    controls.resize = () => setWidth('306px');
    controls.reorderAndAdd = () => setItems(current => [
      current[2], make('new-reading', 0, true), current[1], current[0],
    ]);
    controls.remove = () => setItems(current => current.filter(item => item.id !== 'new-reading'));
    controls.exchangeHeaderSlots = () => setItems(current => current.map(item => ({
      ...item, anchor: { ...item.anchor, x: item.anchor.x > .6 ? .23 : item.anchor.x + .23 },
    })));
    controls.anchorMotion = () => setItems(current => current.map(item => ({
      ...item, anchor: { x: item.anchor.x + .02, y: item.anchor.y - .01 },
    })));
    controls.anchor = () => {
      setPlacement('anchored');
      setItems(current => current.map((item, index) => ({ ...item, anchor: { x: .3, y: .18 + index * .24 } })));
    };
    controls.mount = (value: boolean) => setMounted(value);
    controls.unavailable = (value: boolean) => setUnavailable(value);
    controls.fontSize = (value: string) => { document.documentElement.style.fontSize = value; };
    controls.clear = () => setItems([]);
    controls.commit = (action: string, value: unknown) => flushSync(() => controls[action](value));
    return <div data-unavailable={unavailable || undefined} style={{ position: 'relative', width, height: 680 }}>
      <style>{'[data-unavailable] .caos-scene-callout:first-of-type { display: none; }'}</style>
      <div data-drawing="" style={{ position: 'absolute', inset: 0 }}>Reference drawing</div>
      {mounted && <SceneCallouts items={items} placement={placement} onLayout={({ bandHeight }) => controls.reported.push(bandHeight)} />}
    </div>;
  }
  createRoot(document.getElementById('root')!).render(<Fixture />);
`;

async function frames(page: Page, count: number) {
  return page.evaluate(async (count) => {
    const results = [];
    for (let i = 0; i < count; i += 1) {
      await new Promise(requestAnimationFrame);
      const layer = document.querySelector('[data-caos-callout-layer]') as HTMLElement | null;
      const clip = layer?.getBoundingClientRect();
      const cards = Array.from(layer?.querySelectorAll<HTMLElement>('[data-caos-callout]') ?? []).map((card) => {
        const rect = card.getBoundingClientRect();
        const box = {
          left: Math.max(0, clip?.left ?? 0, rect.left), right: Math.min(innerWidth, clip?.right ?? 0, rect.right),
          top: Math.max(0, clip?.top ?? 0, rect.top), bottom: Math.min(innerHeight, clip?.bottom ?? 0, rect.bottom),
        };
        return {
          id: card.dataset.caosCallout!, ...box, actualHeight: rect.height, width: rect.width,
          placedTop: parseFloat(card.style.top), source: card.dataset.calloutSource, value: card.dataset.calloutValue,
          unit: card.dataset.calloutUnit, state: card.querySelector('[data-callout-state-label]')?.textContent,
          visible: box.right > box.left && box.bottom > box.top && card.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
        };
      });
      const overlaps = cards.flatMap((a, index) => cards.slice(index + 1).flatMap(b => {
        const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return a.visible && b.visible && width > .5 && height > .5 ? [{ cards: [a.id, b.id], width, height }] : [];
      }));
      const leaders = Array.from(layer?.querySelectorAll('[data-caos-callout-leader]') ?? []).map(line => ({
        id: line.getAttribute('data-caos-callout-leader'),
        x: Number(line.getAttribute('x1')), y: Number(line.getAttribute('y1')),
        visible: getComputedStyle(line).visibility === 'visible',
      }));
      results.push({
        time: performance.now(), cards, leaders, overlaps, band: layer?.style.getPropertyValue('--caos-callout-band') ?? '',
        reported: [...(window as any).reported] as number[], stageWidth: clip?.width ?? 0,
        drawingVisible: document.querySelector('[data-drawing]')!.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
      });
    }
    return results;
  }, count);
}

type Frame = Awaited<ReturnType<typeof frames>>[number];

test('SHW-074 current cards and leaders reveal only at measured geometry', async (t) => {
  const harness = await startHarness(ENTRY);
  try {
    const page = await harness.browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(harness.address);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => (window as any).reported.length === 1);
    let settled = (await frames(page, 1))[0]!;
    const failures: string[] = [];
    const check = (pass: boolean, description: string) => { if (!pass) failures.push(description); };
    const checkCollisions = (name: string, samples: Frame[]) => {
      const collision = samples.find(sample => sample.overlaps.length > 0);
      check(!collision, name + ': visible rectangle collision ' + JSON.stringify(collision?.overlaps));
      if (collision) t.diagnostic('Collision frame: ' + JSON.stringify(collision));
      check(samples.every(sample => sample.drawingVisible), name + ': the drawing remains visible');
    };
    async function transition(action: string, count: number, { header = true, replay = false } = {}) {
      const prior = settled;
      await page.evaluate(action => { (window as any).hold(); (window as any)[action](); }, action);
      const beforeReplay = replay ? await frames(page, 4) : [];
      if (replay) {
        // Let the replacement commit before delivering a genuine earlier batch from disconnected observers.
        check(await page.evaluate(() => (window as any).replayDisconnected()) > 0, action + ': replayed a disconnected observation');
      }
      const held = [...beforeReplay, ...await frames(page, 8)];
      checkCollisions(action, held);
      check(held.every(sample => sample.cards.length === count && sample.cards.every(card => card.visible)
        && sample.leaders.every(leader => leader.visible)), action + ': measurable updates are already visible with native delivery withheld');

      await page.evaluate(() => (window as any).release());
      const recovered = await frames(page, 20);
      checkCollisions(action, recovered);
      settled = recovered.at(-1)!;
      check(settled.cards.length === count && settled.cards.every(card => card.visible) &&
        settled.leaders.length === count && settled.leaders.every(leader => leader.visible), action + ': all current cards and leaders converge');
      if (header) {
        const bandHeight = Math.max(...settled.cards.map(card => card.placedTop + card.actualHeight));
        check(Math.abs(parseFloat(settled.band) - bandHeight) < .5, action + ': band matches the measured bottom');
        const changed = Math.abs(parseFloat(prior.band) - bandHeight) > .01;
        check(settled.reported.length === prior.reported.length + Number(changed), action + ': one notification per changed band');
        check([...held, ...recovered].every(frame => frame.band === prior.band || frame.band === settled.band), action + ': no provisional band');
      }
      t.diagnostic(action + ': ' + JSON.stringify({
        sampled: held.length + recovered.length,
        visibleWhileHeld: held.filter(frame => frame.cards.some(card => card.visible)).length,
        overlapFrames: [...held, ...recovered].filter(frame => frame.overlaps.length > 0).length,
        finalWidths: Object.fromEntries(settled.cards.map(card => [card.id, card.width])),
        band: [prior.band, settled.band],
        notifications: settled.reported.length - prior.reported.length,
      }));
    }

    await transition('replace', 3);
    check(settled.cards.some(card => card.actualHeight > 70 && card.source?.startsWith('Procedencia') && card.state?.endsWith('seleccionado')),
      'the replacement renders wrapped Spanish sources and textual states');
    await transition('rename', 3, { replay: true });
    await transition('locale', 3, { replay: true });
    await transition('valueAndUnit', 3);
    check(settled.cards.every(card => card.value === '1250.75' && card.unit === 'kPa' && card.source === 'Sheet 1' && card.state?.endsWith('selected')),
      'the remeasured cards retain value, unit, source and textual state');
    await transition('resize', 3);
    check(settled.stageWidth === 306 && settled.cards.some(card => card.width === 142), 'the two-column card width changed');
    await transition('reorderAndAdd', 4);
    await transition('remove', 3);
    const priorWidths = Object.fromEntries(settled.cards.map(card => [card.id, card.width]));
    await transition('exchangeHeaderSlots', 3);
    check(settled.cards.some(card => priorWidths[card.id] !== card.width), 'the partial header row changes card width');
    const currentBand = settled.band;
    const headerLoss = await page.evaluate(() => (window as any).afterCardChange('unavailable', true));
    const headerUnavailable = await frames(page, 8);
    check(headerLoss.visible === 0, 'the native missing header observation hides all overlays before paint');
    check(headerUnavailable.every(frame => frame.cards.every(card => !card.visible) && frame.band === currentBand),
      'a missing header box hides the cards and retains the last settled band');
    await page.evaluate(() => (window as any).commit('unavailable', false));
    await page.locator('[data-caos-callout]').nth(2).waitFor({ timeout: 3000 });
    await transition('anchor', 3, { header: false });

    const oldAnchor = settled.leaders.find(leader => leader.id === 'new-page');
    await page.evaluate(() => { (window as any).hold(); (window as any).anchorMotion(); });
    const moving = await frames(page, 8);
    checkCollisions('anchorMotion', moving);
    check(moving.every(frame => frame.cards.length === 3 && frame.cards.every(card => card.visible)), 'moving anchors reuses valid measurements without hiding');
    const newAnchor = moving.at(-1)?.leaders.find(leader => leader.id === 'new-page');
    check(Boolean(oldAnchor && newAnchor && newAnchor.x > oldAnchor.x && newAnchor.y < oldAnchor.y), 'the visible leader follows anchor motion');

    const anchoredLoss = await page.evaluate(() => {
      const controls = window as any;
      controls.release();
      return controls.afterCardChange('unavailable', true);
    });
    const unavailable = await frames(page, 8);
    check(anchoredLoss.visible === 0, 'the native missing anchored observation hides all overlays before paint');
    check(unavailable.every(frame => frame.cards.every(card => !card.visible) && frame.leaders.every(leader => !leader.visible)),
      'loss of a previously measured box invalidates every visible card and leader');
    await page.evaluate(() => { (window as any).hold(); (window as any).commit('mount', false); });
    await page.locator('[data-caos-callout-layer]').waitFor({ state: 'detached' });
    check(await page.evaluate(() => (window as any).replayDisconnected()) > 0, 'unmount replays a disconnected observation');
    await page.evaluate(() => (window as any).mount(true));
    const remount = await frames(page, 8);
    check(remount.every(frame => frame.cards.length === 3 && frame.cards.every(card => !card.visible)), 'disconnected observers cannot make remounted cards visible');
    await page.evaluate(() => { (window as any).release(); (window as any).commit('unavailable', false); });
    await page.locator('[data-caos-callout]').nth(2).waitFor({ timeout: 3000 });
    await page.evaluate(() => (window as any).clear());
    await page.locator('[data-caos-callout]').first().waitFor({ state: 'detached', timeout: 3000 });
    assert.deepEqual(failures, []);
  } finally {
    await harness.close();
  }
});

test('SHW-074 current content stays visible during frame updates and reflows before paint', async (t) => {
  const harness = await startHarness(ENTRY);
  try {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      const page = await harness.browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion });
      const errors: Error[] = [];
      page.on('pageerror', error => errors.push(error));
      await page.goto(harness.address);
      await page.waitForFunction(() => (window as any).reported.length === 1);
      const samples = await page.evaluate(async () => {
        const controls = window as any;
        const sampling = { raf() { return new Promise(requestAnimationFrame); }, read() {
          const cards = [...document.querySelectorAll<HTMLElement>('[data-caos-callout]')];
          const visible = cards.filter(card => card.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }));
          const rects = visible.map(card => card.getBoundingClientRect());
          const overlap = rects.some((a, i) => rects.slice(i + 1).some(b =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5
            && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5));
          return { visible: visible.length, overlap, value: visible[0]?.dataset.calloutValue };
        } };
        const continuous = [];
        for (let i = 0; i < 24; i += 1) {
          await sampling.raf();
          const value = String(1020 + i);
          controls.commit('value', value);
          continuous.push({ ...sampling.read(), expected: value });
        }
        const replacements = [];
        for (let i = 0; i < 6; i += 1) {
          await sampling.raf();
          controls.commit('wrap', i % 2 === 0);
          replacements.push(sampling.read());
        }
        // Observe the actual font-driven border-box change. The component observer was registered first.
        const font = [];
        for (const size of [22, 16, 22, 16]) {
          await sampling.raf();
          const current = document.querySelector<HTMLElement>('[data-caos-callout]')!;
          const before = current.getBoundingClientRect().height;
          const changed = new Promise<ReturnType<typeof sampling.read>>(resolve => {
            const observer = new ResizeObserver(() => {
              if (Math.abs(current.getBoundingClientRect().height - before) < .5) return;
              observer.disconnect();
              resolve(sampling.read());
            });
            observer.observe(current, { box: 'border-box' });
          });
          document.documentElement.style.fontSize = size + 'px';
          font.push(await changed);
        }
        return { continuous, replacements, font };
      });
      assert.ok(samples.continuous.every(sample => sample.visible === 3 && !sample.overlap && sample.value === sample.expected),
        reducedMotion + ' continuously commits current visible values: ' + JSON.stringify(samples.continuous));
      assert.ok(samples.replacements.every(sample => sample.visible === 3 && !sample.overlap),
        reducedMotion + ' immediately exposes only measured replacement geometry: ' + JSON.stringify(samples.replacements));
      assert.ok(samples.font.every(sample => !sample.overlap) && samples.font.at(-1)?.visible === 3,
        reducedMotion + ' has no visible overlap in the native observer delivery: ' + JSON.stringify(samples.font));
      await page.evaluate(() => (window as any).commit('fontSensitiveSlots'));
      const beforeGrowth = (await frames(page, 8)).at(-1)!;
      const fontDelivery = await page.evaluate(() => (window as any).afterCardChange('fontSize', '22px'));
      const switching = await frames(page, 16);
      const afterGrowth = switching.at(-1)!;
      t.diagnostic(reducedMotion + ' font-driven slots: ' + JSON.stringify([beforeGrowth, afterGrowth].map(frame =>
        frame.cards.map(({ id, width, actualHeight }) => [id, width, actualHeight]))));
      assert.notEqual(beforeGrowth.cards.find(card => card.width === 164)?.id, afterGrowth.cards.find(card => card.width === 164)?.id,
        'the independent font change forces a different full/partial slot assignment');
      assert.ok(!fontDelivery.overlap && switching.every(frame => !frame.overlaps.length) && afterGrowth.cards.every(card => card.visible),
        'observer-driven slot widths converge without an exposed overlap: ' + JSON.stringify({
          reducedMotion, fontDelivery, overlapping: switching.filter(frame => frame.overlaps.length), final: afterGrowth,
        }));
      assert.deepEqual(await page.evaluate(() => (window as any).resizeErrors), []);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await harness.close();
  }
});
