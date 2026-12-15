import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { Page } from '@playwright/test';
import { FIXTURE_FAILURE_CLEANUP_MS, FIXTURE_FAILURE_BYTES, FIXTURE_EVENT_LIMIT, classifyFixturePath,
  withFixturePages, type FixtureLifecycleHooks } from '../e2e/fixture-lifecycle';

const origin = 'http://127.0.0.1:41273';
class ControlledPage extends EventEmitter {
  closed = false;
  closes = 0;
  browser = new EventEmitter();
  closeAction: () => Promise<void> = async () => { this.closed = true; this.emit('close'); };
  context() { return { browser: () => this.browser }; }
  mainFrame() { return this; }
  isClosed() { return this.closed; }
  close() { this.closes += 1; return this.closeAction(); }
  asPage() { return this as unknown as Page; }
}
const passiveHooks = (): FixtureLifecycleHooks => ({ subscribeHttp: () => () => undefined });
function recording() {
  const messages: string[] = [];
  return { messages, options: { origin, diagnostic: (message: string) => { messages.push(message); } },
    records: () => messages.map(message => JSON.parse(message)) };
}
async function rejection(promise: Promise<unknown>) {
  let returned = false, thrown: unknown;
  try { await promise; returned = true; } catch (error) { thrown = error; }
  assert.equal(returned, false, 'The body failure must remain a rejection');
  return thrown;
}

test('SHR-008: owned initialization and body failures close known pages and preserve original identity', async t => {
  for (const primary of [Object.freeze({ publicSentinel: 'body' }), null, undefined, 0, false]) {
    const page = new ControlledPage(), evidence = recording();
    const actual = await rejection(withFixturePages(evidence.options, async owner => { owner.own(page.asPage()); throw primary; }, passiveHooks()));
    assert.strictEqual(actual, primary);
    assert.equal(page.closes, 1); assert.equal(page.closed, true);
    assert.equal(evidence.records()[1].known_cleanup_incomplete, false);
  }
  for (const fault of ['on-getter', 'context-getter', 'attach-then-throw', 'off-throw', 'http-subscription', 'sink'] as const) {
    await t.test(fault, async () => {
      const page = new ControlledPage(), evidence = recording(), primary = Object.freeze({ publicSentinel: fault });
      const hooks = passiveHooks();
      if (fault === 'on-getter') Object.defineProperty(page, 'on', { get() { throw new Error('Public observation getter fault'); } });
      if (fault === 'context-getter') Object.defineProperty(page, 'context', { get() { throw new Error('Public context getter fault'); } });
      if (fault === 'attach-then-throw') {
        const original = page.on.bind(page);
        page.on = ((event: string, listener: (...args: any[]) => void) => { original(event, listener); throw new Error('Public attachment fault'); }) as typeof page.on;
      }
      if (fault === 'off-throw') Object.defineProperty(page, 'off', { get() { throw new Error('Public detachment fault'); } });
      if (fault === 'http-subscription') hooks.subscribeHttp = () => { throw new Error('Public subscription fault'); };
      if (fault === 'sink') evidence.options.diagnostic = () => { throw new Error('Public sink fault'); };
      const actual = await rejection(withFixturePages(evidence.options, async owner => { owner.own(page.asPage()); throw primary; }, hooks));
      assert.strictEqual(actual, primary); assert.equal(page.closes, 1); assert.equal(page.closed, true);
    });
  }
});

test('SHR-008: paired acquisition and close failures cannot strand the other owned page or replace the primary error', async () => {
  const primary = Object.freeze({ publicSentinel: 'body' }), closeError = Object.freeze({ publicSentinel: 'close' });
  for (const closeAsPrimary of [false, true]) {
    const first = new ControlledPage(), second = new ControlledPage(), evidence = recording();
    first.closeAction = async () => { throw closeError; };
    const actual = await rejection(withFixturePages(evidence.options, async owner => {
      owner.own(first.asPage()); owner.own(second.asPage());
      if (closeAsPrimary) await owner.close(first.asPage());
      throw primary;
    }, passiveHooks()));
    assert.strictEqual(actual, closeAsPrimary ? closeError : primary);
    assert.equal(first.closes, 1); assert.equal(second.closes, 1); assert.equal(second.closed, true);
    const summary = evidence.records()[1];
    assert.equal(summary.rejected, 1); assert.equal(summary.fulfilled, 1); assert.equal(summary.pending, 0);
    assert.equal(summary.known_cleanup_incomplete, true);
  }
  const known = new ControlledPage(), evidence = recording();
  const actual = await rejection(withFixturePages(evidence.options, async owner => {
    owner.own(known.asPage());
    await Promise.reject(primary); // The injection knows this represents a failed second creation; the helper cannot.
  }, passiveHooks()));
  assert.strictEqual(actual, primary); assert.equal(known.closes, 1);
  for (const record of evidence.records()) {
    assert.equal(record.pre_handle_acquisition, 'unobservable');
    assert.equal(Object.hasOwn(record, 'detected_unowned_count'), false);
  }
});

