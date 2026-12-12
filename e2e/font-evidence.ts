import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import type { Page } from '@playwright/test';

const PREFIX = '/katex/dist/';
const DIST = new URL('../node_modules/katex/dist/', import.meta.url);
export interface FontResourceReceipt {
  path: string;
  status: number;
  mime: string;
  sha256: string | null;
  bytes: number;
  bodyUnavailable: boolean;
}
export interface FontResourceCollection {
  settled: () => Promise<FontResourceReceipt[]>;
}

/** Observe only public dependency bytes from this owned fixture origin. */
export function collectKaTeXResources(page: Page, origin: string): FontResourceCollection {
  const expectedOrigin = new URL(origin).origin;
  const pending: Promise<FontResourceReceipt>[] = [];
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.origin !== expectedOrigin || !url.pathname.startsWith(PREFIX)) return;
    pending.push((async () => {
      const base = { path: url.pathname, status: response.status(),
        mime: (response.headers()['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase() };
      try {
        const body = await response.body();
        return { ...base, sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length, bodyUnavailable: false };
      } catch {
        return { ...base, sha256: null, bytes: 0, bodyUnavailable: true };
      }
    })());
  });
  return { settled: () => Promise.all(pending) };
}

let expectedAssets: Promise<Map<string, { mime: string; sha256: string; bytes: number }>> | undefined;
function installedAssetExpectations() {
  return expectedAssets ??= (async () => {
    // Independent trusted package-directory enumeration; no URL-derived file read.
    const relatives = ['katex.min.css', ...(await readdir(new URL('fonts/', DIST)))
      .filter(name => /^KaTeX_[A-Za-z0-9_-]+\.(woff2|woff|ttf)$/.test(name)).sort().map(name => 'fonts/' + name)];
    const result = new Map<string, { mime: string; sha256: string; bytes: number }>();
    for (const relative of relatives) {
      const body = await readFile(new URL(relative, DIST));
      const mime = relative === 'katex.min.css' ? 'text/css' : relative.endsWith('.woff2') ? 'font/woff2'
        : relative.endsWith('.woff') ? 'font/woff' : 'font/ttf';
      result.set(PREFIX + relative, { mime, sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length });
    }
    return result;
  })();
}

/** SHR-006: actual nonempty loaded-face results, resource identity and rendered families. */
export async function requireKaTeXEvidence(page: Page, collection: FontResourceCollection) {
  const faces = await page.evaluate(async () => {
    const required = [{ family: 'KaTeX_Main', style: 'normal', weight: '400', text: '=1' },
      { family: 'KaTeX_Math', style: 'italic', weight: '400', text: 'xy' }];
    const work = Promise.all(required.map(async expected => {
      try {
        const matches = await document.fonts.load(`${expected.style} ${expected.weight} 16px "${expected.family}"`, expected.text);
        await Promise.all(matches.map(face => face.loaded));
        return { expected, matches: matches.map(face => ({ family: face.family.replace(/^['"]|['"]$/g, ''),
          style: face.style, weight: face.weight === 'normal' ? '400' : face.weight, status: face.status })), error: false };
      } catch { return { expected, matches: [], error: true }; }
    }));
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([work, new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 10_000); })]);
      const root = document.querySelector('.katex');
      const math = document.querySelector('.katex .mathnormal');
      return { result, mainFamily: root ? getComputedStyle(root).fontFamily : '',
        mathFamily: math ? getComputedStyle(math).fontFamily : '' };
    } finally { if (timer !== undefined) clearTimeout(timer); }
  });
  const receipts = await collection.settled();
  const expected = await installedAssetExpectations();
  const cssPath = PREFIX + 'katex.min.css';
  const css = receipts.find(receipt => receipt.path === cssPath);
  assert(css, 'SHR-006 required KaTeX CSS response is missing');
  for (const receipt of receipts) {
    const asset = expected.get(receipt.path);
    assert(asset, `SHR-006 undeclared KaTeX response: ${receipt.path}`);
    assert.equal(receipt.status, 200, `SHR-006 resource status: ${receipt.path}`);
    assert.equal(receipt.mime, asset.mime, `SHR-006 resource MIME: ${receipt.path}`);
    assert(!receipt.bodyUnavailable, `SHR-006 resource body unavailable: ${receipt.path}`);
    assert.equal(receipt.bytes, asset.bytes, `SHR-006 resource byte count: ${receipt.path}`);
    assert.equal(receipt.sha256, asset.sha256, `SHR-006 resource byte identity: ${receipt.path}`);
  }
  for (const name of ['KaTeX_Main-Regular.woff2', 'KaTeX_Math-Italic.woff2']) {
    assert(receipts.some(receipt => receipt.path === PREFIX + 'fonts/' + name), `SHR-006 required font response is missing: ${name}`);
  }
  assert(faces.result, 'SHR-006 required font loading exceeded its new 10-second evidence budget');
  for (const face of faces.result) {
    assert(!face.error && face.matches.length > 0, `SHR-006 required FontFace is missing or failed: ${face.expected.family}`);
    assert(face.matches.some(match => match.family === face.expected.family && match.style === face.expected.style
      && match.weight === face.expected.weight && match.status === 'loaded'), `SHR-006 required FontFace did not load: ${face.expected.family}`);
  }
  assert.match(faces.mainFamily, /KaTeX_Main/, 'SHR-006 rendered Equation must declare the loaded main face');
  assert.match(faces.mathFamily, /KaTeX_Math/, 'SHR-006 rendered variables must declare the loaded math face');
  return { faces, resources: receipts };
}
