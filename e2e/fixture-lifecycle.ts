import { channel } from 'node:diagnostics_channel';
import { performance } from 'node:perf_hooks';
import type { Page } from '@playwright/test';

export const FIXTURE_FAILURE_CLEANUP_MS = 2000;
export const FIXTURE_EVENT_LIMIT = 256;
export const FIXTURE_FAILURE_BYTES = 64 * 1024;

type Fields = Record<string, string | number | boolean | null>;
type Event = Fields & { at_us: number; kind: string };
type CloseState = 'unattempted' | 'pending' | 'fulfilled' | 'rejected';
type Entry = { page: Page; id: number; state: CloseState; promise?: Promise<void>; detach: Array<() => void> };
type HttpListener = (message: unknown) => void;

/** Clock/subscription injection is private test infrastructure; the cleanup deadline is never configurable. */
export interface FixtureLifecycleHooks {
  now?: () => number;
  schedule?: (callback: () => void, delay: number) => unknown;
  cancel?: (handle: unknown) => void;
  /** Opaque hooks must undo partial side effects before throwing, or return their disposer. */
  subscribeHttp?: (start: HttpListener, finish: HttpListener) => () => void;
}

export interface FixturePageOwner {
  own: <P extends Page>(page: P) => P;
  close: (page: Page) => Promise<void>;
}

export interface FixtureLifecycleOptions {
  origin: string;
  diagnostic: (message: string) => void;
}

const FIXTURE_PATH_CATEGORIES: Readonly<Record<string, string>> = Object.freeze({
  '/': 'document', '/styles.css': 'stylesheet', '/entry.js': 'entry-script',
  '/categorical.js': 'categorical-script', '/consumer.js': 'chart-script',
  '/executive-view.js': 'executive-script', '/executive/pain.svg': 'illustration-pain',
  '/executive/situation.svg': 'illustration-situation', '/executive/proposal.svg': 'illustration-proposal',
  '/katex/dist/katex.min.css': 'katex-css', '/favicon.ico': 'favicon',
});
const FIXTURE_FONT_PATH = Object.freeze(/^\/katex\/dist\/fonts\/KaTeX_[A-Za-z0-9_-]+\.(woff2|woff|ttf)$/);
const TRANSPORT_CATEGORIES: Readonly<Record<string, string>> = Object.freeze({
  'net::ERR_ABORTED': 'aborted', 'net::ERR_FAILED': 'failed', 'net::ERR_CONNECTION_REFUSED': 'connection-refused',
  'net::ERR_CONNECTION_RESET': 'connection-reset', 'net::ERR_CONNECTION_CLOSED': 'connection-closed',
  'net::ERR_TIMED_OUT': 'timed-out', 'net::ERR_NAME_NOT_RESOLVED': 'name-not-resolved',
});

/** Categories deliberately omit raw paths, query strings, fragments and font basenames. */
export function classifyFixturePath(raw: unknown, origin: string): string | null {
  if (typeof raw !== 'string') return null;
  let url: URL;
  try { url = new URL(raw, origin); } catch { return null; }
  if (url.origin !== origin) return null;
  if (Object.hasOwn(FIXTURE_PATH_CATEGORIES, url.pathname)) return FIXTURE_PATH_CATEGORIES[url.pathname];
  return FIXTURE_FONT_PATH.test(url.pathname) ? 'katex-font' : null;
}

function defaultHttpSubscription(start: HttpListener, finish: HttpListener) {
  const starts = channel('http.server.request.start');
  const finishes = channel('http.server.response.finish');
  starts.subscribe(start);
  try { finishes.subscribe(finish); }
  catch (error) { try { starts.unsubscribe(start); } catch { /* The original subscription error stays primary. */ } throw error; }
  return () => { try { starts.unsubscribe(start); } finally { finishes.unsubscribe(finish); } };
}