test('SHR-008: incomplete and pre-handle ownership are explicit without close retry', async () => {
  const page = new ControlledPage(), primary = Object.freeze({ publicSentinel: 'deadline' }), evidence = recording();
  let release!: () => void, timer!: () => void, delay = -1, now = 0, cancels = 0;
  page.closeAction = () => new Promise<void>(resolve => { release = () => { page.closed = true; page.emit('close'); resolve(); }; });
  const hooks: FixtureLifecycleHooks = { ...passiveHooks(), now: () => now,
    schedule: (callback, milliseconds) => { timer = callback; delay = milliseconds; return 'owned-timer'; },
    cancel: handle => { assert.equal(handle, 'owned-timer'); cancels += 1; } };
  const pending = withFixturePages(evidence.options, async owner => {
    owner.own(page.asPage()); void owner.close(page.asPage()).catch(() => undefined); throw primary;
  }, hooks);
  for (let turn = 0; turn < 10 && !timer; turn += 1) await Promise.resolve();
  assert.equal(typeof timer, 'function'); assert.equal(delay, FIXTURE_FAILURE_CLEANUP_MS);
  now = FIXTURE_FAILURE_CLEANUP_MS; timer();
  assert.strictEqual(await rejection(pending), primary);
  assert.equal(page.closes, 1); assert.equal(page.closed, false); assert.equal(cancels, 1);
  const summary = evidence.records()[1];
  assert.equal(summary.pending, 1); assert.equal(summary.known_cleanup_incomplete, true);
  assert.equal(summary.elapsed_ms, FIXTURE_FAILURE_CLEANUP_MS);
  release(); await Promise.resolve(); await Promise.resolve();
  assert.equal(page.closes, 1); assert.equal(evidence.messages.length, 2, 'Late completion does not rewrite the emitted snapshot');
  const absent = recording();
  assert.strictEqual(await rejection(withFixturePages(absent.options, async () => { throw primary; }, passiveHooks())), primary);
  assert.equal(absent.records()[1].known_pages, 0);
  assert.equal(absent.records()[1].pre_handle_acquisition, 'unobservable');
  assert.equal(Object.hasOwn(absent.records()[1], 'detected_unowned_count'), false);
});

test('SHR-008: passive metadata is finite allowlisted and failure-only', async () => {
  const canary = 'PUBLIC_FIXTURE_CANARY_272', page = new ControlledPage(), evidence = recording();
  let start!: (message: unknown) => void, finish!: (message: unknown) => void, subscriptions = 0, bodyReads = 0;
  const hooks: FixtureLifecycleHooks = { subscribeHttp: (a, b) => { start = a; finish = b; subscriptions += 1; return () => { subscriptions -= 1; }; } };
  const primary = Object.freeze({ publicSentinel: 'metadata' });
  assert.strictEqual(await rejection(withFixturePages(evidence.options, async owner => {
    owner.own(page.asPage());
    const request = { url: () => origin + '/?secret=' + canary, method: () => 'GET', isNavigationRequest: () => true,
      frame: () => page, failure: () => ({ errorText: canary }),
      get headers() { bodyReads += 1; throw new Error('Header access forbidden'); },
      get body() { bodyReads += 1; throw new Error('Body access forbidden'); } };
    for (let event = 0; event < 1000; event += 1) { page.emit('request', request); page.emit('requestfailed', request); }
    const external = Object.create(request); external.url = () => 'https://example.invalid/' + canary;
    const font = Object.create(request); font.url = () => origin + '/katex/dist/fonts/KaTeX_' + canary + '.woff2';
    page.emit('request', external); page.emit('request', font);
    page.emit('pageerror', { get message() { throw new Error('Arbitrary error message access forbidden'); } });
    const serverRequest = { url: '/?secret=' + canary, method: 'GET',
      get headers() { bodyReads += 1; throw new Error('Server header access forbidden'); },
      get body() { bodyReads += 1; throw new Error('Server body access forbidden'); } };
    const message = { server: { address: () => ({ address: '127.0.0.1', port: 41273 }) }, request: serverRequest, response: { statusCode: 200 } };
    start(message); finish(message);
    throw primary;
  }, hooks)), primary);
  const text = evidence.messages.join('\n'), records = evidence.records();
  assert.equal(text.includes(canary), false, 'No public privacy canary reaches metadata');
  assert.equal(bodyReads, 0); assert.equal(subscriptions, 0);
  assert(Buffer.byteLength(text, 'utf8') <= FIXTURE_FAILURE_BYTES);
  assert(records[0].events.length <= FIXTURE_EVENT_LIMIT); assert(records[0].dropped_events > 0);
  assert(records[0].events.some((event: any) => event.kind === 'server-response-finish'));
  assert.equal(records[0].events.some((event: any) => event.kind === 'browser-received-server-finish'), false);
  assert.equal(classifyFixturePath(origin + '/?token=' + canary, origin), 'document');
  assert.equal(classifyFixturePath('https://example.invalid/' + canary, origin), null);
  const normal = recording(), good = new ControlledPage();
  await withFixturePages(normal.options, async owner => { owner.own(good.asPage()); await owner.close(good.asPage()); }, passiveHooks());
  assert.equal(normal.messages.length, 0);
});

