import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FAILURE_DIAGNOSTIC_LIMITS, observeFailure, rethrowObservedFailure, serializeFailureObservation } from '../e2e/failure-diagnostics';
import { evaluateBrowserCountControl } from './fixtures/failure-count-capsule.mjs';
import { createChannel, ObservationStage, readRecord, writeRecord, SETUP_BUDGET_NS, type Channel } from './fixtures/failure-diagnostic-channel.mjs';

const now = () => process.hrtime.bigint();
const msRemaining = (deadline: bigint, clock = now) => Math.max(0, Number((deadline - clock()) / 1_000_000n));
async function bounded<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    })]);
  } finally { clearTimeout(timer); }
}
async function until(predicate: () => boolean, deadline: bigint, label: string, clock = now): Promise<void> {
  let poll: ReturnType<typeof setInterval> | undefined;
  try {
    await bounded(new Promise<void>((resolve, reject) => {
      const check = () => {
        try {
          if (clock() >= deadline) throw new Error(label);
          const ready = predicate();
          if (clock() >= deadline) throw new Error(label);
          if (ready) resolve();
        } catch (error) { reject(error); }
      };
      poll = setInterval(check, 5); check();
    }), msRemaining(deadline, clock), label);
  } finally { clearInterval(poll); }
}
type OwnedHandle = { on(event: string, listener: () => void): unknown; destroy?: () => unknown; unref?: () => unknown };
type FinalState = { released: boolean; exited: boolean; closed: boolean; stdoutEOF: boolean; stderrEOF: boolean };
type ReporterClosure = {
  held: boolean; observing: boolean; released: boolean;
  releaseHash: string; acknowledgedHash: string | undefined;
  end: { code: number | null; signal: string | null } | undefined;
  stdoutEOF: boolean; stderrEOF: boolean; primaryDetail: boolean; stackDetail: boolean; stderr: string;
};
function finishReporterProbe(failed: boolean, primary: unknown, cleanup: readonly unknown[], evidence: ReporterClosure, chronology: readonly string[]): void {
  const failures = [...cleanup];
  try {
    assert.equal(evidence.held && evidence.observing && evidence.released, true, 'all actual worker acknowledgements completed');
    assert.match(evidence.releaseHash, /^[0-9a-f]{64}$/);
    assert.equal(evidence.acknowledgedHash, evidence.releaseHash, 'actual released acknowledgement binds this release');
    assert.deepEqual(evidence.end, { code: 1, signal: null }, 'the original failed case remains failed');
    assert.equal(evidence.stdoutEOF && evidence.stderrEOF, true, 'both captures reached natural EOF');
    assert.equal(evidence.primaryDetail && evidence.stackDetail, true, 'final failure detail remains complete');
    assert.equal(evidence.stderr, '');
  } catch (error) { failures.push(error); }
  if (failed && failures.length) throw new AggregateError([primary, ...failures], `Synthetic reporter control and owned cleanup failed: ${chronology.join(',')}`, { cause: primary });
  if (failed) throw primary;
  if (failures.length) throw new AggregateError(failures, 'Synthetic reporter owned cleanup failed');
}

function channelFirstWriteControls(): void {
  const base = process.env.CAOS_TEMP_ROOT;
  assert.ok(base && isAbsolute(base), 'explicit external temporary root required');
  // Validate the real source boundary before creating even this synthetic fixture.
  const scratch = createChannel(base, fileURLToPath(new URL('..', import.meta.url)), now() + 5_000_000_000n).root;
  const source = join(scratch, 'source'), nested = join(source, 'nested'), external = join(scratch, 'external');
  try {
    mkdirSync(source); mkdirSync(nested); mkdirSync(external);
    const sourceBefore = readdirSync(source), nestedBefore = readdirSync(nested), externalBefore = readdirSync(external);
    assert.throws(() => createChannel(source, source, 10_000_000_000n), /outside source/);
    assert.deepEqual(readdirSync(source), sourceBefore, 'equal source base refused before the first write');
    assert.throws(() => createChannel(nested, source, 10_000_000_000n), /outside source/);
    assert.deepEqual(readdirSync(nested), nestedBefore, 'descendant base refused before the first write');
    assert.throws(() => createChannel(external, join(scratch, 'missing-source'), 10_000_000_000n));
    assert.deepEqual(readdirSync(external), externalBefore, 'invalid source refused before the first write');
    const sibling = createChannel(scratch, source, 10_000_000_000n);
    assert.notEqual(relative(scratch, sibling.root), '');
    assert.equal(relative(scratch, sibling.root).startsWith('..'), false);
    assert.equal(readRecord(sibling, 'setup')!.hash, sibling.setupHash, 'valid ancestor base still permits a sibling channel');
    assert.deepEqual(readdirSync(source), sourceBefore);
  } finally {
    // Only this newly created, never-spawned synthetic fixture tree is removed.
    assert.equal(relative(base, scratch).startsWith('..'), false);
    rmSync(scratch, { recursive: true });
  }
}
function detachOwned(handles: readonly OwnedHandle[], listeners: readonly (() => void)[], cancellations: readonly (() => void)[], state: FinalState) {
  const failures: unknown[] = [];
  const attempt = (action: () => unknown) => { try { action(); } catch (error) { failures.push(error); } };
  for (const cancel of cancellations) attempt(cancel);
  for (const remove of listeners) attempt(remove);
  for (const handle of handles) {
    // Only our own handles receive a final error guard; detachment is not observed close.
    attempt(() => handle.on('error', () => {}));
    if (handle.destroy) attempt(() => handle.destroy!());
    if (handle.unref) attempt(() => handle.unref!());
  }
  return Object.freeze({ ...state, detached: true, unknownClose: !state.closed,
    unknownCapture: !state.stdoutEOF || !state.stderrEOF, unknownDescendants: true, failures: Object.freeze(failures) });
}

