import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startHarness, type Harness } from './harness.ts';

let h: Harness;
before(async () => {
  h = await startHarness(`
    import { createRoot } from 'react-dom/client';
    import { useState } from 'react';
    import { UPlotChart } from './src/chart';
    function Fixture() {
      const [cursor, setCursor] = useState<number | null>(null);
      return <>
        <output data-testid="cursor-index">{cursor ?? 'none'}</output>
        <div style={{ width: 600 }}>
          <UPlotChart title="Coincident observations" height={360}
            x={{ label: 'Coordinate', values: [0, 0, 1] }}
            y={{ label: 'Queue' }}
            series={[{ label: 'Observed', values: [0, 0, 1], dots: true }]}
            readout={index => 'Observation ' + (index + 1)}
            onCursor={setCursor}
          />
        </div>
      </>;
    }
    createRoot(document.getElementById('root')).render(<Fixture />);
  `);
});
after(async () => { await h?.close(); });

test('keyboard selection distinguishes coincident records without moving their measured coordinates', async () => {
  const page = await h.browser.newPage({ viewport: { width: 900, height: 600 } });
  try {
    await page.goto(h.address);
    const chart = page.locator('.caos-chart[data-drawn="1"]');
    await chart.waitFor();
    const focus = chart.locator('[data-chart-focus]');
    await focus.focus();
    await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('.caos-chart-readout')?.textContent === 'Observation 1');
    assert.equal(await page.getByTestId('cursor-index').textContent(), '0');

    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.caos-chart-readout')?.textContent === 'Observation 2', null, { timeout: 1500 });
    assert.equal(await page.getByTestId('cursor-index').textContent(), '1');

  } finally {
    await page.close();
  }
});