test('SHR-008: successful operation arguments and close order pass through unchanged', async () => {
  const first = new ControlledPage(), second = new ControlledPage(), evidence = recording();
  const options = { viewport: { width: 390, height: 844 } }, calls: unknown[] = [], value = Object.freeze({ result: 'public-fixture' });
  const baseline = () => undefined;
  first.on('pageerror', baseline);
  const browser = { newPage: async (received: typeof options) => { assert.strictEqual(received, options); calls.push(['newPage', received]); return calls.length === 1 ? first.asPage() : second.asPage(); } };
  first.closeAction = async () => { calls.push(['close', 1]); first.closed = true; first.emit('close'); };
  second.closeAction = async () => { calls.push(['close', 2]); second.closed = true; second.emit('close'); };
  const result = await withFixturePages(evidence.options, async owner => {
    const one = owner.own(await browser.newPage(options)), two = owner.own(await browser.newPage(options));
    await owner.close(one); await owner.close(two); return value;
  }, passiveHooks());
  assert.strictEqual(result, value);
  assert.deepEqual(calls, [['newPage', options], ['newPage', options], ['close', 1], ['close', 2]]);
  assert.deepEqual(first.listeners('pageerror'), [baseline], 'Only observer listeners are removed');
  assert.equal(second.eventNames().length, 0); assert.equal(first.browser.eventNames().length, 0);
  assert.equal(evidence.messages.length, 0);
});

test('SHR-008: final observations include teardown and clock faults without claiming a page leak', async () => {
  for (const fault of ['http', 'browser', 'final-clock', 'state-getter', 'first-sink', 'success'] as const) {
    const page = new ControlledPage(), evidence = recording(), primary = Object.freeze({ publicSentinel: fault }), result = {};
    let unsubscribeCalls = 0, offCalls = 0, clockArmed = false, submissions = 0;
    const originalOff = page.browser.off.bind(page.browser);
    page.browser.off = ((event: string, listener: (...args: any[]) => void) => {
      offCalls += 1; originalOff(event, listener);
      if (fault === 'browser' || fault === 'success') throw new Error('Public browser teardown fault');
      return page.browser;
    }) as typeof page.browser.off;
    if (fault === 'state-getter' || fault === 'final-clock') page.isClosed = () => {
      if (fault === 'state-getter') throw new Error('Public local-state fault');
      clockArmed = true; return page.closed;
    };
    const options = { origin, diagnostic: (message: string) => {
      submissions += 1;
      if (fault === 'first-sink' && submissions === 1) throw new Error('Public first-submission fault');
      evidence.messages.push(message);
    } };
    const hooks: FixtureLifecycleHooks = { now: () => { if (clockArmed) throw new Error('Public final clock fault'); return 1000; },
      subscribeHttp: () => () => { unsubscribeCalls += 1; if (fault === 'http' || fault === 'success') throw new Error('Public HTTP teardown fault'); } };
    const promise = withFixturePages(options, async owner => {
      owner.own(page.asPage()); if (fault === 'success') { await owner.close(page.asPage()); return result; } throw primary;
    }, hooks);
    if (fault === 'success') { assert.strictEqual(await promise, result); assert.equal(evidence.messages.length, 0); }
    else {
      assert.strictEqual(await rejection(promise), primary);
      const final = evidence.records().at(-1);
      assert.equal(final.observation_incomplete, true);
      assert.equal(final.known_cleanup_incomplete, fault === 'state-getter');
      assert.equal(final.pages[0].observed_closed, fault === 'state-getter' ? null : true);
      assert.equal(final.observer_cleanup_incomplete, fault === 'http' || fault === 'browser');
      assert.equal(final.clock_incomplete, fault === 'final-clock');
      if (fault === 'first-sink') assert.equal(evidence.messages.length, 1);
    }
    assert.equal(page.closed, true); assert.equal(page.closes, 1);
    assert.equal(unsubscribeCalls, 1); assert.equal(offCalls, 1);
  }
});

