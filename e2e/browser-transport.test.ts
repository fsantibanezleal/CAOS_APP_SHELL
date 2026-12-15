import assert from 'node:assert/strict';
import { rethrowObservedFailure } from './failure-diagnostics';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type BrowserContext, type Page, type Request } from '@playwright/test';

// Actual transport prerequisites, not product acceptance. No interception,
// refetch, cache-policy change, response clone, retry or version-based skip.
const OBSERVATION_MS = 30_000;
const BODY = Buffer.from('{"ok":true}', 'utf8');
const PLAYWRIGHT_VERSION: string = createRequire(import.meta.url)('@playwright/test/package.json').version;
type Kind = 'complete' | 'truncated' | 'abort';
type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
async function within<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label}: original observation missing after ${OBSERVATION_MS} ms`)), OBSERVATION_MS);
    })]);
  } finally { clearTimeout(timer); }
}
function errorText(error: unknown): string { return String(error).slice(0, 2048); }

interface PageMetrics {
  bytes: number;
  chunkSizes: number[];
  eof: boolean;
  parsed: boolean | null;
  errorName: string | null;
  errorMessage: string | null;
  releaseError: string | null;
  advertisedLength: string | null;
  nextReadIssuedBeforeRelease: boolean;
  finReadIssuedBeforeRelease: boolean;
  releaseAcknowledged: boolean;
}
interface PlaywrightTerminal { event: 'requestfinished' | 'requestfailed'; errorText: string | null }
interface NativeTerminal { event: 'loadingFinished' | 'loadingFailed'; requestId: string; errorText: string | null; canceled: boolean | null }
type HostBody = { status: 'fulfilled'; bytes: number; utf8: string } | { status: 'rejected'; error: string };
interface CaseState {
  id: string;
  kind: Kind;
  path: string;
  page: Page;
  response: ServerResponse | null;
  requests: number;
  writes: number;
  writtenBytes: number;
  releaseCount: number;
  finish: boolean;
  prematureClose: boolean;
  serverError: string | null;
  faults: string[];
  serverTerminal: Deferred<void>;
  fault: Deferred<Error>;
}
interface Fixture {
  browser: Browser;
  context: BrowserContext;
  server: Server;
  origin: string;
  cases: Map<string, CaseState>;
}
let fixture: Fixture | undefined;

function fault(state: CaseState, error: unknown): void {
  const message = errorText(error);
  state.faults.push(message);
  state.fault.resolve(error instanceof Error ? error : new Error(message));
}
function write(state: CaseState, bytes: Buffer, end: boolean): void {
  const response = state.response;
  assert(response && !response.destroyed, 'The owned response must still be writable');
  state.writes++;
  state.writtenBytes += bytes.length;
  if (end) response.end(bytes);
  else response.write(bytes);
}

before(async () => {
  const cases = new Map<string, CaseState>();
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const state = cases.get(path);
    if (!state) {
      response.writeHead(path === '/' ? 200 : 204, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(path === '/' ? '<!doctype html><title>Authored native transport fixture</title>' : undefined);
      return;
    }
    try {
      assert.equal(request.method, 'GET');
      assert.equal(++state.requests, 1, 'A second GET is not the original response');
      state.response = response;
      response.on('error', error => { state.serverError = errorText(error); });
      response.on('finish', () => { state.finish = true; });
      response.on('close', () => {
        state.prematureClose = !state.finish;
        state.serverTerminal.resolve();
      });
      response.writeHead(200, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store',
        'Content-Length': state.kind === 'truncated' ? 12 : BODY.length,
      });
      write(state, BODY.subarray(0, 6), false);
    } catch (error) {
      fault(state, error);
      response.destroy(error instanceof Error ? error : undefined);
    }
  });
  let browser: Browser | undefined;
  try {
    await within(new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve(); });
    }), 'Owned server startup');
    // Existing loopback policy (SHG-095), not a claim about the cause of other navigation failures.
    browser = await chromium.launch({ args: ['--no-proxy-server'], timeout: OBSERVATION_MS });
    const context = await browser.newContext();
    context.setDefaultTimeout(OBSERVATION_MS);
    await context.exposeBinding('releaseNativeTransportTail', (source, value: unknown) => {
      const metadata = value as { id: string; phase: 'tail' | 'fin'; firstChunkBytes: number; observedBytes: number; nextReadIssued: boolean };
      const state = [...cases.values()].find(row => row.id === metadata?.id);
      try {
        assert(state, 'Binding must name an existing owned case');
        assert.equal(source.page, state.page, 'Binding belongs to the exact owned page');
        assert.equal(source.frame, state.page.mainFrame(), 'Binding belongs to the main frame');
        assert.deepEqual(Object.keys(metadata).sort(), ['firstChunkBytes', 'id', 'nextReadIssued', 'observedBytes', 'phase']);
        assert.equal(metadata.firstChunkBytes, 6);
        assert.equal(metadata.nextReadIssued, true);
        assert(['tail', 'fin'].includes(metadata.phase));
        assert.equal(metadata.observedBytes, metadata.phase === 'tail' ? 6 : BODY.length);
        assert.equal(++state.releaseCount, metadata.phase === 'tail' ? 1 : 2);
        if (metadata.phase === 'tail' && state.kind === 'complete') write(state, BODY.subarray(6), true);
        if (metadata.phase === 'tail' && state.kind === 'truncated') write(state, BODY.subarray(6), false);
        if (metadata.phase === 'fin') {
          assert.equal(state.kind, 'truncated');
          const response = state.response;
          assert(response && !response.destroyed);
          // All eleven bytes were observed before this genuine FIN, but length twelve remains unsatisfied.
          const socket = response.socket;
          assert(socket && !socket.destroyed, 'Owned truncated socket disappeared before FIN');
          socket.end();
        }
        return { accepted: true };
      } catch (error) {
        const actualOwner = state ?? [...cases.values()].find(row => row.page === source.page);
        if (actualOwner) fault(actualOwner, error);
        throw error;
      }
    });
    const address = server.address();
    assert(address && typeof address === 'object');
    fixture = { browser, context, server, cases, origin: `http://127.0.0.1:${address.port}` };
  } catch (primary) {
    const cleanup: unknown[] = [];
    server.closeAllConnections();
    try { await within(new Promise<void>(done => server.close(() => done())), 'Failed startup server close'); } catch (error) { cleanup.push(error); }
    if (browser) try { await within(browser.close(), 'Failed startup browser close'); } catch (error) { cleanup.push(error); }
    if (cleanup.length) throw new AggregateError([primary, ...cleanup], 'Browser fixture startup and cleanup failed', { cause: primary });
    throw primary;
  }
});

