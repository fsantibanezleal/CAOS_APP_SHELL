import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { connectChannel, ObservationStage, parseDeadline, readRecord, writeRecord, SETUP_BUDGET_NS } from './failure-diagnostic-channel.mjs';

test('synthetic first failure', () => {
  const failure = new Error('TRIAGE_PRIMARY');
  Object.defineProperty(failure, 'stack', { value: 'Error: TRIAGE_PRIMARY\n    at TRIAGE_STACK (synthetic-fixture:1:1)', configurable: true });
  throw failure;
});

test('synthetic held root', async () => {
  const { channel, setup } = connectChannel(process.env, fileURLToPath(new URL('../..', import.meta.url)));
  const stage = new ObservationStage(parseDeadline(setup.record.deadline));
  const connectedAt = process.hrtime.bigint();
  if (connectedAt < stage.deadline - SETUP_BUDGET_NS || connectedAt >= stage.deadline) throw new Error('Fixture setup clock is inconsistent or expired');
  await new Promise((resolve, reject) => {
    let poll, expiry, heldHash = '', observeHash = '', done = false;
    const seen = new Set();
    const cancel = () => { clearInterval(poll); clearTimeout(expiry); };
    const expire = () => {
      if (done) return;
      done = true; cancel();
      try { writeRecord(channel, 'expired', { setupHash: channel.setupHash, phase: stage.started ? 'observation' : 'setup' }); }
      finally { process.exit(97); } // This exact owned fixture worker only; no PID/host action.
    };
    const arm = () => {
      clearTimeout(expiry);
      const remaining = stage.deadline - process.hrtime.bigint();
      if (remaining <= 0n) { expire(); return; }
      expiry = setTimeout(expire, Math.max(1, Math.ceil(Number(remaining) / 1_000_000)));
    };
    const check = () => {
      if (done) return;
      try {
        if (process.hrtime.bigint() >= stage.deadline) { expire(); return; }
        const observe = readRecord(channel, 'observe');
        if (observe && !stage.started) {
          if (observe.record.heldHash !== heldHash) throw new Error('Observe does not reference held acknowledgement');
          stage.begin(process.hrtime.bigint(), parseDeadline(observe.record.deadline));
          observeHash = observe.hash; arm();
          writeRecord(channel, 'observing', { setupHash: channel.setupHash, observeHash });
        } else if (observe && observe.hash !== observeHash) throw new Error('Observation bytes changed');
        if (!stage.started) return;
        for (const kind of ['barrier-start', 'barrier-end']) {
          const barrier = readRecord(channel, kind);
          if (!barrier || seen.has(kind)) continue;
          if (barrier.record.observeHash !== observeHash) throw new Error('Barrier observation mismatch');
          if (kind === 'barrier-end' && !seen.has('barrier-start')) throw new Error('Barrier chronology mismatch');
          if (process.hrtime.bigint() >= stage.deadline) throw new Error('Late barrier');
          seen.add(kind);
          writeRecord(channel, `${kind}-ack`, { setupHash: channel.setupHash, observeHash });
        }
        const release = readRecord(channel, 'release');
        if (!release) return;
        if (release.record.heldHash !== heldHash || release.record.observeHash !== observeHash || process.hrtime.bigint() >= stage.deadline) throw new Error('Release mismatch or expiry');
        writeRecord(channel, 'released', { setupHash: channel.setupHash, releaseHash: release.hash });
        done = true; cancel(); resolve();
      } catch (error) {
        done = true; cancel();
        try { writeRecord(channel, 'worker-failure', { setupHash: channel.setupHash, phase: 'protocol' }); }
        catch (recordError) { reject(new AggregateError([error, recordError], 'Worker protocol and failure record failed', { cause: error })); return; }
        reject(error);
      }
    };
    // Release path and finite expiry are installed before the held acknowledgement.
    poll = setInterval(check, 5); arm();
    if (!done) {
      try { heldHash = writeRecord(channel, 'held', { setupHash: channel.setupHash }); }
      catch (error) { done = true; cancel(); reject(error); }
    }
  });
});
