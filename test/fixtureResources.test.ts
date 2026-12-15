import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { test } from 'node:test';
import { fixtureNavigation, fixtureNotFound, loadFixtureResources, rejectFixtureMethod, type FixtureResources } from '../e2e/fixture-resources';

const DIST = new URL('../node_modules/katex/dist/', import.meta.url);
const read = (relative: string) => readFile(new URL(relative, DIST));

async function withServer(resources: FixtureResources, action: (origin: string) => Promise<void>) {
  const server = createServer((req, res) => {
    if (rejectFixtureMethod(req, res) || resources.serve(req, res)) return;
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/entry.js') { res.setHeader('Content-Type', 'text/javascript'); res.end('globalThis.fixture = true;'); }
    else if (path === '/special-baseline.css') { res.setHeader('Content-Type', 'text/css'); res.end('body { margin: 0; }'); }
    else if (fixtureNavigation(req)) { res.setHeader('Content-Type', 'text/html'); res.end('<main>Known navigation</main>'); }
    else fixtureNotFound(res);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try { await action(origin); }
  finally { await new Promise<void>(resolve => server.close(() => resolve())); }
}

function get(origin: string, path: string, method = 'GET', accept = '*/*') {
  return new Promise<{ status: number; type: string; body: Buffer; length: string | undefined }>((resolve, reject) => {
    const req = request(origin + path, { method, headers: { Accept: accept } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', chunk => chunks.push(Buffer.from(chunk)));
      response.on('end', () => resolve({ status: response.statusCode ?? 0,
        type: response.headers['content-type'] ?? '', body: Buffer.concat(chunks), length: response.headers['content-length'] }));
      response.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}

test('SHR-006: pinned KaTeX resources retain bytes and MIME with safe request classification', async () => {
  const reads: string[] = [];
  const resources = await loadFixtureResources(async relative => { reads.push(relative); return read(relative); });
  const fonts = (await readdir(new URL('fonts/', DIST))).filter(name => /\.(woff2|woff|ttf)$/.test(name)).sort();
  assert.equal(fonts.length, 60, 'The actual pinned 0.19.0 dependency supplies all three formats of its twenty faces');
  assert.equal(resources.resources.length, 61);
  const sourceBytes = (await read('katex.min.css')).length + (await Promise.all(fonts.map(name => read('fonts/' + name))))
    .reduce((sum, body) => sum + body.length, 0);
  assert.equal(resources.payloadBytes, sourceBytes);
  assert.equal(sourceBytes, 1_101_365);
  assert(resources.payloadBytes <= 2 * 1024 * 1024);
  assert.equal(reads.length, 61);
  await withServer(resources, async origin => {
    for (const relative of ['katex.min.css', ...fonts.map(name => 'fonts/' + name)]) {
      const result = await get(origin, '/katex/dist/' + relative + '?v=pinned');
      assert.equal(result.status, 200, relative);
      const expectedType = relative.endsWith('.css') ? 'text/css; charset=utf-8' : relative.endsWith('.woff2') ? 'font/woff2'
        : relative.endsWith('.woff') ? 'font/woff' : 'font/ttf';
      assert.equal(result.type, expectedType, relative);
      assert.deepEqual(result.body, await read(relative), `actual HTTP body equals installed bytes: ${relative}`);
      assert.equal(Number(result.length), result.body.length);
    }
    const head = await get(origin, '/katex/dist/katex.min.css', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.type, 'text/css; charset=utf-8');
    assert.equal(head.body.length, 0);
    assert.equal(Number(head.length), (await read('katex.min.css')).length);
    assert.equal((await get(origin, '/entry.js')).body.toString(), 'globalThis.fixture = true;');
    assert.equal((await get(origin, '/special-baseline.css')).body.toString(), 'body { margin: 0; }');
    for (const path of ['/', '/introduction?lang=es', '/nested/view?focus=1']) {
      const navigation = await get(origin, path, 'GET', 'text/html,application/xhtml+xml');
      assert.equal(navigation.status, 200, path);
      assert.match(navigation.body.toString(), /Known navigation/);
    }
    for (const path of ['/missing.css', '/missing.json', '/missing.js', '/missing.woff2', '/katex/dist/missing',
      '/katex/dist/fonts/missing.woff2', '/katex/dist/fonts/%2e%2e/unused', '/katex%2fdist%2fkatex.min.css', '/bad%escape']) {
      assert.equal((await get(origin, path, 'GET', 'text/html')).status, 404, path);
    }
    assert.equal((await get(origin, '/not-a-navigation', 'GET', 'application/json')).status, 404);
    assert.equal((await get(origin, '/katex/dist/katex.min.css', 'POST', 'text/html')).status, 405);
    assert.equal((await get(origin, '/introduction', 'POST', 'text/html')).status, 405);
  });
  assert.equal(reads.length, 61, 'No request can cause another filesystem read');
});

test('SHR-006: missing known resources refuse before serving a fixture', async () => {
  for (const missing of ['katex.min.css', 'fonts/KaTeX_Main-Regular.woff2']) {
    let serverWasConstructed = false;
    await assert.rejects(async () => {
      const resources = await loadFixtureResources(relative => relative === missing
        ? Promise.reject(new Error('Owned missing asset: ' + missing)) : read(relative));
      serverWasConstructed = true;
      await withServer(resources, async () => {});
    }, /Owned missing asset/);
    assert.equal(serverWasConstructed, false, missing);
  }
});

test('SHR-006: invalid package references and corrupt font bytes are rejected without URL-derived reads', async () => {
  for (const reference of ['https://invalid.example/font.woff2', '../outside.woff2', 'fonts/unknown.woff2']) {
    const reads: string[] = [];
    await assert.rejects(() => loadFixtureResources(async relative => {
      reads.push(relative);
      return Buffer.from(`@font-face{src:url(${reference})}`);
    }), /declared local font basenames/);
    assert.deepEqual(reads, ['katex.min.css']);
  }
  await assert.rejects(() => loadFixtureResources(relative => relative === 'fonts/KaTeX_Main-Regular.woff2'
    ? Promise.resolve(Buffer.from('<html>not a font</html>')) : read(relative)), /invalid bytes/);
});

test('SHR-006: oversized assets refuse the payload budget', async () => {
  await assert.rejects(() => loadFixtureResources(async () => Buffer.alloc(2 * 1024 * 1024 + 1)), /CSS payload/);
  await assert.rejects(() => loadFixtureResources(async relative => {
    if (relative === 'katex.min.css') return Buffer.from('@font-face{src:url(fonts/KaTeX_Main-Regular.woff2)}');
    const font = Buffer.alloc(2 * 1024 * 1024);
    font.write('wOF2', 0, 'ascii');
    return font;
  }), /2 MiB budget/);
});