/** Default file isolation is retained; the actual worker uses owned bounded filesystem records. */
async function reporterProbe(expectEarly: boolean, forceSpec = false): Promise<string> {
  const source = fileURLToPath(new URL('..', import.meta.url));
  const packageValue = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const tokens: string[] = packageValue.scripts['test:browser'].match(/"[^"]*"|'[^']*'|[^\s]+/g)
    .map((token: string) => token.replace(/^(["'])(.*)\1$/, '$2'));
  assert.equal(tokens[0], 'node'); assert.equal(tokens.at(-1), 'e2e/**/*.test.ts');
  let options = tokens.slice(1, -1);
  if (forceSpec) options = [...options.filter(token => !token.startsWith('--test-reporter=')), '--test-reporter=spec'];
  const setupDeadline = now() + SETUP_BUDGET_NS;
  const channel: Channel = createChannel(process.env.CAOS_TEMP_ROOT, source, setupDeadline);
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toUpperCase() === 'NODE_TEST_CONTEXT') delete env[key];
  env.CAOS_DIAGNOSTIC_CHANNEL = channel.root; env.CAOS_DIAGNOSTIC_CHANNEL_ID = channel.id; env.CAOS_DIAGNOSTIC_SETUP_HASH = channel.setupHash;
  const child = spawn(process.execPath, [...options, fileURLToPath(new URL('./fixtures/failure-diagnostic-child.mjs', import.meta.url))], {
    cwd: source, env, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '', errors = '', exited = false, closedObserved = false, stdoutEOF = false, stderrEOF = false;
  let outputBytes = 0, errorBytes = 0, captureFailure: unknown, releaseSent = false, released = false;
  let markerBeforeRelease = false, heldHash = '', observeHash = '', releaseHash = '';
  let acknowledgedHash: string | undefined, observationDeadline: bigint | undefined;
  let observedEnd: { code: number | null; signal: string | null } | undefined;
  const chronology: string[] = ['setup-created', 'runner-spawned'];
  const removers: (() => void)[] = [];
  const on = (target: NodeJS.EventEmitter, event: string, listener: (...args: any[]) => void) => {
    target.on(event, listener); removers.push(() => { target.removeListener(event, listener); });
  };
  let closeResolve!: (end: { code: number | null; signal: string | null }) => void;
  const closed = new Promise<{ code: number | null; signal: string | null }>(resolve => { closeResolve = resolve; });
  on(child, 'close', (code: number | null, signal: string | null) => { closedObserved = true; observedEnd = { code, signal }; chronology.push('close'); closeResolve(observedEnd); });
  on(child, 'exit', () => { exited = true; chronology.push('exit'); });
  on(child, 'error', (error: Error) => { captureFailure ??= error; });
  on(child.stdout!, 'end', () => { stdoutEOF = true; chronology.push('stdout-natural-end'); });
  on(child.stderr!, 'end', () => { stderrEOF = true; chronology.push('stderr-natural-end'); });
  on(child.stdout!, 'error', (error: Error) => { captureFailure ??= error; });
  on(child.stderr!, 'error', (error: Error) => { captureFailure ??= error; });
  on(child.stdout!, 'data', (bytes: Buffer) => {
    outputBytes += bytes.length;
    if (outputBytes > 65536) { captureFailure ??= new Error('Synthetic reporter stdout cap exceeded'); return; }
    output += bytes.toString('utf8');
    if (!releaseSent && (output.includes('TRIAGE_PRIMARY') || output.includes('TRIAGE_STACK'))) markerBeforeRelease = true;
  });
  on(child.stderr!, 'data', (bytes: Buffer) => {
    errorBytes += bytes.length;
    if (errorBytes > 65536) { captureFailure ??= new Error('Synthetic reporter stderr cap exceeded'); return; }
    errors += bytes.toString('utf8');
  });
  const healthy = () => {
    if (captureFailure) throw captureFailure;
    if (readRecord(channel, 'expired') || readRecord(channel, 'worker-failure')) throw new Error('Actual fixture worker expired or failed its protocol');
  };
  const waitRecord = async (kind: string, deadline: bigint) => {
    let value: ReturnType<typeof readRecord>;
    await until(() => { healthy(); value = readRecord(channel, kind); return value !== undefined; }, deadline, `Missing actual worker ${kind} acknowledgement`);
    chronology.push(kind); return value!;
  };
  const sendRelease = () => {
    if (releaseSent || !heldHash || !observeHash) return;
    releaseSent = true; chronology.push('release');
    releaseHash = writeRecord(channel, 'release', { setupHash: channel.setupHash, heldHash, observeHash });
  };
  let failed = false, primary: unknown;
  const cleanup: unknown[] = [];
  try {
    const held = await waitRecord('held', setupDeadline); heldHash = held.hash;
    observationDeadline = now() + 5_000_000_000n;
    if (now() >= setupDeadline) throw new Error('Held acknowledgement arrived after setup deadline');
    observeHash = writeRecord(channel, 'observe', { setupHash: channel.setupHash, heldHash, deadline: observationDeadline.toString() });
    const observing = await waitRecord('observing', observationDeadline);
    assert.equal(observing.record.observeHash, observeHash);
    if (expectEarly) {
      await until(() => { healthy(); return output.includes('TRIAGE_PRIMARY') && output.includes('TRIAGE_STACK'); }, observationDeadline - 200_000_000n, 'Actual reporter withheld failure detail until root completion');
      assert.equal(exited, false, 'failure detail arrived while the actual root remained held');
    } else {
      writeRecord(channel, 'barrier-start', { setupHash: channel.setupHash, observeHash });
      assert.equal((await waitRecord('barrier-start-ack', observationDeadline)).record.observeHash, observeHash);
      const intervalEnd = now() + 200_000_000n;
      if (intervalEnd + 200_000_000n >= observationDeadline) throw new Error('Insufficient original observation budget for held interval');
      await until(() => { healthy(); return now() >= intervalEnd; }, observationDeadline - 200_000_000n, 'Held Spec interval did not finish');
      writeRecord(channel, 'barrier-end', { setupHash: channel.setupHash, observeHash });
      assert.equal((await waitRecord('barrier-end-ack', observationDeadline - 200_000_000n)).record.observeHash, observeHash);
    }
    sendRelease();
    const ack = await waitRecord('released', observationDeadline);
    acknowledgedHash = ack.record.releaseHash;
    assert.equal(acknowledgedHash, releaseHash); released = true;
    const end = await bounded(closed, 5000, 'Synthetic reporter child did not close');
    healthy();
    assert.deepEqual(end, { code: 1, signal: null }, 'the original failed case remains failed');
    assert.equal(stdoutEOF && stderrEOF, true, 'both captures reached natural EOF');
    assert.ok(output.includes('TRIAGE_PRIMARY') && output.includes('TRIAGE_STACK'));
    assert.equal(markerBeforeRelease, expectEarly, 'continuous pre-release marker latch');
    assert.equal(errors, '');
  } catch (error) { failed = true; primary = error; }
  if (failed && !released) {
    try {
      sendRelease();
      if (observationDeadline === undefined) throw new Error('No validated observation stage for release');
      const ack = await waitRecord('released', observationDeadline);
      acknowledgedHash = ack.record.releaseHash;
      assert.equal(acknowledgedHash, releaseHash); released = true;
    } catch (error) { cleanup.push(error); }
  }
  if (!closedObserved) {
    try { sendRelease(); } catch (error) { cleanup.push(error); }
    try { await bounded(closed, 5000, 'Owned synthetic child failed to close after release'); }
    catch (error) {
      cleanup.push(error);
      try { if (!exited) child.kill('SIGTERM'); } catch (killError) { cleanup.push(killError); }
      try { await bounded(closed, 2000, 'Owned synthetic child termination remained unobserved'); } catch (last) { cleanup.push(last); }
    }
  }
  try { healthy(); } catch (error) { cleanup.push(error); }
  const final = detachOwned([child.stdout!, child.stderr!, child], removers, [], { released, exited, closed: closedObserved, stdoutEOF, stderrEOF });
  cleanup.push(...final.failures);
  if (final.unknownClose || final.unknownCapture) cleanup.push(new Error('Owned close/capture remains unknown after final handle detachment'));
  // No channel deletion: incomplete or uncertain artifacts remain available to the integrator.
  finishReporterProbe(failed, primary, cleanup, {
    held: heldHash !== '', observing: observeHash !== '', released, releaseHash, acknowledgedHash,
    end: observedEnd, stdoutEOF, stderrEOF, primaryDetail: output.includes('TRIAGE_PRIMARY'),
    stackDetail: output.includes('TRIAGE_STACK'), stderr: errors,
  }, chronology);
  return JSON.stringify({ chronology, ...final, failures: final.failures.length });
}

function literalError(message: string, stack: string): Error {
  const value = new Error(message);
  Object.defineProperty(value, 'stack', { value: stack, configurable: true });
  return value;
}
const decoded = (value: unknown) => JSON.parse(serializeFailureObservation(value).line);

test('configured browser reporter exposes the actual failure before the held root completes', async t => {
  const primary = new Error('Actual reporter withheld failure detail until root completion');
  const valid: ReporterClosure = { held: true, observing: true, released: true, releaseHash: 'a'.repeat(64),
    acknowledgedHash: 'a'.repeat(64), end: { code: 1, signal: null }, stdoutEOF: true, stderrEOF: true,
    primaryDetail: true, stackDetail: true, stderr: '' };
  assert.throws(() => finishReporterProbe(true, primary, [], valid, []), error => error === primary);
  const expired = new Error('Actual fixture worker expired or failed its protocol');
  assert.throws(() => finishReporterProbe(true, primary, [expired], valid, []), error =>
    error instanceof AggregateError && error.errors[0] === primary && error.errors[1] === expired);
  for (const change of [{ released: false }, { acknowledgedHash: undefined }, { acknowledgedHash: 'b'.repeat(64) },
    { end: { code: 97, signal: null } }, { end: undefined }, { stdoutEOF: false }, { stderrEOF: false },
    { primaryDetail: false }, { stackDetail: false }, { stderr: 'protocol failure' }]) {
    assert.throws(() => finishReporterProbe(true, primary, [], { ...valid, ...change }, []), error =>
      error instanceof AggregateError && error.errors[0] === primary && error.errors.length === 2);
  }
  t.diagnostic(await reporterProbe(true));
});

test('the actual spec negative control defers detail while the root is held', async t => {
  channelFirstWriteControls();
  for (const ready of [false, true]) for (const finished of [20_000_000_000n, 20_001_000_000n]) {
    let clock = 19_999_000_000n, calls = 0;
    await assert.rejects(until(() => { calls++; clock = finished; return ready; }, 20_000_000_000n, 'predicate returned late', () => clock), /predicate returned late/);
    assert.equal(calls, 1, 'the synchronous predicate actually ran before its late return was refused');
  }
  let clock = 19_999_000_000n;
  await until(() => { clock = 19_999_500_000n; return true; }, 20_000_000_000n, 'unexpected early refusal', () => clock);
  const stage = new ObservationStage(10_000_000_000n);
  stage.begin(9_999_000_000n, 14_999_000_000n); assert.equal(stage.deadline, 14_999_000_000n);
  assert.throws(() => stage.begin(9_999_000_000n, 15_000_000_000n)); assert.equal(stage.deadline, 14_999_000_000n);
  assert.throws(() => new ObservationStage(10_000_000_000n).begin(10_000_000_000n, 14_999_000_000n));
  assert.throws(() => new ObservationStage(10_000_000_000n).begin(9_999_000_000n, 15_000_000_001n));
  assert.throws(() => new ObservationStage(10_000_000_000n).begin(9_999_000_000n, 9_999_000_000n));
  assert.equal(SETUP_BUDGET_NS, 30_000_000_000n, 'shared bounded startup allowance');
  const firstSetupInstant = 10_000_000_000n, setupEnd = 40_000_000_000n;
  const earliest = new ObservationStage(setupEnd);
  earliest.begin(firstSetupInstant, firstSetupInstant + 5_000_000_000n);
  assert.equal(earliest.deadline, 15_000_000_000n);
  assert.throws(() => new ObservationStage(setupEnd).begin(firstSetupInstant - 1n, 15_000_000_000n));
  assert.throws(() => new ObservationStage(setupEnd).begin(firstSetupInstant, 15_000_000_001n));
  assert.throws(() => new ObservationStage(setupEnd).begin(setupEnd, setupEnd + 5_000_000_000n));
  const latest = new ObservationStage(setupEnd);
  latest.begin(39_999_000_000n, 44_999_000_000n);
  assert.equal(latest.deadline, 44_999_000_000n);
  t.diagnostic(await reporterProbe(false, true));
});

test('ordered non-enumerable cleanup children and cause survive with original throw identity', () => {
  const labels = ['Owned context close', 'Owned browser close', 'Owned server close'];
  const stacks = ['TRIAGE_CONTEXT_STACK', 'TRIAGE_BROWSER_STACK', 'TRIAGE_SERVER_STACK'];
  const children = labels.map((label, i) => Object.freeze(literalError(label, stacks[i])));
  const cause = Object.freeze(literalError('TRIAGE_CAUSE', 'TRIAGE_CAUSE_STACK'));
  const primary = new AggregateError(children, 'Owned browser transport fixture cleanup failed', { cause });
  Object.defineProperty(primary, 'stack', { value: 'TRIAGE_PARENT_STACK', configurable: true });
  Object.freeze(primary.errors); Object.freeze(primary);
  assert.equal(Object.getOwnPropertyDescriptor(primary, 'errors')!.enumerable, false);
  const graph = decoded(primary), root = graph.nodes[graph.primary.node];
  assert.deepEqual(root.errors.items.map((ref: { node: number }) => graph.nodes[ref.node].fields.message.value), labels);
  assert.deepEqual(root.errors.items.map((ref: { node: number }) => graph.nodes[ref.node].fields.stack.value), stacks);
  assert.equal(graph.nodes[root.cause.node].fields.stack.value, 'TRIAGE_CAUSE_STACK');
  assert.equal(root.fields.stack.value, 'TRIAGE_PARENT_STACK');
  const records: string[] = [];
  let actual: unknown;
  try { rethrowObservedFailure(primary, line => { records.push(line); }); } catch (error) { actual = error; }
  assert.equal(actual, primary);
  assert.equal(records.length, 1);
  assert.equal(JSON.parse(records[0]).nodes[0].fields.message.value, primary.message);
  assert.equal(Object.isFrozen(primary), true);
});

test('hostile getters proxies coercion and formatting stay uncalled', () => {
  let calls = 0;
  const hostile = Object.create(null);
  for (const key of ['name', 'message', 'stack', 'cause', 'errors']) Object.defineProperty(hostile, key, { get() { calls++; throw new Error('Getter must not execute'); } });
  hostile.toJSON = () => { calls++; throw new Error('toJSON must not execute'); };
  hostile.toString = () => { calls++; throw new Error('toString must not execute'); };
  const graph = decoded(hostile);
  assert.equal(graph.incomplete, true);
  assert.equal(graph.nodes[0].fields.stack.reason, 'accessor');
  const proxy = new Proxy({}, { get() { calls++; throw new Error('get'); }, getOwnPropertyDescriptor() { calls++; throw new Error('descriptor'); }, getPrototypeOf() { calls++; throw new Error('prototype'); } });
  assert.deepEqual(decoded(proxy).primary, { unavailable: 'proxy' });
  const revoked = Proxy.revocable({}, {}); revoked.revoke();
  assert.deepEqual(decoded(revoked.proxy).primary, { unavailable: 'proxy' });
  const native = new Error('native accessor');
  Object.defineProperty(native, 'stack', { get() { calls++; throw new Error('native stack getter must not execute'); } });
  assert.equal(decoded(native).nodes[0].fields.stack.reason, 'accessor');
  const previousFormatter = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace');
  try {
    Object.defineProperty(Error, 'prepareStackTrace', { configurable: true, value() { calls++; throw new Error('lazy formatter must not execute'); } });
    const lazy = decoded(new Error('lazy native stack'));
    assert.equal(lazy.nodes[0].fields.stack.status, 'unreadable');
  } finally {
    if (previousFormatter) Object.defineProperty(Error, 'prepareStackTrace', previousFormatter);
    else delete (Error as { prepareStackTrace?: typeof Error.prepareStackTrace }).prepareStackTrace;
  }
  // Array indexes, not a user iterator, are the only aggregate traversal surface.
  const array = [{ name: 'child', message: 'm', stack: 's' }];
  Object.defineProperty(array, Symbol.iterator, { get() { calls++; throw new Error('iterator getter'); } });
  const indexed = decoded({ name: 'root', message: 'm', stack: 's', errors: array });
  assert.equal(indexed.nodes[0].errors.items.length, 1);
  assert.equal(indexed.nodes[1].fields.name.value, 'child');
  const arrayFunction = [{ name: 'child', message: 'm', stack: 's' }];
  Object.defineProperty(arrayFunction, Symbol.iterator, { value() { calls++; throw new Error('iterator function'); } });
  assert.equal(decoded({ name: 'root', message: 'm', stack: 's', errors: arrayFunction }).nodes.length, 2);
  const inherited = (levels: number) => {
    let value = { name: 'inherited-name' };
    for (let i = 0; i < levels; i++) value = Object.create(value);
    Object.assign(value, { message: 'm', stack: 's' }); return value;
  };
  const legalName = decoded(inherited(8));
  assert.deepEqual(legalName.nodes[0].fields.name, { status: 'data', value: 'inherited-name', truncated: false });
  assert.deepEqual(legalName.issues, []);
  const excessiveName = decoded(inherited(9));
  assert.deepEqual(excessiveName.nodes[0].fields.name, { status: 'unreadable', reason: 'prototype_limit' });
  assert.deepEqual(excessiveName.issues, ['unreadable_field']);
  const accessorHolder = Object.defineProperty({}, 'name', { get() { calls++; throw new Error('inherited name getter'); } });
  const accessorRoot = Object.assign(Object.create(accessorHolder), { message: 'm', stack: 's' });
  assert.deepEqual(decoded(accessorRoot).nodes[0].fields.name, { status: 'unreadable', reason: 'accessor' });
  const proxyHolder = new Proxy({}, { getPrototypeOf() { calls++; throw new Error('prototype trap'); }, getOwnPropertyDescriptor() { calls++; throw new Error('descriptor trap'); } });
  const proxyRoot = Object.assign(Object.create(proxyHolder), { message: 'm', stack: 's' });
  assert.deepEqual(decoded(proxyRoot).nodes[0].fields.name, { status: 'unreadable', reason: 'proxy' });
  assert.equal(calls, 0);
});

test('cycles depth nodes text and UTF8 bytes have explicit finite limits', () => {
  assert.deepEqual(FAILURE_DIAGNOSTIC_LIMITS, { depth: 8, nodes: 64, bytes: 65536, text: 4096, indexes: 64 });
  const plain = (name = 'n', message = 'm') => ({ name, message, stack: 's' });
  const chainAt = (lastDepth: number) => {
    let value: Record<string, unknown> = plain();
    for (let i = 0; i < lastDepth; i++) value = { ...plain(), cause: value };
    return value;
  };
  const depth8 = decoded(chainAt(8));
  assert.equal(depth8.nodes.length, 9); assert.deepEqual(depth8.issues, []);
  assert.deepEqual(depth8.nodes[8].cause, { status: 'missing' });
  const depth9 = decoded(chainAt(9));
  assert.equal(depth9.nodes.length, 9); assert.deepEqual(depth9.issues, ['depth_limit']);
  assert.deepEqual(depth9.nodes[8].cause, { unavailable: 'depth_limit' });
  const unique = (count: number) => decoded({ ...plain(), errors: Array.from({ length: count }, () => plain()) });
  const nodes64 = unique(63);
  assert.equal(nodes64.nodes.length, 64); assert.deepEqual(nodes64.issues, []);
  assert.equal(nodes64.nodes[0].errors.items.length, 63);
  const nodes65 = unique(64);
  assert.equal(nodes65.nodes.length, 64); assert.deepEqual(nodes65.issues, ['node_limit']);
  assert.equal(nodes65.nodes[0].errors.items.length, 64); assert.equal(nodes65.nodes[0].errors.omitted, 0);
  assert.deepEqual(nodes65.nodes[0].errors.items[63], { unavailable: 'node_limit' });
  const shared = plain();
  const indexes64 = decoded({ ...plain(), errors: Array(64).fill(shared) });
  assert.equal(indexes64.nodes.length, 2); assert.deepEqual(indexes64.issues, []);
  assert.deepEqual(indexes64.nodes[0].errors.items[63], { node: 1, cycle: false });
  const indexes65 = decoded({ ...plain(), errors: Array(65).fill(shared) });
  assert.equal(indexes65.nodes.length, 2); assert.deepEqual(indexes65.issues, ['index_limit']);
  assert.equal(indexes65.nodes[0].errors.items.length, 64); assert.equal(indexes65.nodes[0].errors.total, 65); assert.equal(indexes65.nodes[0].errors.omitted, 1);
  for (const size of [4096, 4097]) {
    const text = decoded(plain('n', 'x'.repeat(size)));
    assert.equal(text.nodes.length, 1);
    assert.deepEqual(text.nodes[0].fields.message, { status: 'data', value: 'x'.repeat(4096), truncated: size === 4097 });
    assert.deepEqual(text.issues, size === 4097 ? ['text_limit'] : []);
  }
  // Literal independent schema arithmetic was frozen before code; no competing cap is reached.
  const lengths = [...Array(14).fill(4095), 3654];
  const byteInput = (sizes: number[]) => ({ name: 'r', message: '\u0000\n\u00e9\ud83d\ude80', stack: 's', errors: sizes.map(size => plain('n', 'x'.repeat(size))) });
  const manualRecord = (sizes: number[]) => ({
    schema: 'native-failure-diagnostic/1', primary: { node: 0 }, administration: [], incomplete: false, issues: [],
    nodes: [0, ...sizes.map((_, i) => i + 1)].map(id => ({
      id, kind: 'object', fields: {
        name: { status: 'data', value: id === 0 ? 'r' : 'n', truncated: false },
        message: { status: 'data', value: id === 0 ? '\u0000\n\u00e9\ud83d\ude80' : 'x'.repeat(sizes[id - 1]), truncated: false },
        stack: { status: 'data', value: 's', truncated: false },
      }, cause: { status: 'missing' }, errors: id === 0
        ? { status: 'data', items: sizes.map((_, i) => ({ node: i + 1 })), total: 15, omitted: 0 }
        : { status: 'missing' },
    })),
  });
  const expected = JSON.stringify(manualRecord(lengths)) + '\n';
  assert.equal(Buffer.byteLength(expected, 'utf8'), 65536);
  assert.equal(Buffer.byteLength(JSON.stringify(manualRecord(Array(15).fill(0))) + '\n', 'utf8'), 4552);
  const exact = serializeFailureObservation(byteInput(lengths));
  assert.equal(exact.line, expected); assert.equal(exact.incomplete, false); assert.equal(exact.serializationFailed, false);
  const overLengths = lengths.slice(); overLengths[14]++;
  assert.equal(Buffer.byteLength(JSON.stringify(manualRecord(overLengths)) + '\n', 'utf8'), 65537);
  const over = serializeFailureObservation(byteInput(overLengths));
  assert.deepEqual(JSON.parse(over.line), { schema: 'native-failure-diagnostic/1', incomplete: true, issues: ['byte_limit'], observedNodes: 16, writerFailurePresent: false, detailsUnavailable: true });
  assert.equal(over.serializationFailed, false); assert.ok(Buffer.byteLength(over.line, 'utf8') < 65536);
  const cycle: Record<string, unknown> = { name: 'cycle', message: 'cycle', stack: 'cycle' };
  cycle.cause = cycle; cycle.errors = [cycle, cycle];
  const c = decoded(cycle);
  assert.equal(c.nodes[0].cause.cycle, true);
  assert.equal(c.nodes[0].errors.items[0].node, c.nodes[0].errors.items[1].node);
  let chain: unknown = { name: 'end' };
  for (let i = 0; i < 10; i++) chain = { name: 'chain', cause: chain };
  assert.ok(decoded(chain).issues.includes('depth_limit'));
  const many = new AggregateError(Array.from({ length: 70 }, (_, i) => ({ name: 'child', message: `child${i}`, stack: 'literal' })), 'many');
  const limited = decoded(many);
  assert.ok(limited.nodes.length <= FAILURE_DIAGNOSTIC_LIMITS.nodes);
  assert.ok(limited.issues.includes('node_limit') || limited.issues.includes('byte_limit'));
  const huge = { name: 'huge', message: '\u0000'.repeat(100000), stack: '\ud83d\ude80'.repeat(100000), errors: Array.from({ length: 64 }, () => ({ name: 'n', message: '\u0000'.repeat(5000), stack: 's'.repeat(5000) })) };
  const encoded = serializeFailureObservation(huge);
  assert.ok(Buffer.byteLength(encoded.line, 'utf8') <= 65536);
  assert.equal(encoded.line.endsWith('\n'), true);
  assert.equal(encoded.incomplete, true);
  assert.equal(JSON.parse(encoded.line).incomplete, true);
  assert.equal(serializeFailureObservation('\u0000'.repeat(100000)).incomplete, true);
});

test('primitive throws retain type without custom coercion', () => {
  for (const value of [undefined, null, false, 0, -0, NaN, Infinity, -Infinity, 1n, Symbol('literal'), 'literal']) {
    const graph = decoded(value);
    assert.equal(graph.nodes[0].kind, value === null ? 'null' : typeof value);
    let thrown = false, actual: unknown;
    try { rethrowObservedFailure(value, () => {}); } catch (error) { thrown = true; actual = error; }
    assert.equal(thrown, true); assert.ok(Object.is(actual, value));
  }
  const fn = () => { throw new Error('function must not execute'); };
  assert.equal(decoded(fn).nodes[0].detailUnavailable, 'function_not_inspected');
});

test('writer failure has a separate bounded record and cannot replace the primary', () => {
  const primary = literalError('original', 'ORIGINAL_STACK'), writer = literalError('writer sentinel', 'WRITER_STACK');
  const fallback: string[] = [];
  const outcome = observeFailure(primary, () => { throw writer; }, line => { fallback.push(line); });
  assert.equal(outcome.writerFailure, writer); assert.equal(outcome.writerFailed, true);
  assert.equal(outcome.fallbackWriteReturned, true); assert.equal(fallback.length, 1);
  const graph = JSON.parse(fallback[0]);
  assert.equal(graph.nodes[graph.primary.node].fields.stack.value, 'ORIGINAL_STACK');
  assert.equal(graph.nodes[graph.administration[0].error.node].fields.stack.value, 'WRITER_STACK');
  let actual: unknown;
  try { rethrowObservedFailure(primary, () => { throw writer; }, () => {}); } catch (error) { actual = error; }
  assert.equal(actual, primary);
  const keysDescriptor = Object.getOwnPropertyDescriptor(Object, 'keys')!;
  const sentinel = Object.freeze({ serializer: 'exact sentinel' });
  const serialized: string[] = [], rethrowRecords: string[] = [];
  let serializedOutcome: ReturnType<typeof observeFailure> | undefined, serializationThrown: unknown;
  try {
    Object.defineProperty(Object, 'keys', { ...keysDescriptor, value() { throw sentinel; } });
    serializedOutcome = observeFailure(primary, line => { serialized.push(line); });
    try { rethrowObservedFailure(primary, line => { rethrowRecords.push(line); }); } catch (error) { serializationThrown = error; }
  } finally { Object.defineProperty(Object, 'keys', keysDescriptor); }
  // No assertion/await/harness continuation occurs before full descriptor restoration.
  assert.deepEqual(Object.getOwnPropertyDescriptor(Object, 'keys'), keysDescriptor);
  assert.equal(serializedOutcome!.serializationFailures.length, 1);
  assert.equal(serializedOutcome!.serializationFailures[0], sentinel);
  assert.equal(serializedOutcome!.writeReturned, true); assert.equal(serializedOutcome!.writerFailed, false);
  assert.equal(serializedOutcome!.fallbackWriteReturned, false); assert.equal(serializedOutcome!.fallbackWriterFailed, false);
  assert.equal(serialized.length, 1); assert.equal(rethrowRecords.length, 1); assert.equal(serializationThrown, primary);
  for (const line of [...serialized, ...rethrowRecords]) {
    assert.deepEqual(JSON.parse(line), { schema: 'native-failure-diagnostic/1', incomplete: true, issues: ['serialization_failure'], observedNodes: 1, writerFailurePresent: false, detailsUnavailable: true });
    assert.ok(Buffer.byteLength(line, 'utf8') <= 65536); assert.equal(line.endsWith('\n'), true);
  }

});

test('both failed sinks retain outcomes and the primary identity', () => {
  const primary = Object.freeze({ name: 'original', message: 'original', stack: 'ORIGINAL' });
  const first = new Error('first sink'), second = new Error('second sink');
  let attempts = 0;
  const outcome = observeFailure(primary, () => { attempts++; throw first; }, () => { attempts++; throw second; });
  assert.equal(attempts, 2); assert.equal(outcome.writerFailure, first); assert.equal(outcome.fallbackWriterFailure, second);
  assert.equal(outcome.fallbackWriterFailed, true); assert.equal(outcome.writeReturned, false);
  let actual: unknown;
  try { rethrowObservedFailure(primary, () => { throw first; }, () => { throw second; }); } catch (error) { actual = error; }
  assert.equal(actual, primary);
  const events = { cancel: 0, remove: 0, destroy: 0, unref: 0, foreign: 0 };
  const fakeStream = () => Object.assign(new EventEmitter(), { destroy() { events.destroy++; }, unref() { events.unref++; } });
  const streams = [fakeStream(), fakeStream()];
  const fakeChild = Object.assign(new EventEmitter(), { unref() { events.unref++; } });
  streams[0].on('foreign', () => { events.foreign++; });
  const tracked = () => {};
  for (const name of ['data', 'end', 'close']) streams[0].on(name, tracked);
  const removers = ['data', 'end', 'close'].map(name => () => { streams[0].removeListener(name, tracked); events.remove++; });
  const state = { released: false, exited: true, closed: false, stdoutEOF: false, stderrEOF: false };
  const detached = detachOwned([...streams, fakeChild], removers, Array.from({ length: 2 }, () => () => { events.cancel++; }), state);
  assert.deepEqual(events, { cancel: 2, remove: 3, destroy: 2, unref: 3, foreign: 0 });
  for (const name of ['data', 'end', 'close']) assert.equal(streams[0].listenerCount(name), 0);
  assert.equal(streams[0].listenerCount('foreign'), 1);
  assert.deepEqual([...streams, fakeChild].map(handle => handle.listenerCount('error')), [1, 1, 1]);
  streams[0].emit('foreign'); assert.equal(events.foreign, 1);
  assert.equal(detached.released, false); assert.equal(detached.exited, true); assert.equal(detached.closed, false);
  assert.equal(detached.stdoutEOF || detached.stderrEOF, false);
  assert.equal(detached.unknownClose && detached.unknownCapture && detached.unknownDescendants, true);
  assert.equal(Object.isFrozen(detached), true); assert.deepEqual(detached.failures, []);
  fakeChild.emit('close'); state.closed = true; // Late fake events cannot rewrite retained unknown state.
  assert.equal(detached.closed, false); assert.equal(detached.unknownClose, true);

});

test('exact frozen count acceptance rejects missing duplicate changed and incomplete evidence', () => {
  const rows = ['# tests 344', '# pass 344', '# fail 0', '# cancelled 0', '# skipped 0', '# todo 0'];
  const good = rows.join('\n') + '\n';
  assert.equal(evaluateBrowserCountControl(good, true).countPass, true);
  assert.equal(evaluateBrowserCountControl(good, false).countPass, false);
  for (let i = 0; i < rows.length; i++) {
    assert.equal(evaluateBrowserCountControl(rows.filter((_, j) => j !== i).join('\n'), true).countPass, false);
    assert.equal(evaluateBrowserCountControl(good + rows[i] + '\n', true).countPass, false);
    const changed = rows.map((row, j) => j === i ? row.replace(/\d+$/, i < 2 ? '343' : '1') : row).join('\n');
    assert.equal(evaluateBrowserCountControl(changed, true).countPass, false);
  }
});