class Scope implements FixturePageOwner {
  private readonly active = new Map<Page, Entry>();
  private readonly known = new WeakSet<Page>();
  private readonly requests = new WeakMap<object, number>();
  private readonly serverRequests = new WeakMap<object, number>();
  private readonly browsers = new WeakSet<object>();
  private readonly detach: Array<() => void> = [];
  private readonly events: Array<Event | undefined> = new Array(FIXTURE_EVENT_LIMIT);
  private eventHead = 0;
  private eventCount = 0;
  private readonly now: () => number;
  private readonly origin: string;
  private readonly port: number;
  private readonly start: number;
  private nextPage = 1;
  private nextRequest = 1;
  private nextServerRequest = 1;
  private ignored = 0;
  private dropped = 0;
  private observationIncomplete = false;
  private clockIncomplete = false;
  private observerCleanupIncomplete = false;
  private lastNow: number | undefined;
  private disposed = false;

  constructor(private readonly options: FixtureLifecycleOptions, private readonly hooks: FixtureLifecycleHooks) {
    this.now = hooks.now ?? (() => performance.now());
    const url = new URL(options.origin);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
      throw new Error('Fixture observation requires an explicit owned loopback origin');
    }
    this.origin = url.origin;
    this.port = Number(url.port);
    this.start = this.readNow();
    this.observe(() => {
      const unsubscribe = (hooks.subscribeHttp ?? defaultHttpSubscription)(
        message => this.observe(() => this.http(message, false)),
        message => this.observe(() => this.http(message, true)),
      );
      this.detach.push(unsubscribe);
    });
  }

  private readNow() {
    try {
      const value = this.now();
      if (Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER && (this.lastNow === undefined || value >= this.lastNow)) {
        this.lastNow = value;
        return value;
      }
    } catch { /* Fixed incomplete state only. */ }
    this.observationIncomplete = true;
    this.clockIncomplete = true;
    return this.lastNow ?? 0;
  }

  private observe(action: () => void) {
    try { action(); } catch { this.observationIncomplete = true; }
  }

  private record(kind: string, fields: Fields = {}) {
    if (this.disposed) return;
    const relative = (this.readNow() - this.start) * 1000;
    if (!Number.isFinite(relative) || relative < 0 || relative > Number.MAX_SAFE_INTEGER) {
      this.clockIncomplete = true;
      this.observationIncomplete = true;
    }
    const at = Number.isFinite(relative) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.round(relative))) : Number.MAX_SAFE_INTEGER;
    const event: Event = { at_us: at, kind, ...fields };
    if (this.eventCount < FIXTURE_EVENT_LIMIT) {
      this.events[(this.eventHead + this.eventCount) % FIXTURE_EVENT_LIMIT] = event;
      this.eventCount += 1;
    } else {
      this.events[this.eventHead] = event;
      this.eventHead = (this.eventHead + 1) % FIXTURE_EVENT_LIMIT;
      this.dropped += 1;
    }
  }

  private eventSnapshot(): Event[] {
    const snapshot: Event[] = [];
    for (let index = 0; index < this.eventCount; index += 1) {
      snapshot.push(this.events[(this.eventHead + index) % FIXTURE_EVENT_LIMIT]!);
    }
    return snapshot;
  }

  private listen(target: { on: Function; off: Function }, event: string, listener: (...args: any[]) => void, detach: Array<() => void>) {
    // The disposer is registered before calling on: even an on method that attaches then throws gets a best-effort off.
    detach.push(() => target.off(event, listener));
    target.on(event, listener);
  }

  own = <P extends Page>(page: P): P => {
    if (this.disposed) throw new Error('Fixture ownership scope is closed');
    if (this.known.has(page)) return page;
    const entry: Entry = { page, id: this.nextPage++, state: 'unattempted', detach: [] };
    // This obligation exists before any optional Page getter, on method or observer attachment is touched.
    this.active.set(page, entry);
    this.known.add(page);
    this.record('page-acquired', { page: entry.id });
    const on = (event: string, listener: (...args: any[]) => void) =>
      this.observe(() => this.listen(page, event, (...args) => this.observe(() => listener(...args)), entry.detach));
    const request = (kind: string, object: any, response?: any) => {
      const path = classifyFixturePath(object.url(), this.origin);
      if (!path) { this.ignored += 1; return; }
      let id = this.requests.get(object);
      if (!id) { id = this.nextRequest++; this.requests.set(object, id); }
      const fields: Fields = { page: entry.id, request: id, path };
      if (kind === 'browser-request') {
        const method = object.method();
        fields.method = method === 'GET' || method === 'HEAD' ? method : 'other';
        fields.main_frame = object.isNavigationRequest() && object.frame() === page.mainFrame();
      }
      if (response) { const status = response.status(); fields.status = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null; }
      if (kind === 'browser-request-failed') {
        const text = object.failure()?.errorText;
        fields.transport = typeof text === 'string' && Object.hasOwn(TRANSPORT_CATEGORIES, text) ? TRANSPORT_CATEGORIES[text] : 'other';
      }
      this.record(kind, fields);
    };
    on('request', object => request('browser-request', object));
    on('response', response => request('browser-response', response.request(), response));
    on('requestfinished', object => request('browser-request-finished', object));
    on('requestfailed', object => request('browser-request-failed', object));
    on('framenavigated', frame => {
      if (frame !== page.mainFrame()) return;
      const path = classifyFixturePath(frame.url(), this.origin);
      if (path) this.record('main-frame-navigation', { page: entry.id, path }); else this.ignored += 1;
    });
    for (const event of ['domcontentloaded', 'load', 'close', 'crash', 'pageerror']) on(event, () => this.record(event, { page: entry.id }));
    this.observe(() => {
      const browser = page.context().browser();
      if (browser && !this.browsers.has(browser)) {
        this.browsers.add(browser);
        this.listen(browser, 'disconnected', () => this.record('browser-disconnected'), this.detach);
      }
    });
    return page;
  };

  private http(message: any, finished: boolean) {
    const address = message.server.address();
    if (!address || typeof address === 'string' || address.address !== '127.0.0.1' || address.port !== this.port) return;
    const request = message.request;
    const path = classifyFixturePath(request.url, this.origin);
    if (!path) { this.ignored += 1; return; }
    let id = this.serverRequests.get(request);
    if (!id) { id = this.nextServerRequest++; this.serverRequests.set(request, id); }
    const method = request.method;
    const fields: Fields = { request: id, path, method: method === 'GET' || method === 'HEAD' ? method : 'other' };
    if (finished) { const status = message.response.statusCode; fields.status = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null; }
    this.record(finished ? 'server-response-finish' : 'server-request-start', fields);
  }

  private detachEntry(entry: Entry) {
    for (const detach of entry.detach.splice(0)) this.detachObserver(detach);
  }

  private detachObserver(detach: () => void) {
    try { detach(); }
    catch { this.observationIncomplete = true; this.observerCleanupIncomplete = true; }
  }

  private beginClose(entry: Entry): Promise<void> {
    if (entry.promise) return entry.promise;
    entry.state = 'pending';
    let result: Promise<void>;
    try { result = Promise.resolve(entry.page.close()); }
    catch (error) { result = Promise.reject(error); }
    entry.promise = result.then(() => {
      entry.state = 'fulfilled';
      this.detachEntry(entry);
      this.active.delete(entry.page);
    }, error => {
      entry.state = 'rejected';
      throw error;
    });
    // A cleanup deadline can expire before this settles; retain a rejection handler even then.
    void entry.promise.catch(() => undefined);
    return entry.promise;
  }

  close = (page: Page): Promise<void> => {
    const entry = this.active.get(page);
    if (!entry) return Promise.reject(new Error('Fixture page has no active ownership obligation'));
    return this.beginClose(entry);
  };

  assertReleased() {
    if (this.active.size) throw new Error('Fixture body returned with an unreleased owned page');
  }

  private emit(record: Record<string, unknown>, bytes: number, trim: () => boolean) {
    let text = JSON.stringify(record);
    while (Buffer.byteLength(text, 'utf8') > bytes && trim()) text = JSON.stringify(record);
    if (Buffer.byteLength(text, 'utf8') > bytes) { this.observationIncomplete = true; return; }
    try { this.options.diagnostic(text); } catch { this.observationIncomplete = true; }
  }

  async fail() {
    const caughtAt = this.readNow();
    const entries = [...this.active.values()];
    this.observe(() => {
      const events = this.eventSnapshot();
      const record = { schema: 'fixture-lifecycle/1', phase: 'failure-observation', pre_handle_acquisition: 'unobservable',
        observation_incomplete: this.observationIncomplete, clock_incomplete: this.clockIncomplete,
        ignored_events: this.ignored, dropped_events: this.dropped, events };
      this.emit(record, FIXTURE_FAILURE_BYTES - 4 * 1024 - 32, () => { if (!events.length) return false; events.shift(); record.dropped_events += 1; return true; });
    });
    // All obligations are attempted before waiting for any one of them. No close is reissued.
    const settled: Promise<unknown>[] = [];
    for (const entry of entries) {
      try { settled.push(this.beginClose(entry).then(() => undefined, () => undefined)); }
      catch { this.observationIncomplete = true; }
    }
    const remaining = Math.min(FIXTURE_FAILURE_CLEANUP_MS,
      Math.max(0, FIXTURE_FAILURE_CLEANUP_MS - (this.readNow() - caughtAt)));
    let handle: unknown;
    const schedule = this.hooks.schedule ?? ((callback: () => void, delay: number) => setTimeout(callback, delay));
    const cancel = this.hooks.cancel ?? (value => clearTimeout(value as ReturnType<typeof setTimeout>));
    try {
      if (remaining > 0 && settled.length) await Promise.race([
        Promise.all(settled), new Promise<void>(resolve => { handle = schedule(resolve, remaining); }),
      ]);
    } catch { this.observationIncomplete = true; }
    finally { if (handle !== undefined) this.observe(() => cancel(handle)); }
    // Final observation state includes every best-effort Page/browser/HTTP disposer.
    // The unconditional outer finally is idempotent and cannot repeat these attempts.
    this.dispose();
    this.observe(() => {
      const details = entries.map(entry => {
        let closed: boolean | null = null;
        this.observe(() => {
          const value = entry.page.isClosed();
          if (typeof value === 'boolean') closed = value; else this.observationIncomplete = true;
        });
        return { page: entry.id, close: entry.state, observed_closed: closed };
      });
      const elapsed = Math.max(0, this.readNow() - caughtAt);
      const record = { schema: 'fixture-lifecycle/1', phase: 'cleanup-outcome', pre_handle_acquisition: 'unobservable',
        observation_incomplete: this.observationIncomplete, clock_incomplete: this.clockIncomplete,
        observer_cleanup_incomplete: this.observerCleanupIncomplete, elapsed_ms: elapsed,
        known_pages: entries.length, fulfilled: entries.filter(entry => entry.state === 'fulfilled').length,
        rejected: entries.filter(entry => entry.state === 'rejected').length,
        pending: entries.filter(entry => entry.state === 'pending' || entry.state === 'unattempted').length,
        known_cleanup_incomplete: details.some(detail => detail.close !== 'fulfilled' || detail.observed_closed !== true),
        omitted_page_details: 0, pages: details };
      this.emit(record, 4 * 1024 - 32, () => { if (!details.length) return false; details.pop(); record.omitted_page_details += 1; return true; });
    });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.active.values()) this.detachEntry(entry);
    for (const detach of this.detach.splice(0)) this.detachObserver(detach);
  }
}

/** Body failures retain exact identity; observation and administrative cleanup cannot replace them. */
export async function withFixturePages<T>(options: FixtureLifecycleOptions, body: (owner: FixturePageOwner) => Promise<T>, hooks: FixtureLifecycleHooks = {}): Promise<T> {
  const owner = new Scope(options, hooks);
  try {
    const value = await body(owner);
    owner.assertReleased();
    return value;
  } catch (error) {
    try { await owner.fail(); } catch { /* Preserve the original body failure even if administration is incomplete. */ }
    throw error;
  } finally { owner.dispose(); }
}