test('SHR-008: saturated timing and diagnostic loss remain explicitly incomplete', async () => {
  for (const extreme of [Number.MAX_VALUE, Number.MAX_SAFE_INTEGER]) {
    const page = new ControlledPage(), evidence = recording(), primary = {};
    let now = 1000;
    const actual = await rejection(withFixturePages(evidence.options, async owner => {
      owner.own(page.asPage()); now = extreme; page.emit('load'); throw primary;
    }, { ...passiveHooks(), now: () => now }));
    assert.strictEqual(actual, primary); assert.equal(page.closes, 1);
    for (const record of evidence.records()) {
      assert.equal(record.observation_incomplete, true); assert.equal(record.clock_incomplete, true);
      for (const event of record.events ?? []) assert(Number.isSafeInteger(event.at_us) && event.at_us >= 0);
    }
  }
  for (const always of [false, true]) {
    const page = new ControlledPage(), primary = {}, records: any[] = [];
    let attempts = 0;
    assert.strictEqual(await rejection(withFixturePages({ origin, diagnostic: text => {
      attempts += 1; if (always || attempts === 1) throw new Error('Public sink loss'); records.push(JSON.parse(text));
    } }, async owner => { owner.own(page.asPage()); throw primary; }, passiveHooks())), primary);
    assert.equal(attempts, 2); assert.equal(page.closes, 1); assert.equal(page.closed, true);
    assert.equal(records.length, always ? 0 : 1);
    if (!always) assert.equal(records[0].observation_incomplete, true);
  }
});

test('SHR-008: faulted clocks cannot expand the administrative wait', async () => {
  for (const fault of ['backward', 'nan', 'throw', 'negative', 'initial', 'normal']) {
    const page = new ControlledPage(), primary = {}, evidence = recording();
    let first = true, failedPhase = false, fired = false, timer!: () => void, delay = -1;
    page.closeAction = () => new Promise<void>(() => undefined);
    const options = { origin, diagnostic: (message: string) => { evidence.messages.push(message); failedPhase = true; } };
    const now = () => {
      if (first && fault === 'initial') { first = false; return NaN; }
      first = false;
      if (fired) return 3000;
      if (!failedPhase || fault === 'initial') return 1000;
      if (fault === 'throw') throw new Error('Public faulted clock');
      return fault === 'normal' ? 1100 : fault === 'nan' ? NaN : fault === 'negative' ? -100 : 0;
    };
    const promise = withFixturePages(options, async owner => { owner.own(page.asPage()); throw primary; }, {
      ...passiveHooks(), now, schedule: (callback, milliseconds) => { timer = callback; delay = milliseconds; return callback; }, cancel: () => undefined,
    });
    for (let turn = 0; turn < 20 && !timer; turn += 1) await Promise.resolve();
    assert.equal(typeof timer, 'function');
    assert(Number.isFinite(delay) && delay >= 0 && delay <= FIXTURE_FAILURE_CLEANUP_MS);
    if (fault === 'normal') assert.equal(delay, 1900);
    fired = true; timer();
    assert.strictEqual(await rejection(promise), primary); assert.equal(page.closes, 1);
    assert.equal(evidence.records().at(-1).clock_incomplete, fault !== 'normal');
  }
});

test('SHR-008: collector FIFO and drop counts survive multiple complete wraps', async () => {
  for (const loads of [0, 1, 254, 255, 256, 257, 513, 1025]) {
    const page = new ControlledPage(), primary = {}, evidence = recording(), reference: any[] = [];
    let now = 1000;
    assert.strictEqual(await rejection(withFixturePages(evidence.options, async owner => {
      now += 1; owner.own(page.asPage()); reference.push({ at_us: 1000, kind: 'page-acquired', page: 1 });
      for (let index = 0; index < loads; index += 1) {
        now += 1; page.emit('load'); reference.push({ at_us: (now - 1000) * 1000, kind: 'load', page: 1 });
      }
      throw primary;
    }, { ...passiveHooks(), now: () => now })), primary);
    const first = evidence.records()[0];
    assert.deepEqual(first.events, reference.slice(-FIXTURE_EVENT_LIMIT));
    assert.equal(first.dropped_events, Math.max(reference.length - FIXTURE_EVENT_LIMIT, 0));
    assert.equal(page.closes, 1); assert.equal(page.closed, true);
  }
});