after(async () => {
  if (!fixture) return;
  const cleanup: unknown[] = [];
  try { await within(fixture.context.close(), 'Owned context close'); } catch (error) { cleanup.push(error); }
  try { await within(fixture.browser.close(), 'Owned browser close'); } catch (error) { cleanup.push(error); }
  fixture.server.closeAllConnections();
  try { await within(new Promise<void>(done => fixture!.server.close(() => done())), 'Owned server close'); } catch (error) { cleanup.push(error); }
  if (cleanup.length) {
    const failure = new AggregateError(cleanup, 'Owned browser transport fixture cleanup failed');
    rethrowObservedFailure(failure);
  }
});

async function runCase(kind: Kind): Promise<void> {
  assert(fixture, 'Actual browser fixture must have started; no skip is permitted');
  const owner = fixture;
  const page = await owner.context.newPage();
  const session = await owner.context.newCDPSession(page).catch(async primary => {
    try { await within(page.close(), 'Page close after CDP startup failure'); }
    catch (error) { throw new AggregateError([primary, error], 'CDP startup and owned-page cleanup failed', { cause: primary }); }
    throw primary;
  });
  const id = randomUUID(), path = `/body/${kind}-${id}`, url = owner.origin + path;
  const state: CaseState = { id, kind, path, page, response: null, requests: 0, writes: 0,
    writtenBytes: 0, releaseCount: 0, finish: false, prematureClose: false, serverError: null,
    faults: [], serverTerminal: deferred(), fault: deferred() };
  owner.cases.set(path, state);
  const original = deferred<Request>(), headers = deferred<import('@playwright/test').Response>();
  const playwright = deferred<PlaywrightTerminal>(), native = deferred<NativeTerminal>();
  let originalRequest: Request | null = null, nativeId: string | null = null;
  let playwrightTerminals = 0, nativeTerminals = 0;
  const observations: { page: PageMetrics | null; playwright: PlaywrightTerminal | null; native: NativeTerminal | null;
    hostBody: HostBody | null; responseStatus: number | null; beforeTeardown: boolean } = {
      page: null, playwright: null, native: null, hostBody: null, responseStatus: null, beforeTeardown: false,
    };
  const onRequest = (request: Request) => {
    if (request.url() !== url) return;
    try {
      assert.equal(originalRequest, null, 'Only one original Playwright request is permitted');
      assert.equal(request.frame(), page.mainFrame());
      originalRequest = request;
      original.resolve(request);
    } catch (error) { fault(state, error); }
  };
  page.on('request', onRequest);
  page.on('response', response => {
    if (response.url() !== url) return;
    try {
      assert.equal(response.request(), originalRequest);
      assert.equal(response.frame(), page.mainFrame());
      observations.responseStatus = response.status();
      headers.resolve(response);
    } catch (error) { fault(state, error); }
  });
  page.on('requestfinished', request => {
    if (request.url() !== url) return;
    try {
      assert.equal(request, originalRequest);
      assert.equal(++playwrightTerminals, 1, 'Only one original Playwright terminal is permitted');
      const value: PlaywrightTerminal = { event: 'requestfinished', errorText: null };
      observations.playwright = value; playwright.resolve(value);
    } catch (error) { fault(state, error); }
  });
  page.on('requestfailed', request => {
    if (request.url() !== url) return;
    try {
      assert.equal(request, originalRequest);
      assert.equal(++playwrightTerminals, 1, 'Only one original Playwright terminal is permitted');
      const value: PlaywrightTerminal = { event: 'requestfailed', errorText: request.failure()?.errorText ?? null };
      observations.playwright = value; playwright.resolve(value);
    } catch (error) { fault(state, error); }
  });
  session.on('Network.requestWillBeSent', event => {
    if (event.request.url !== url) return;
    try { assert.equal(nativeId, null, 'Only one original CDP request is permitted'); nativeId = event.requestId; }
    catch (error) { fault(state, error); }
  });
  session.on('Network.loadingFinished', event => {
    if (event.requestId !== nativeId) return;
    try {
      assert.equal(++nativeTerminals, 1, 'Only one original CDP terminal is permitted');
      const value: NativeTerminal = { event: 'loadingFinished', requestId: event.requestId, errorText: null, canceled: null };
      observations.native = value; native.resolve(value);
    } catch (error) { fault(state, error); }
  });
  session.on('Network.loadingFailed', event => {
    if (event.requestId !== nativeId) return;
    try {
      assert.equal(++nativeTerminals, 1, 'Only one original CDP terminal is permitted');
      const value: NativeTerminal = { event: 'loadingFailed', requestId: event.requestId,
        errorText: event.errorText, canceled: event.canceled ?? false };
      observations.native = value; native.resolve(value);
    } catch (error) { fault(state, error); }
  });
  let primary: unknown, failed = false;
  const cleanup: unknown[] = [];
  try {
    await session.send('Network.enable', {}, { timeout: OBSERVATION_MS });
    await page.goto(owner.origin, { waitUntil: 'domcontentloaded', timeout: OBSERVATION_MS });
    const host = headers.promise.then(async response => {
      try { const body = await response.body(); return { status: 'fulfilled', bytes: body.length, utf8: body.toString('utf8') } as const; }
      catch (error) { return { status: 'rejected', error: errorText(error) } as const; }
    }).then(value => { observations.hostBody = value; return value; });
    const consumer = page.evaluate(async ({ url, id, kind }): Promise<PageMetrics> => {
      const metrics: PageMetrics = { bytes: 0, chunkSizes: [], eof: false, parsed: null,
        errorName: null, errorMessage: null, releaseError: null, advertisedLength: null,
        nextReadIssuedBeforeRelease: false, finReadIssuedBeforeRelease: false, releaseAcknowledged: false };
      const aborter = new AbortController();
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      const acknowledgements: Promise<{ ok: boolean }>[] = [];
      const chunks: Uint8Array[] = [];
      try {
        const response = await fetch(url, { signal: aborter.signal });
        if (response.status !== 200 || !response.body) throw new Error('Original authored response unavailable');
        metrics.advertisedLength = response.headers.get('content-length');
        reader = response.body.getReader();
        let pending = reader.read();
        while (true) {
          const next = await pending;
          if (next.done) { metrics.eof = true; break; }
          metrics.bytes += next.value.byteLength;
          metrics.chunkSizes.push(next.value.byteLength);
          chunks.push(next.value);
          pending = reader.read();
          if (metrics.chunkSizes.length === 1) {
            metrics.nextReadIssuedBeforeRelease = true;
            const binding = (window as unknown as { releaseNativeTransportTail: (value: unknown) => Promise<unknown> }).releaseNativeTransportTail;
            acknowledgements.push(binding({ id, phase: 'tail', firstChunkBytes: next.value.byteLength,
              observedBytes: metrics.bytes, nextReadIssued: true })
              .then(() => ({ ok: true }), () => ({ ok: false })));
            if (kind === 'abort') aborter.abort();
          }
          if (kind === 'truncated' && metrics.bytes === 11 && !metrics.finReadIssuedBeforeRelease) {
            metrics.finReadIssuedBeforeRelease = true;
            const binding = (window as unknown as { releaseNativeTransportTail: (value: unknown) => Promise<unknown> }).releaseNativeTransportTail;
            acknowledgements.push(binding({ id, phase: 'fin', firstChunkBytes: metrics.chunkSizes[0],
              observedBytes: metrics.bytes, nextReadIssued: true })
              .then(() => ({ ok: true }), () => ({ ok: false })));
          }
        }
        const bytes = new Uint8Array(metrics.bytes);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        metrics.parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).ok === true;
      } catch (error) {
        metrics.errorName = error instanceof Error ? error.name : typeof error;
        metrics.errorMessage = String(error).slice(0, 2048);
      } finally {
        try { reader?.releaseLock(); } catch (error) { metrics.releaseError = String(error).slice(0, 2048); }
      }
      // This join follows actual consumption settlement; it never holds body progress.
      const replies = await Promise.all(acknowledgements);
      metrics.releaseAcknowledged = replies.length > 0 && replies.every(reply => reply.ok);
      return metrics;
    }, { url, id, kind }).then(value => { observations.page = value; return value; });
    await within(Promise.race([
      Promise.all([original.promise, consumer, host, playwright.promise, native.promise, state.serverTerminal.promise]),
      state.fault.promise.then(error => { throw error; }),
    ]), `${kind} page/original-request/body/server terminals`);
    observations.beforeTeardown = true;
    assert.equal(state.faults.length, 0);
    assert.equal(state.requests, 1);
    assert.equal(state.releaseCount, kind === 'truncated' ? 2 : 1);
    assert.equal(playwrightTerminals, 1);
    assert.equal(nativeTerminals, 1);
    assert.equal(observations.responseStatus, 200);
    assert(nativeId);
    assert(observations.page && observations.hostBody && observations.playwright && observations.native);
    assert.equal(observations.page.nextReadIssuedBeforeRelease, true);
    assert.equal(observations.page.finReadIssuedBeforeRelease, kind === 'truncated');
    assert.equal(observations.page.releaseAcknowledged, true);
    assert.equal(observations.page.releaseError, null);
    assert.equal(observations.page.chunkSizes[0], 6);
    assert.equal(observations.page.advertisedLength, kind === 'truncated' ? '12' : '11');
    assert.equal(state.serverError, null);
    if (kind === 'complete') {
      assert.equal(observations.page.bytes, BODY.length);
      assert.equal(observations.page.eof, true);
      assert.equal(observations.page.parsed, true);
      assert.equal(observations.page.errorName, null);
      assert.deepEqual(observations.playwright, { event: 'requestfinished', errorText: null });
      assert.deepEqual(observations.native, { event: 'loadingFinished', requestId: nativeId, errorText: null, canceled: null });
      assert.deepEqual(observations.hostBody, { status: 'fulfilled', bytes: BODY.length, utf8: BODY.toString('utf8') });
      assert.equal(state.finish, true);
      assert.equal(state.prematureClose, false);
      assert.equal(state.writtenBytes, BODY.length);
    } else {
      const expected = kind === 'truncated' ? 'net::ERR_CONTENT_LENGTH_MISMATCH' : 'net::ERR_ABORTED';
      assert.equal(observations.page.bytes, kind === 'truncated' ? BODY.length : 6);
      assert.equal(observations.page.eof, false);
      assert.equal(observations.page.parsed, null);
      assert.equal(observations.page.errorName, kind === 'abort' ? 'AbortError' : 'TypeError');
      assert.deepEqual(observations.playwright, { event: 'requestfailed', errorText: expected });
      assert.deepEqual(observations.native, { event: 'loadingFailed', requestId: nativeId, errorText: expected, canceled: kind === 'abort' });
      assert.equal(observations.hostBody.status, 'rejected');
      assert.equal(state.finish, false);
      assert.equal(state.prematureClose, true);
      assert.equal(state.writtenBytes, kind === 'truncated' ? BODY.length : 6);
    }
  } catch (error) { primary = error; failed = true; }
  finally {
    // Available metrics are retained even when an assertion or observation budget fails.
    console.log(JSON.stringify({ scope: 'Authored native transport regression; not product acceptance', kind,
      node: process.version, playwright: PLAYWRIGHT_VERSION, browser: owner.browser.version(),
      observations, playwrightTerminals, nativeTerminals, server: { requests: state.requests, writes: state.writes,
        writtenBytes: state.writtenBytes, releaseCount: state.releaseCount, finish: state.finish,
        prematureClose: state.prematureClose, error: state.serverError, faults: state.faults },
      primaryError: failed ? errorText(primary) : null, teardownStarted: false }));
    try { await within(session.detach(), `${kind} CDP detach`); } catch (error) { cleanup.push(error); }
    try { await within(page.close(), `${kind} page close`); } catch (error) { cleanup.push(error); }
    if (cleanup.length) console.log(JSON.stringify({ kind, cleanupErrors: cleanup.map(errorText) }));
  }
  if (failed && cleanup.length) throw new AggregateError([primary, ...cleanup], `${kind} primary and cleanup failures`, { cause: primary });
  if (failed) throw primary;
  if (cleanup.length) throw new AggregateError(cleanup, `${kind} cleanup failures`);
}

test('adversarial: a complete no-store stream reaches EOF and retains its original native response body', async () => {
  await runCase('complete');
});
test('adversarial: valid JSON truncated below declared length remains a native transport failure', async () => {
  await runCase('truncated');
});
test('adversarial: explicit mid-body abort remains cancellation rather than successful EOF', async () => {
  await runCase('abort');
});
