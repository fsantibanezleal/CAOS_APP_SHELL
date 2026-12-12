import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { startHarness, type Harness } from './harness';
import { collectKaTeXResources, requireKaTeXEvidence } from './font-evidence';
import { fixtureNavigation, fixtureNotFound, fixtureResources, rejectFixtureMethod } from './fixture-resources';

const ENTRY = `
  import React from 'react';
  import {createRoot} from 'react-dom/client';
  import {Equation} from './src/index';
  createRoot(document.getElementById('root')).render(<Equation tex="x=y" caption="Variables and their relation."/>);
`;
const root = fileURLToPath(new URL('..', import.meta.url));
let h: Harness;
const evidence: unknown[] = [];
before(async () => {
  h = await startHarness(ENTRY, { '/special-baseline.css': { type: 'text/css', body: ':root { --fixture-extra: 1; }' } });
});
after(async () => {
  await h?.close();
  if (process.env.CAOS_FONT_EVIDENCE_REPORT) await writeFile(process.env.CAOS_FONT_EVIDENCE_REPORT, JSON.stringify({ evidence }, null, 2) + '\n');
});

test('SHR-006: Equation uses required loaded KaTeX faces and exact resources', async () => {
  for (const path of ['/', '/introduction?lang=es&focus=1']) {
    const page = await h.browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    const resources = collectKaTeXResources(page, h.address);
    try {
      await page.goto(h.address + path);
      await page.locator('.katex .mathnormal').first().waitFor();
      const qualified = await requireKaTeXEvidence(page, resources);
      assert.deepEqual(errors, [], 'The complete positive fixture must load without resource or page errors');
      evidence.push({ control: 'positive', path, qualified });
      const extra = await page.request.get(h.address + '/special-baseline.css');
      assert.equal(extra.status(), 200);
      assert.equal(await extra.text(), ':root { --fixture-extra: 1; }');
      assert.equal((await page.request.get(h.address + '/undeclared.css', { headers: { Accept: 'text/html' } })).status(), 404);
      assert.equal((await page.request.get(h.address + '/katex/dist/fonts/unknown.woff2')).status(), 404);
    } finally { await page.close(); }
  }
});

type Fault = 'missing-css' | 'wrong-css-mime' | 'missing-font' | 'wrong-font-mime';
let compiled: Promise<string> | undefined;
async function faultFixture(fault: Fault) {
  compiled ??= build({ stdin: { contents: ENTRY, resolveDir: root, sourcefile: 'font-fault-entry.tsx', loader: 'tsx' },
    bundle: true, format: 'esm', platform: 'browser', write: false, jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' } }).then(result => result.outputFiles[0].text);
  const script = await compiled;
  const css = await readFile(new URL('../styles.css', import.meta.url));
  const pinned = await fixtureResources();
  const fixedFaultInputs = new Map<string, Buffer>();
  for (const relative of ['katex.min.css', 'fonts/KaTeX_Main-Regular.woff2', 'fonts/KaTeX_Main-Regular.woff', 'fonts/KaTeX_Main-Regular.ttf']) {
    fixedFaultInputs.set('/katex/dist/' + relative, await readFile(new URL('../node_modules/katex/dist/' + relative, import.meta.url)));
  }
  const server = createServer((req, res) => {
    if (rejectFixtureMethod(req, res)) return;
    const path = (req.url ?? '/').split('?')[0];
    const cssFault = path === '/katex/dist/katex.min.css' && (fault === 'missing-css' || fault === 'wrong-css-mime');
    const fontFault = /^\/katex\/dist\/fonts\/KaTeX_Main-Regular\.(woff2|woff|ttf)$/.test(path)
      && (fault === 'missing-font' || fault === 'wrong-font-mime');
    if (cssFault || fontFault) {
      if (fault.startsWith('missing')) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain');
        res.end('Owned missing-resource control');
      } else {
        // Deliberately correct dependency bytes with the wrong MIME. The
        // contract rejects this even if a browser sniffs and loads the font.
        res.setHeader('Content-Type', 'text/html');
        res.end(fixedFaultInputs.get(path));
      }
      return;
    }
    if (pinned.serve(req, res)) return;
    if (path === '/entry.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(script); }
    else if (path === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(css); }
    else if (fixtureNavigation(req)) {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script type="module" src="/entry.js"></script></body></html>');
    } else fixtureNotFound(res);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return { address: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    close: () => new Promise<void>(resolve => server.close(() => resolve())) };
}

test('SHR-006: missing and wrong-MIME resources fail qualification while navigation remains supported', async t => {
  for (const fault of ['missing-css', 'wrong-css-mime', 'missing-font', 'wrong-font-mime'] as const) {
    await t.test(fault, async () => {
      const fixture = await faultFixture(fault);
      const page = await h.browser.newPage();
      const resources = collectKaTeXResources(page, fixture.address);
      try {
        await page.goto(fixture.address + '/introduction?control=' + fault);
        await page.locator('.katex').waitFor();
        let rejection = '';
        await assert.rejects(async () => {
          try { await requireKaTeXEvidence(page, resources); }
          catch (error) { rejection = (error as Error).message; throw error; }
        }, fault.startsWith('missing') ? /SHR-006 resource status/ : /SHR-006 resource MIME/);
        const faces = await page.evaluate(() => Array.from(document.fonts).map(face => ({ family: face.family,
          style: face.style, weight: face.weight, status: face.status })));
        evidence.push({ control: fault, rejection, faces, resources: await resources.settled() });
      } finally { await page.close(); await fixture.close(); }
    });
  }
});
