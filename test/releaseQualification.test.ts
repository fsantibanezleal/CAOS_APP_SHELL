import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const guard = join(root, 'scripts/check_ci_budget.py');
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

// These tiny authored workflows measure the real policy guard's behavior. They
// execute no workflow, browser, training job or simulated release qualification.
test('adversarial: workflow timeout ceiling refuses unsupported values', { timeout: 120_000 }, async (t) => {
  const configured = process.env.CAOS_TEMP_ROOT ?? process.env.RUNNER_TEMP;
  assert.ok(configured && isAbsolute(configured), 'setup requires an explicit external scratch root');
  const scratch = realpathSync(configured);
  const rel = relative(realpathSync(root), scratch);
  assert.ok(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), 'scratch must be outside the repository');
  const out = mkdtempSync(join(scratch, 'shell-ci-budget-'));
  const before = hash(guard);
  const cases: Array<{ id: string; value?: string; style?: string; exit: number }> = [
    { id: 'one-minute', value: '1', exit: 0 },
    { id: 'thirty-minutes', value: '30', exit: 0 },
    { id: 'missing-timeout', exit: 1 },
    { id: 'zero-minutes', value: '0', exit: 1 },
    { id: 'thirty-one-minutes', value: '31', exit: 1 },
    { id: 'seventy-five-minutes', value: '75', exit: 1 },
    { id: 'fractional-minutes', value: '1.5', exit: 1 },
    { id: 'quoted-number', value: '"30"', exit: 1 },
    { id: 'expression', value: '${{ 30 }}', exit: 1 },
    { id: 'not-a-number', value: 'NaN', exit: 1 },
    { id: 'timeout-comment', value: '30 # literal limit', exit: 0 },
    { id: 'duplicate-timeout', value: '30\n    timeout-minutes: 30', exit: 1 },
    { id: 'commented-job-positive', value: '30', style: 'commented', exit: 0 },
    { id: 'commented-job-over-limit', value: '75', style: 'commented', exit: 1 },
    { id: 'inline-job-over-limit', value: '75', style: 'inline-job', exit: 1 },
    { id: 'inline-jobs-over-limit', value: '75', style: 'inline-jobs', exit: 1 },
    { id: 'quoted-job-over-limit', value: '75', style: 'quoted', exit: 1 },
    { id: 'duplicate-job', value: '30', style: 'duplicate', exit: 1 },
    { id: 'unbounded-local-reusable', style: 'reusable-local', exit: 1 },
    { id: 'unbounded-remote-reusable', style: 'reusable-remote', exit: 1 },
    { id: 'caller-timeout-does-not-bound-reusable', value: '30', style: 'reusable-local', exit: 1 },
  ];
  try {
    for (const item of cases) await t.test(item.id, () => {
      const fixture = join(out, item.id);
      const workflows = join(fixture, '.github/workflows');
      mkdirSync(workflows, { recursive: true });
      const timeout = item.value === undefined ? '' : `    timeout-minutes: ${item.value}\n`;
      const job = '    runs-on: ubuntu-latest\n' + timeout + '    steps:\n      - run: echo checked\n';
      let jobs = 'jobs:\n  check:\n' + job;
      if (item.style === 'commented') jobs = 'jobs:\n  check: # actual job\n' + job;
      if (item.style === 'quoted') jobs = 'jobs:\n  "check":\n' + job;
      if (item.style === 'duplicate') jobs += '  check:\n' + job;
      if (item.style === 'inline-job') jobs = `jobs:\n  check: {runs-on: ubuntu-latest, timeout-minutes: ${item.value}, steps: [{run: echo checked}]}\n`;
      if (item.style === 'inline-jobs') jobs = `jobs: {check: {runs-on: ubuntu-latest, timeout-minutes: ${item.value}, steps: [{run: echo checked}]}}\n`;
      if (item.style === 'reusable-local' || item.style === 'reusable-remote') {
        const target = item.style === 'reusable-local' ? './.github/workflows/uninspected.yml' : 'someone/workflows/.github/workflows/uninspected.yml@main';
        jobs = 'jobs:\n  check:\n    uses: ' + target + '\n' + timeout;
      }
      const yaml = 'name: Authored budget fixture\non:\n  push:\n    branches: [main, develop]\n'
        + 'concurrency:\n  group: authored-fixture\n  cancel-in-progress: true\n' + jobs;
      writeFileSync(join(workflows, 'ci.yml'), yaml);
      const child = spawnSync(process.env.CAOS_CI_BUDGET_PYTHON ?? 'python', ['-B', guard, fixture], {
        encoding: 'utf8', timeout: 10_000, maxBuffer: 1024 * 1024,
        cwd: root, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
      writeFileSync(join(fixture, 'guard.stdout.log'), child.stdout ?? '');
      writeFileSync(join(fixture, 'guard.stderr.log'), child.stderr ?? '');
      writeFileSync(join(fixture, 'outcome.json'), JSON.stringify({
        scope: 'Authored workflow policy fixture only; no workflow execution',
        id: item.id, expected_exit: item.exit, actual_exit: child.status,
        signal: child.signal, launch_error: child.error?.message ?? null, source_sha256: before,
      }, null, 2) + '\n');
      assert.equal(child.error, undefined, 'setup: actual Python guard must launch and settle');
      assert.equal(child.signal, null, 'setup: actual Python guard must not time out or be signalled');
      assert.equal(child.stderr, '', 'setup: syntax/import errors are not intended policy refusals');
      assert.equal(child.status, item.exit, `actual timeout policy for ${item.id}: ${child.stdout}`);
      if (item.exit === 0) assert.match(child.stdout, /^ci budget: OK\s*$/);
      else assert.match(child.stdout, /timeout-minutes/, 'the actual refusal must concern the timeout policy');
    });
  } finally {
    assert.equal(hash(guard), before, 'the tests must not edit the production guard');
  }
});

// Source-registration controls only. The child owns no browser/server/fixture or
// CLI process: every corresponding imported port in the actual module throws.
// vm.SourceTextModule needs its own explicit flag; normal C1 invocations need no
// new runner flag, loader, production stub or unavailable built artifact.
const registrationCaptureSource = String.raw`
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const request = JSON.parse(process.argv[1]);
const sourcePath = join(request.root, 'test/gate-selftest.mjs');
assert.ok(statSync(sourcePath).size <= 8 * 1024 * 1024);
const source = readFileSync(sourcePath, 'utf8');
const digest = value => createHash('sha256').update(value).digest('hex');
const cases = [], groups = [], hooks = [], stack = [], deniedCalls = [];
const refs = new Map(), retained = [], events = [], metadataReads = [];
let nextRef = 0, phase = 'setup', evaluationError = null, infrastructureError = null;
let caseCallbacksCalledByRegistrationPort = 0, hookCallbacksCalledByRegistrationPort = 0;
const deny = name => (...args) => {
  deniedCalls.push({ port: name, phase });
  throw Object.assign(new Error('DENIED REGISTRATION ACTUATOR: ' + name), { code: 'ERR_TEST_ACTUATOR' });
};
const identity = fn => {
  assert.equal(typeof fn, 'function');
  if (!refs.has(fn)) { refs.set(fn, ++nextRef); retained.push(fn); }
  const text = Function.prototype.toString.call(fn);
  assert.ok(source.includes(text), 'actual original callback/hook source must occur verbatim in the loaded module');
  return { ref_id_within_instance: refs.get(fn), source_sha256: digest(text), source: text };
};
const optionsData = options => {
  assert.ok(options && typeof options === 'object' && !Array.isArray(options));
  const result = {};
  for (const key of Object.keys(options).sort()) {
    const descriptor = Object.getOwnPropertyDescriptor(options, key);
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'));
    const value = descriptor.value;
    assert.ok(['string', 'number', 'boolean'].includes(typeof value));
    result[key] = value;
  }
  return result;
};
function register(name, options, callback) {
  const optionsPresent = typeof options !== 'function';
  if (!optionsPresent) { callback = options; options = {}; }
  assert.equal(typeof name, 'string');
  const row = { name, group: [...stack], options_present: optionsPresent, options: optionsData(options), callback: identity(callback) };
  cases.push(row); events.push({ kind: 'case', ordinal: cases.length, group: [...stack] });
  // Retain the actual function reference. Never invoke a leaf callback here.
}
function describe(name, options, callback) {
  const optionsPresent = typeof options !== 'function';
  if (!optionsPresent) { callback = options; options = {}; }
  groups.push({ name, parent: [...stack], options_present: optionsPresent, options: optionsData(options), callback: identity(callback) });
  events.push({ kind: 'group', ordinal: groups.length, name });
  stack.push(name);
  try { assert.equal(callback(), undefined, 'only synchronous declaration structure is supported'); }
  finally { stack.pop(); }
}
function hook(kind, callback) {
  hooks.push({ kind, group: [...stack], callback: identity(callback) });
  events.push({ kind: 'hook', ordinal: hooks.length, hook: kind, group: [...stack] });
  // Retain the actual function reference. Never invoke a hook here.
}
const selectionEnv = {};
for (const [key, value] of Object.entries(request.selection)) {
  assert.ok(['CAOS_GATE_INPUT_FILE', 'CAOS_GATE_SHARD_INDEX'].includes(key));
  assert.equal(typeof value, 'string'); selectionEnv[key] = value;
}
const context = createContext({ URL, process: Object.freeze({
  env: Object.freeze({ CAOS_TEMP_ROOT: request.scratch, CAOS_GATE_TEST_CONCURRENCY: '1', ...selectionEnv }),
  execPath: '@registration-only-node', exit: deny('process.exit'),
}), console: { log: deny('console.log'), error: deny('console.error') },
setTimeout: deny('setTimeout'), setInterval: deny('setInterval'), fetch: deny('fetch'),
}, { codeGeneration: { strings: false, wasm: false } });
const modules = new Map();
function synthetic(name, values) {
  const module = new SyntheticModule(Object.keys(values), function () {
    for (const [key, value] of Object.entries(values)) this.setExport(key, value);
  }, { context, identifier: name });
  modules.set(name, module);
}
const allowedMetadata = new Set(request.metadata_files);
const readMetadata = (path, encoding) => {
  if (typeof path !== 'string' || !allowedMetadata.has(path)) return deny('fs.readFileSync outside authored input')();
  assert.ok(statSync(path).size <= 32768);
  const raw = readFileSync(path);
  metadataReads.push({ path, bytes: raw.length, sha256: digest(raw) });
  return encoding ? raw.toString(encoding) : raw;
};
synthetic('node:assert/strict', { default: assert });
synthetic('node:child_process', { spawnSync: deny('child_process.spawnSync') });
synthetic('node:http', { createServer: deny('http.createServer') });
synthetic('node:fs', { existsSync: deny('fs.existsSync'), readdirSync: deny('fs.readdirSync'),
  readFileSync: readMetadata, statSync: deny('fs.statSync'), writeFileSync: deny('fs.writeFileSync') });
synthetic('node:path', { extname, join });
synthetic('node:url', { fileURLToPath });
synthetic('node:test', { test: register, describe, before: callback => hook('before', callback), after: callback => hook('after', callback) });
synthetic('esbuild', { build: deny('esbuild.build') });
synthetic('./gate-fixture/build.mjs', { buildFixture: deny('buildFixture'), makePlant: deny('makePlant') });
synthetic('../gate/run.mjs', { runGate: deny('runGate') });
try {
  phase = 'parse';
  const module = new SourceTextModule(source, { context, identifier: pathToFileURL(sourcePath).href,
    initializeImportMeta(meta) { meta.url = pathToFileURL(sourcePath).href; },
    importModuleDynamically() { return deny('dynamic import')(); },
  });
  phase = 'link';
  await module.link(name => {
    assert.ok(modules.has(name), 'setup: unsupported execution/metadata import ' + name);
    return modules.get(name);
  });
  phase = 'evaluate';
  try { await module.evaluate({ timeout: 1000 }); }
  catch (error) { evaluationError = { name: error.name, code: error.code ?? null, message: error.message }; }
  phase = 'settled';
} catch (error) {
  infrastructureError = { phase, name: error.name, code: error.code ?? null, message: error.message };
}
const registration = { cases, groups, hooks, events,
  case_count: cases.length, group_count: groups.length, hook_count: hooks.length,
  retained_function_refs: retained.length,
  all_instance_refs_retained: retained.every(fn => retained[refs.get(fn) - 1] === fn),
  case_callbacks_called_by_registration_port: caseCallbacksCalledByRegistrationPort,
  hook_callbacks_called_by_registration_port: hookCallbacksCalledByRegistrationPort,
};
process.stdout.write(JSON.stringify({
  scope: 'Actual source registration under authored actuator denials only; no callback/hook/native execution or qualification',
  source_sha256: digest(source), original_source_bytes: Buffer.byteLength(source), source_rewritten: false,
  infrastructure_error: infrastructureError, evaluation_error: evaluationError, denied_calls: deniedCalls,
  metadata_reads: metadataReads, registration,
  contract_sha256: digest(JSON.stringify({ cases, groups, hooks })),
}));
`;

type RegistrationCapture = {
  source_sha256: string; source_rewritten: boolean; original_source_bytes: number;
  infrastructure_error: null | { phase: string; message: string };
  evaluation_error: null | { name: string; code: string | null; message: string };
  denied_calls: unknown[]; metadata_reads: unknown[]; contract_sha256: string;
  registration: {
    cases: Array<{ name: string; callback: { ref_id_within_instance: number; source_sha256: string; source: string } }>;
    groups: unknown[]; hooks: unknown[]; case_count: number; group_count: number; hook_count: number;
    retained_function_refs: number; all_instance_refs_retained: boolean;
    case_callbacks_called_by_registration_port: number; hook_callbacks_called_by_registration_port: number;
  };
};

let registrationScratch: string;
let foreignInput: string;
let baselineRegistration: RegistrationCapture;
function captureRegistration(id: string, selection: Record<string, string>): RegistrationCapture {
  const child = spawnSync(process.execPath, ['--experimental-vm-modules', '--input-type=module', '-e', registrationCaptureSource,
    JSON.stringify({ root, scratch: registrationScratch, selection, metadata_files: [foreignInput] })], {
    cwd: root, encoding: 'utf8', timeout: 15_000, maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, TEMP: registrationScratch, TMP: registrationScratch, CAOS_TEMP_ROOT: registrationScratch,
      NODE_OPTIONS: '', NODE_PATH: '' },
  });
  writeFileSync(join(registrationScratch, id + '.stdout.json'), child.stdout ?? '');
  writeFileSync(join(registrationScratch, id + '.stderr.log'), child.stderr ?? '');
  writeFileSync(join(registrationScratch, id + '.child.json'), JSON.stringify({
    scope: 'Exact owned pure Node VM child, synchronously waited through returned spawn result; no native actuator',
    pid: child.pid, status: child.status, signal: child.signal, error: child.error?.message ?? null,
    source_sha256: hash(join(root, 'test/gate-selftest.mjs')), inputs: selection,
  }, null, 2) + '\n');
  assert.equal(child.error, undefined, 'setup: pure registration child must launch and settle');
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0, 'setup: retain the exact acquired child PID');
  assert.equal(child.signal, null, 'setup: pure registration child must not time out or be signalled');
  assert.equal(child.status, 0, 'setup: parser/link/instrumentation process failure is not selection RED: ' + child.stderr);
  assert.ok(child.stderr === '' || /^\(node:\d+\) ExperimentalWarning: VM Modules is an experimental feature and might change at any time\r?\n\(Use .+ to show where the warning was created\)\r?\n$/.test(child.stderr),
    'setup: only the known VM experimental warning is admitted: ' + child.stderr);
  const captured = JSON.parse(child.stdout) as RegistrationCapture;
  assert.equal(captured.source_sha256, hash(join(root, 'test/gate-selftest.mjs')), 'actual source bytes must match the owned runtime');
  assert.equal(captured.source_rewritten, false, 'no inventory exports or production stub may be appended');
  assert.equal(captured.infrastructure_error, null, 'setup: parse/link/instrumentation errors are not behavior RED');
  assert.deepEqual(captured.denied_calls, [], 'setup: no case/hook/fixture/server/gate/CLI actuator may run');
  assert.equal(captured.registration.case_callbacks_called_by_registration_port, 0);
  assert.equal(captured.registration.hook_callbacks_called_by_registration_port, 0);
  return captured;
}

test('source control: actual full G15 registration is coherent under actuator denials', { timeout: 30_000 }, () => {
  const configured = process.env.CAOS_TEMP_ROOT ?? process.env.RUNNER_TEMP;
  assert.ok(configured && isAbsolute(configured), 'setup requires an explicit external scratch root');
  const scratch = realpathSync(configured);
  const rel = relative(realpathSync(root), scratch);
  assert.ok(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), 'scratch must be outside the repository');
  registrationScratch = mkdtempSync(join(scratch, 'shell-registration-tdd-'));
  foreignInput = join(registrationScratch, 'run-input.json');
  writeFileSync(foreignInput, JSON.stringify({ schema: 'foreign-g15-input/v1' }));
  baselineRegistration = captureRegistration('full-mode', {});
  assert.equal(baselineRegistration.evaluation_error, null, 'full mode must successfully evaluate the actual unchanged source');
  const actual = baselineRegistration.registration;
  assert.ok(actual.case_count > 0 && actual.case_count <= 512, 'discover the actual complete current registrations; no fixed283 oracle');
  assert.equal(actual.case_count, actual.cases.length);
  assert.equal(actual.group_count, actual.groups.length);
  assert.equal(actual.hook_count, actual.hooks.length);
  assert.equal(new Set(actual.cases.map(row => row.name)).size, actual.case_count);
  assert.equal(new Set(actual.cases.map(row => row.callback.ref_id_within_instance)).size, actual.case_count);
  assert.equal(actual.all_instance_refs_retained, true);
  assert.ok(actual.retained_function_refs >= actual.case_count);
  writeFileSync(join(registrationScratch, 'full-positive.json'), JSON.stringify({
    scope: 'Coherent actual source registration only; not callback/native/qualification proof',
    source_sha256: baselineRegistration.source_sha256, case_count: actual.case_count,
    group_count: actual.group_count, hook_count: actual.hook_count,
    contract_sha256: baselineRegistration.contract_sha256,
    callback_ref_domain: 'within this VM declaration instance only; no cross-instance equality claim',
    stdout_path: join(registrationScratch, 'full-mode.stdout.json'),
  }, null, 2) + '\n');
});

test('adversarial: shard selection refuses incomplete or ambiguous assignments before work', { timeout: 180_000 }, async (t) => {
  assert.ok(baselineRegistration && registrationScratch, 'setup: coherent actual full-mode positive must have succeeded first');
  const runtime = join(root, 'test/gate-selftest.mjs');
  const before = hash(runtime);
  const fixtures: Array<{ id: string; selection: Record<string, string> }> = [
    { id: 'input-only', selection: { CAOS_GATE_INPUT_FILE: foreignInput } },
    { id: 'shard-only', selection: { CAOS_GATE_SHARD_INDEX: '0' } },
    { id: 'empty-input', selection: { CAOS_GATE_INPUT_FILE: '', CAOS_GATE_SHARD_INDEX: '0' } },
    { id: 'empty-shard', selection: { CAOS_GATE_INPUT_FILE: foreignInput, CAOS_GATE_SHARD_INDEX: '' } },
    { id: 'noncanonical-shard', selection: { CAOS_GATE_INPUT_FILE: foreignInput, CAOS_GATE_SHARD_INDEX: '00' } },
    { id: 'negative-shard', selection: { CAOS_GATE_INPUT_FILE: foreignInput, CAOS_GATE_SHARD_INDEX: '-1' } },
    { id: 'foreign-input-schema', selection: { CAOS_GATE_INPUT_FILE: foreignInput, CAOS_GATE_SHARD_INDEX: '0' } },
    { id: 'relative-input', selection: { CAOS_GATE_INPUT_FILE: 'run-input.json', CAOS_GATE_SHARD_INDEX: '0' } },
  ];
  try {
    for (const fixture of fixtures) await t.test(fixture.id, () => {
      const captured = captureRegistration(fixture.id, fixture.selection);
      writeFileSync(join(registrationScratch, fixture.id + '.predicate.json'), JSON.stringify({
        scope: 'Actual old-module behavior predicate, not synthetic receipt/qualification',
        expected: 'ERR_GATE_SELECTION before any case/group/hook registration',
        actual_evaluation_error: captured.evaluation_error,
        actual_cases: captured.registration.case_count, actual_groups: captured.registration.group_count,
        actual_hooks: captured.registration.hook_count,
        identical_full_registration_contract: captured.contract_sha256 === baselineRegistration.contract_sha256,
        source_sha256: captured.source_sha256, denied_calls: captured.denied_calls,
      }, null, 2) + '\n');
      assert.equal(captured.registration.case_count, 0,
        'selection must refuse before registration; actual module registered ' + captured.registration.case_count + ' cases for ' + fixture.id);
      assert.equal(captured.registration.group_count, 0, 'invalid selection must not register a group');
      assert.equal(captured.registration.hook_count, 0, 'invalid selection must not attach a hook');
      assert.equal(captured.evaluation_error?.code, 'ERR_GATE_SELECTION', 'a typed selection refusal, not a setup/reference error, is required');
    });
  } finally {
    assert.equal(hash(runtime), before, 'test-only TDD must preserve actual runtime bytes');
  }
});

// Exercise the real pure factory in a fresh ordinary Node child. This keeps
// callback source bytes independent of the parent's tsx transform/cache.
const factoryPreservationSource = String.raw`
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const request = JSON.parse(process.argv[1]);
const baseline = JSON.parse(readFileSync(request.baseline, 'utf8')).registration;
const sourcePath = join(request.root, 'test/gate-selftest-cases.mjs');
const before = readFileSync(sourcePath);
const source = before.toString('utf8');
const digest = raw => createHash('sha256').update(raw).digest('hex');
const { createGateSelftestDeclarations } = await import(pathToFileURL(sourcePath).href);
let actuatorCalls = 0;
const ports = Object.fromEntries(['spawnSync', 'createServer', 'existsSync', 'readdirSync', 'readFileSync', 'statSync', 'writeFileSync', 'build', 'buildFixture', 'makePlant', 'runGate'].map(name => [name, () => { actuatorCalls++; throw Error('DENIED FACTORY ACTUATOR: ' + name); }]));
const make = cap => createGateSelftestDeclarations({ root: '@owned-source-role', work: '@owned-external-work-role', cap, ports });
const groupPath = group => { const path = []; for (let value = group; value; value = value.parent) path.unshift(value.name); return path; };
function observe(instance, selected) {
  const observed = { cases: [], groups: [], hooks: [], events: [] }, stack = [];
  const node = {
    test(name, options, callback) {
      const argc = arguments.length;
      if (typeof options === 'function') { callback = options; options = {}; }
      const row = instance.cases.find(candidate => candidate.name === name);
      assert.ok(row && selected.includes(row));
      assert.equal(callback, row.callback, 'Node receives the retained actual case function');
      assert.equal(argc, row.optionsPresent ? 3 : 2);
      if (row.optionsPresent) assert.equal(options, row.options, 'Node receives the original options object');
      else assert.deepEqual(options, row.options);
      assert.deepEqual(stack, groupPath(row.group));
      observed.cases.push(name); observed.events.push('case:' + name);
    },
    describe(name, options, callback) {
      const argc = arguments.length;
      if (typeof options === 'function') { callback = options; options = {}; }
      const group = instance.groups.find(candidate => candidate.name === name);
      assert.ok(group); assert.equal(argc, group.optionsPresent ? 3 : 2);
      if (group.optionsPresent) assert.equal(options, group.options); else assert.deepEqual(options, group.options);
      assert.notEqual(callback, group.callback, 'registration wrapper is distinct from original declaration provenance');
      assert.ok(source.includes(Function.prototype.toString.call(group.callback)));
      observed.groups.push(name); observed.events.push('group:' + name); stack.push(name);
      try { callback(); } finally { stack.pop(); }
    },
    before(callback) { hook('before', callback); },
    after(callback) { hook('after', callback); },
  };
  function hook(kind, callback) {
    const row = instance.hooks.find(candidate => candidate.kind === kind && candidate.callback === callback);
    assert.ok(row, 'Node receives an actual hook from this declaration instance');
    assert.deepEqual(stack, groupPath(row.group));
    observed.hooks.push(kind); observed.events.push(kind + ':' + stack.join('/'));
    // No hook function is invoked.
  }
  instance.register(node, selected);
  assert.deepEqual(observed.cases, instance.cases.filter(row => selected.includes(row)).map(row => row.name));
  return observed;
}
const full = make(1);
assert.equal(full.cases.length, baseline.cases.length);
assert.equal(full.groups.length, baseline.groups.length);
assert.equal(full.hooks.length, baseline.hooks.length);
for (const [index, row] of full.cases.entries()) {
  const original = baseline.cases[index];
  assert.equal(row.name, original.name); assert.deepEqual(groupPath(row.group), original.group);
  assert.equal(row.optionsPresent, original.options_present); assert.deepEqual(row.options, original.options);
  assert.equal(Function.prototype.toString.call(row.callback), original.callback.source);
  assert.equal(digest(Function.prototype.toString.call(row.callback)), original.callback.source_sha256);
}
for (const [index, row] of full.hooks.entries()) {
  const original = baseline.hooks[index];
  assert.equal(row.kind, original.kind); assert.deepEqual(groupPath(row.group), original.group);
  assert.equal(Function.prototype.toString.call(row.callback), original.callback.source);
}
for (const [index, group] of full.groups.entries()) {
  assert.equal(group.name, baseline.groups[index].name);
  assert.equal(group.optionsPresent, baseline.groups[index].options_present);
  assert.deepEqual(group.options, baseline.groups[index].options);
  // Original declaration code and Node replay wrapper have separate identities.
  assert.ok(source.includes(Function.prototype.toString.call(group.callback)));
}
assert.equal(Object.isFrozen(full.cases), true); assert.equal(Object.isFrozen(full.rootEvents), true);
assert.equal(Object.isFrozen(full.bindings.PLANTS), false, 'do not deep-freeze original captured execution data');
for (const [index, value] of full.bindings.PLANTS.entries()) assert.equal(value, full.capturedDescriptors.plants[index]);
for (const [index, value] of full.bindings.LEGIT.entries()) assert.equal(value, full.capturedDescriptors.legitimate[index]);
const results = [];
const all = observe(full, full.cases);
assert.equal(all.groups.length, baseline.groups.length); assert.equal(all.hooks.length, baseline.hooks.length);
results.push({ id: 'full', cases: all.cases.length, groups: all.groups.length, hooks: all.hooks.length });
for (const kind of ['standalone', 'document', 'plant', 'legitimate']) {
  const instance = make(1);
  const groupIndex = { document: 0, plant: 1, legitimate: 2 }[kind];
  const row = kind === 'standalone' ? instance.cases.find(candidate => candidate.group === null)
    : instance.cases.find(candidate => candidate.group === instance.groups[groupIndex]);
  assert.ok(row);
  const observed = observe(instance, [row]);
  assert.equal(observed.cases.length, 1);
  assert.equal(observed.groups.length, kind === 'standalone' ? 0 : 1);
  assert.deepEqual(observed.hooks, kind === 'document' ? ['before', 'before'] : kind === 'plant' ? ['before', 'after'] : ['before']);
  results.push({ id: kind, cases: observed.cases.length, groups: observed.groups.length, hooks: observed.hooks.length });
}
let mutationPortCalls = 0;
const mutationPorts = { test() { mutationPortCalls++; }, describe() { mutationPortCalls++; }, before() { mutationPortCalls++; }, after() { mutationPortCalls++; } };
const owned = make(1), foreign = make(1);
assert.notEqual(owned.cases[0].callback, foreign.cases[0].callback);
assert.throws(() => owned.register(mutationPorts, [foreign.cases[0]]));
assert.equal(mutationPortCalls, 0, 'same-text foreign case refuses before Node attachment');
assert.throws(() => owned.rootEvents.push(foreign.hooks[0]));
assert.equal(mutationPortCalls, 0, 'foreign hook cannot mutate the registry event shell');
assert.throws(() => owned.register(mutationPorts, []));
assert.throws(() => owned.register(mutationPorts, [owned.cases[0], owned.cases[0]]));
assert.equal(mutationPortCalls, 0);
const changed = make(1), selected = [changed.cases.find(row => row.group === null)];
Object.defineProperty(selected[0].options, 'skip', { value: true, enumerable: false });
assert.throws(() => changed.register(mutationPorts, selected));
assert.equal(mutationPortCalls, 0, 'hidden skip cannot attach a hook/test');
const getter = make(1); let getterCalls = 0;
Object.defineProperty(getter.cases[0].options, 'timeout', { get() { getterCalls++; return 1; } });
assert.throws(() => getter.register(mutationPorts, [getter.cases[0]]));
assert.equal(getterCalls, 0); assert.equal(mutationPortCalls, 0);
const reordered = make(1); reordered.bindings.PLANTS.reverse();
assert.throws(() => reordered.register(mutationPorts, [reordered.cases[0]]));
assert.equal(mutationPortCalls, 0, 'changed actual iteration references refuse before Node attachment');
for (const cap of [undefined, 1, 2, 3, 4]) {
  const instance = make(cap);
  assert.equal(instance.groups[1].options.concurrency, Math.min(cap ?? 4, 4));
  assert.equal(instance.groups[2].options.concurrency, Math.min(cap ?? 4, 3));
}
assert.equal(actuatorCalls, 0);
assert.equal(digest(readFileSync(sourcePath)), digest(before), 'source controls cannot edit the actual factory');
process.stdout.write(JSON.stringify({ scope: 'Actual factory/source/registration controls only, no callback/hook/native execution or qualification',
  factory_sha256: digest(before), original_callbacks_matched: full.cases.length,
  original_hook_sources_matched: full.hooks.length, original_group_provenance_in_source: full.groups.length,
  results, invalid_mutation_port_calls: mutationPortCalls, getter_calls: getterCalls, actuator_calls: actuatorCalls,
  actual_cap_profiles_checked: 5, function_identity_domain: 'same declaration instance only; group replay wrapper explicitly distinct',
}));
`;

test('adversarial: registration preserves callbacks options hooks and the complete clean matrix', { timeout: 30_000 }, () => {
  assert.ok(baselineRegistration && registrationScratch, 'setup: coherent actual original source census must succeed first');
  const before = hash(join(root, 'test/gate-selftest-cases.mjs'));
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', factoryPreservationSource,
    JSON.stringify({ root, baseline: join(registrationScratch, 'full-mode.stdout.json') })], {
    cwd: root, encoding: 'utf8', timeout: 20_000, maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, TEMP: registrationScratch, TMP: registrationScratch, CAOS_TEMP_ROOT: registrationScratch,
      NODE_OPTIONS: '', NODE_PATH: '' },
  });
  writeFileSync(join(registrationScratch, 'factory.stdout.json'), child.stdout ?? '');
  writeFileSync(join(registrationScratch, 'factory.stderr.log'), child.stderr ?? '');
  writeFileSync(join(registrationScratch, 'factory.child.json'), JSON.stringify({
    scope: 'Exact owned pure factory control child, synchronously waited; no native actuator',
    pid: child.pid, status: child.status, signal: child.signal, error: child.error?.message ?? null, source_sha256: before,
  }, null, 2) + '\n');
  assert.equal(child.error, undefined, 'setup: pure factory control must launch and settle');
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0);
  assert.equal(child.signal, null); assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const actual = JSON.parse(child.stdout);
  assert.equal(actual.original_callbacks_matched, baselineRegistration.registration.case_count);
  assert.equal(actual.original_hook_sources_matched, baselineRegistration.registration.hook_count);
  assert.equal(actual.actuator_calls, 0); assert.equal(actual.invalid_mutation_port_calls, 0);
  assert.equal(hash(join(root, 'test/gate-selftest-cases.mjs')), before);
});

// The instance brand is independent of row/callback provenance. These controls
// use the actual module; none invokes a leaf, hook or execution port.
const factoryInstanceBrandSource = String.raw`
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const request = JSON.parse(process.argv[1]);
const sourcePath = join(request.root, 'test/gate-selftest-cases.mjs');
const sourceURL = pathToFileURL(sourcePath).href;
const before = readFileSync(sourcePath);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const { createGateSelftestDeclarations, inspectGateSelftestDeclarations } = await import(sourceURL);
let actuatorCalls = 0;
const ports = Object.fromEntries(['spawnSync', 'createServer', 'existsSync', 'readdirSync', 'readFileSync', 'statSync', 'writeFileSync', 'build', 'buildFixture', 'makePlant', 'runGate'].map(name => [name, () => { actuatorCalls++; throw Error('DENIED FACTORY ACTUATOR: ' + name); }]));
const context = { root: '@actual-source-role', work: '@actual-external-work-role', cap: 1, ports };
const actual = createGateSelftestDeclarations(context);
const original = inspectGateSelftestDeclarations(actual);
assert.equal(original, inspectGateSelftestDeclarations(actual), 'same exact instance yields its original immutable record');
assert.equal(Object.isFrozen(original), true); assert.equal(Object.isFrozen(original.context), true);
assert.equal(Object.isFrozen(original.bindings), true);
assert.equal(original.instance, actual); assert.equal(original.sourceURL, sourceURL);
assert.deepEqual(original.context, { root: context.root, work: context.work, cap: context.cap });
for (const key of ['cases', 'groups', 'hooks', 'rootEvents', 'register', 'capturedDescriptors', 'assertDescriptorRefs', 'bindings', 'owns']) assert.equal(original[key], actual[key], 'inspector retains original ' + key);
assert.equal(original.owns(original.cases[0]), true);
assert.equal(Object.isFrozen(original.bindings.PLANTS), false);
assert.equal(Object.isFrozen(original.bindings.PLANTS[0]), false);
assert.equal(Object.isFrozen(original.bindings.PLANTS[0].re), false);
assert.throws(() => { original.bindings.QUICK = {}; });
original.assertDescriptorRefs();
let callerReads = 0;
const getter = {};
for (const key of ['cases', 'register', 'owns', 'bindings']) Object.defineProperty(getter, key, { get() { callerReads++; throw Error('caller getter must not execute'); } });
const proxy = new Proxy(actual, { get() { callerReads++; throw Error('caller Proxy get must not execute'); }, ownKeys() { callerReads++; throw Error('caller Proxy ownKeys must not execute'); }, getPrototypeOf() { callerReads++; throw Error('caller Proxy prototype must not execute'); } });
const { createGateSelftestDeclarations: createForeign, inspectGateSelftestDeclarations: inspectForeign } = await import(sourceURL + '?foreign-instance-brand-control');
const foreign = createForeign(context);
assert.equal(inspectForeign(foreign).instance, foreign, 'the separate real module owns its own instance');
const counterfeit = { ...actual, register() { throw Error('counterfeit registration must not execute'); } };
const refusals = [];
for (const [name, value] of [['undefined', undefined], ['null', null], ['primitive', 'instance'], ['empty', {}], ['clone', { ...actual }], ['counterfeit-register', counterfeit], ['inherited', Object.create(actual)], ['getter', getter], ['Proxy', proxy], ['foreign-module-instance', foreign]]) {
  assert.throws(() => inspectGateSelftestDeclarations(value), error => error.code === 'ERR_GATE_CATALOG' && error.reason === 'FOREIGN_INSTANCE', name);
  refusals.push(name);
}
assert.throws(() => inspectForeign(actual), error => error.code === 'ERR_GATE_CATALOG' && error.reason === 'FOREIGN_INSTANCE');
assert.equal(callerReads, 0, 'brand lookup precedes every caller property read');
assert.equal(actuatorCalls, 0);
assert.equal(digest(readFileSync(sourcePath)), digest(before));
process.stdout.write(JSON.stringify({ scope: 'Actual exact-instance source control only; no callback/hook/native/qualification', factory_sha256: digest(before), actual_cases: actual.cases.length, refusals, reverse_foreign_refused: true, caller_property_reads: callerReads, actuator_calls: actuatorCalls, original_reference_record_frozen: true, original_captures_deep_frozen: false }));
`;

test('adversarial: factory exact-instance brand refuses copied and foreign registration', { timeout: 30_000 }, () => {
  assert.ok(baselineRegistration && registrationScratch, 'setup: coherent full registration must succeed first');
  const before = hash(join(root, 'test/gate-selftest-cases.mjs'));
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', factoryInstanceBrandSource,
    JSON.stringify({ root })], {
    cwd: root, encoding: 'utf8', timeout: 20_000, maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, TEMP: registrationScratch, TMP: registrationScratch, CAOS_TEMP_ROOT: registrationScratch,
      NODE_OPTIONS: '', NODE_PATH: '' },
  });
  writeFileSync(join(registrationScratch, 'factory-instance-brand.stdout.json'), child.stdout ?? '');
  writeFileSync(join(registrationScratch, 'factory-instance-brand.stderr.log'), child.stderr ?? '');
  writeFileSync(join(registrationScratch, 'factory-instance-brand.child.json'), JSON.stringify({
    scope: 'Exact owned pure instance-brand child; synchronously waited; no native actuator',
    pid: child.pid, status: child.status, signal: child.signal, error: child.error?.message ?? null, source_sha256: before,
  }, null, 2) + '\n');
  assert.equal(child.error, undefined, 'setup: actual instance-brand child must launch and settle');
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0);
  assert.equal(child.signal, null); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout);
  assert.equal(result.actual_cases, baselineRegistration.registration.case_count);
  assert.equal(result.refusals.length, 10); assert.equal(result.reverse_foreign_refused, true);
  assert.equal(result.caller_property_reads, 0); assert.equal(result.actuator_calls, 0);
  assert.equal(result.original_reference_record_frozen, true); assert.equal(result.original_captures_deep_frozen, false);
  assert.equal(hash(join(root, 'test/gate-selftest-cases.mjs')), before);
});

// Exact real public adapter primitives under authored call ports only.
const deferredPortsSource = "import assert from 'node:assert/strict';\nimport { join } from 'node:path';\nimport { pathToFileURL } from 'node:url';\nconst request=JSON.parse(process.argv.at(-1));\nconst { createGateExecutionPorts, GATE_EXECUTION_PORT_NAMES }=await import(pathToFileURL(join(request.root,'test/release-qualification.mjs')).href);\nlet calls=0,getterCalls=0,proxyCalls=0;const checks=[];\nconst make=()=>Object.fromEntries(GATE_EXECUTION_PORT_NAMES.map(name=>[name,function(...args){assert.equal(this,undefined);calls++;return args[0]}]));\nconst binding=createGateExecutionPorts();assert.equal(Object.isFrozen(binding.ports),true);const map=make();binding.bind(map);binding.assertBound();\nfor(const name of GATE_EXECUTION_PORT_NAMES){const arg={name};assert.equal(binding.ports[name](arg),arg);checks.push('same-'+name)}\nassert.equal(calls,11);\nconst promise=Promise.resolve('same-promise');const p=createGateExecutionPorts(),pm=make();pm.runGate=function(){assert.equal(this,undefined);return promise};p.bind(pm);assert.equal(p.ports.runGate(),promise);checks.push('same-promise');\nconst sentinel=new Error('same-error');const e=createGateExecutionPorts(),em=make();em.buildFixture=function(){assert.equal(this,undefined);throw sentinel};e.bind(em);assert.throws(()=>e.ports.buildFixture(),error=>error===sentinel);checks.push('same-error');\nconst premature=createGateExecutionPorts();assert.throws(()=>premature.ports.runGate(),error=>error.code==='ERR_GATE_EXECUTION_PORT');assert.throws(()=>premature.bind(make()),error=>error.code==='ERR_GATE_EXECUTION_PORT');checks.push('premature-failed-latch');\nfor(const [name,makeInvalid] of [\n ['null',()=>null],['array',()=>[]],['empty',()=>({})],['missing',()=>{const m=make();delete m.runGate;return m}],['extra',()=>({...make(),extra(){}})],\n ['getter',()=>{const m=make();Object.defineProperty(m,'runGate',{get(){getterCalls++;throw Error('getter')}});return m}],\n ['map-Proxy',()=>new Proxy(make(),{get(){proxyCalls++;throw Error('proxy')},ownKeys(){proxyCalls++;throw Error('proxy')},getPrototypeOf(){proxyCalls++;throw Error('proxy')}})],\n ['function-Proxy',()=>{const m=make();m.runGate=new Proxy(function(){},{apply(){proxyCalls++;throw Error('proxy')}});return m}],\n ['JSON-function',()=>({...make(),runGate:'function(){}'})],['class',()=>({...make(),runGate:class IncorrectPort{}})]\n ]){const b=createGateExecutionPorts(),before=calls;assert.throws(()=>b.bind(makeInvalid()),name);assert.equal(calls,before);for(const key of GATE_EXECUTION_PORT_NAMES)assert.throws(()=>b.ports[key](),error=>error.code==='ERR_GATE_EXECUTION_PORT');assert.throws(()=>b.bind(make()),error=>error.code==='ERR_GATE_EXECUTION_PORT');checks.push(name)}\nconst rebound=createGateExecutionPorts();rebound.bind(make());assert.throws(()=>rebound.bind(make()),error=>error.code==='ERR_GATE_EXECUTION_PORT');assert.throws(()=>rebound.ports.runGate(),error=>error.code==='ERR_GATE_EXECUTION_PORT');checks.push('second-bind-latches');\nassert.equal(getterCalls,0);assert.equal(proxyCalls,0);\nconsole.log(JSON.stringify({scope:'Actual public transactional gateway source with authored functions only; no real execution ports',checks,checksPassed:checks.length,actualAuthoredCalls:calls,getterCalls,proxyCalls}));\n";
const originalNodeReceiverSource = "import assert from 'node:assert/strict';\nimport { join } from 'node:path';\nimport { pathToFileURL } from 'node:url';\nconst request=JSON.parse(process.argv.at(-1));\nconst { createGateSelftestDeclarations }=await import(pathToFileURL(join(request.root,'test/gate-selftest-cases.mjs')).href);\nlet calls=0;const ports=Object.fromEntries(['spawnSync','createServer','existsSync','readdirSync','readFileSync','statSync','writeFileSync','build','buildFixture','makePlant','runGate'].map(name=>[name,()=>{throw Error('ACTUATOR:'+name)}]));\nconst d=createGateSelftestDeclarations({root:'@owned-source',work:'@owned-work',cap:1,ports});\nconst actual={test(...args){assert.equal(this,undefined,'original node:test named import receiver must be undefined');calls++;},describe(...args){assert.equal(this,undefined);calls++;args.at(-1)();},before(...args){assert.equal(this,undefined,'original before named import receiver must be undefined');calls++;},after(...args){assert.equal(this,undefined);calls++;}};\nd.register(actual,d.cases);assert.ok(calls>d.cases.length);console.log(JSON.stringify({scope:'actual original factory source only',cases:d.cases.length,nodeCalls:calls}));\n";

function runPureAdapterProbe(id: string, source: string) {
  assert.ok(registrationScratch, 'setup: complete coherent source registration precedes adapter controls');
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', source, JSON.stringify({ root })], {
    cwd: root, encoding: 'utf8', timeout: 20_000, maxBuffer: 1024 * 1024,
    env: { ...process.env, TEMP: registrationScratch, TMP: registrationScratch, CAOS_TEMP_ROOT: registrationScratch, NODE_OPTIONS: '', NODE_PATH: '' },
  });
  writeFileSync(join(registrationScratch, id + '.stdout.json'), child.stdout ?? '');
  writeFileSync(join(registrationScratch, id + '.stderr.log'), child.stderr ?? '');
  writeFileSync(join(registrationScratch, id + '.child.json'), JSON.stringify({ scope: 'Actual public source with authored call ports only', pid: child.pid, status: child.status, signal: child.signal, error: child.error?.message ?? null }, null, 2) + '\n');
  assert.equal(child.error, undefined); assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0);
  assert.equal(child.signal, null); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, '');
  return JSON.parse(child.stdout);
}

test('adversarial: deferred execution ports bind atomically and retain original call semantics', { timeout: 30_000 }, () => {
  const actual = runPureAdapterProbe('deferred-ports', deferredPortsSource);
  assert.equal(actual.checksPassed, 25);
  assert.equal(actual.actualAuthoredCalls, 11);
  assert.equal(actual.getterCalls, 0); assert.equal(actual.proxyCalls, 0);
});

test('adversarial: Node registration preserves the original named-import receiver', { timeout: 30_000 }, () => {
  const actual = runPureAdapterProbe('node-receiver', originalNodeReceiverSource);
  assert.equal(actual.cases, baselineRegistration.registration.case_count);
  assert.ok(actual.nodeCalls > actual.cases);
});

// Closed reference wire controls retain explicit synthetic/provider boundaries.
const gateReferenceWireSource = "import assert from 'node:assert/strict';\nimport { readFileSync } from 'node:fs';\nimport { join } from 'node:path';\nimport { pathToFileURL } from 'node:url';\nconst req=JSON.parse(process.argv.at(-1));\nconst {canonicalJSON,sha256,validateGateReferenceEnvelope}=await import(pathToFileURL(join(req.root,'test/release-qualification.mjs')).href);\n// These profile/cost values are AUTHORed shape fixtures, never measured reference data.\nconst example={\"catalog\":{\"case_count\":283,\"order_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"},\"costs_ms\":[1000,1001,1002,1003,1004,1005,1006,1007,1008,1009,1010,1011,1012,1013,1014,1015,1016,1017,1018,1019,1020,1021,1022,1023,1024,1025,1026,1027,1028,1029,1030,1031,1032,1033,1034,1035,1036,1037,1038,1039,1040,1041,1042,1043,1044,1045,1046,1047,1048,1049,1050,1051,1052,1053,1054,1055,1056,1057,1058,1059,1060,1061,1062,1063,1064,1065,1066,1067,1068,1069,1070,1071,1072,1073,1074,1075,1076,1077,1078,1079,1080,1081,1082,1083,1084,1085,1086,1087,1088,1089,1090,1091,1092,1093,1094,1095,1096,1097,1098,1099,1100,1101,1102,1103,1104,1105,1106,1107,1108,1109,1110,1111,1112,1113,1114,1115,1116,1117,1118,1119,1120,1121,1122,1123,1124,1125,1126,1127,1128,1129,1130,1131,1132,1133,1134,1135,1136,1137,1138,1139,1140,1141,1142,1143,1144,1145,1146,1147,1148,1149,1150,1151,1152,1153,1154,1155,1156,1157,1158,1159,1160,1161,1162,1163,1164,1165,1166,1167,1168,1169,1170,1171,1172,1173,1174,1175,1176,1177,1178,1179,1180,1181,1182,1183,1184,1185,1186,1187,1188,1189,1190,1191,1192,1193,1194,1195,1196,1197,1198,1199,1200,1201,1202,1203,1204,1205,1206,1207,1208,1209,1210,1211,1212,1213,1214,1215,1216,1217,1218,1219,1220,1221,1222,1223,1224,1225,1226,1227,1228,1229,1230,1231,1232,1233,1234,1235,1236,1237,1238,1239,1240,1241,1242,1243,1244,1245,1246,1247,1248,1249,1250,1251,1252,1253,1254,1255,1256,1257,1258,1259,1260,1261,1262,1263,1264,1265,1266,1267,1268,1269,1270,1271,1272,1273,1274,1275,1276,1277,1278,1279,1280,1281,1282],\"costs_sha256\":\"4af68c7f7f292f5868cda529327aa2b210b2f9b29dd19e2c45e2356574a70eec\",\"intent\":{\"browser_constraints\":{\"engine\":\"chromium\",\"playwright\":\"1.66.0\",\"revision\":\"1234\",\"source_pin_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"},\"cap\":1,\"catalog_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"costs_sha256\":\"4af68c7f7f292f5868cda529327aa2b210b2f9b29dd19e2c45e2356574a70eec\",\"execution_budget_ms\":1500000,\"overhead_budget_ms\":300000,\"schema\":\"caos-g15-target-intent/v1\",\"source_content_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"target\":{\"arch\":\"x64\",\"node_major\":22,\"platform\":\"linux\",\"runner_label\":\"ubuntu-24.04\"},\"target_ref\":\"refs/heads/main\",\"whole_job_budget_ms\":1800000},\"intent_sha256\":\"56abaa806489e2c1039a0b64820cf44910f71d71fbadb98d07e47c68d18feddd\",\"profile\":{\"case_count\":283,\"execution_profile\":{\"browser\":{\"engine\":\"chromium\",\"executable_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"playwright\":\"1.66.0\",\"revision\":\"1234\",\"version\":\"160.0.8321.0\"},\"build_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"catalog_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"dependencies_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"lock_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"producer\":{\"session_uuid\":\"12345678-1234-4234-8234-123456789abc\",\"source_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"},\"reader\":{\"module_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"package\":\"typescript\",\"version\":\"5.9.3\"},\"runtime\":{\"arch\":\"x64\",\"hardware_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"node\":\"24.14.1\",\"platform\":\"win32\",\"release\":\"10.0.26200\"},\"scheduler\":{\"cap\":1,\"environment_key\":\"CAOS_GATE_TEST_CONCURRENCY\",\"group_defaults\":[4,3],\"owner_contract_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"serialization\":\"parent-before-cases\",\"work_root_role\":\"external-owned-scratch\"},\"schema\":\"caos-g15-execution-profile/v1\",\"source_commit_sha1\":\"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\",\"source_content_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"source_tree_sha1\":\"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\"},\"execution_profile_sha256\":\"96d156601a037bd876518348ed2f010ae19d3d6a64d58861bcf6853b74d3af47\",\"parent_stream_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"receipt_set_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"schema\":\"caos-g15-reference-profile/v1\"},\"profile_sha256\":\"8f5ee6ac0fa3d553e8b81db4e7fdbdf38c751dcff6e74936742a45958dc64edf\",\"schema\":\"caos-g15-reference-envelope/v1\",\"source\":{\"content_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"lock_sha256\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"repository\":\"fsantibanezleal/CAOS_APP_SHELL\",\"tree_sha1\":\"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\"}};\nfunction rehash(v){const p=v.profile,e=p.execution_profile;p.execution_profile_sha256=sha256(canonicalJSON(e));v.profile_sha256=sha256(canonicalJSON(p));v.costs_sha256=sha256(canonicalJSON({schema:'caos-g15-reference-costs/v1',source_content_sha256:v.source.content_sha256,catalog_sha256:v.catalog.sha256,order_sha256:v.catalog.order_sha256,profile_sha256:v.profile_sha256,session_uuid:e.producer.session_uuid,costs_ms:v.costs_ms}));v.intent.costs_sha256=v.costs_sha256;v.intent_sha256=sha256(canonicalJSON(v.intent));return v}\nconst expected=v=>({repository:v.source.repository,tree_sha1:v.source.tree_sha1,content_sha256:v.source.content_sha256,lock_sha256:v.source.lock_sha256,catalog_sha256:v.catalog.sha256,order_sha256:v.catalog.order_sha256,case_count:v.catalog.case_count});\nconst raw=v=>Buffer.from(canonicalJSON(v));const checks=[];\nfunction positive(name,v){const result=validateGateReferenceEnvelope(raw(v),expected(v));assert.equal(result.qualification,false);assert.equal(result.sha256,sha256(raw(v)));checks.push(name)}\npositive('authored-complete-283',example);const maximum=structuredClone(example);maximum.catalog.case_count=maximum.profile.case_count=512;maximum.costs_ms=Array(512).fill(Number.MAX_SAFE_INTEGER);positive('authored-512-max-safe-costs-transport-only',rehash(maximum));\nfunction mutate(name,change,reason,rehashFirst=true){const v=structuredClone(example);assert.equal(validateGateReferenceEnvelope(raw(v),expected(v)).qualification,false);change(v);if(rehashFirst)rehash(v);assert.throws(()=>validateGateReferenceEnvelope(raw(v),expected(example)),error=>error.code==='ERR_GATE_SELECTION'&&error.reason===reason,name);checks.push(name)}\nconst records=[['envelope',v=>v],['source',v=>v.source],['catalog',v=>v.catalog],['profile',v=>v.profile],['execution',v=>v.profile.execution_profile],['reader',v=>v.profile.execution_profile.reader],['runtime',v=>v.profile.execution_profile.runtime],['browser',v=>v.profile.execution_profile.browser],['scheduler',v=>v.profile.execution_profile.scheduler],['producer',v=>v.profile.execution_profile.producer],['intent',v=>v.intent],['target',v=>v.intent.target],['browser-constraints',v=>v.intent.browser_constraints]];\nfor(const [name,get] of records){mutate(name+'-unknown',v=>get(v).extra=true,'FIELDS');mutate(name+'-missing',v=>{const o=get(v);delete o[Object.keys(o)[0]]},'FIELDS',false)}\nfor(const [name,change,reason] of [\n ['source-wrong-tree',v=>v.source.tree_sha1='c'.repeat(40),'IDENTITY'],['source-upper-hash',v=>v.source.content_sha256='A'.repeat(64),'DIGEST'],['catalog-order-drift',v=>v.catalog.order_sha256='b'.repeat(64),'IDENTITY'],['catalog-count-drift',v=>v.catalog.case_count=282,'IDENTITY'],\n ['profile-count-drift',v=>v.profile.case_count=282,'IDENTITY'],['reference-repository',v=>v.source.repository='someone/else','IDENTITY'],['reference-node-platform',v=>v.profile.execution_profile.runtime.platform='darwin','PLATFORM'],['reference-arch',v=>v.profile.execution_profile.runtime.arch='arm64','IDENTITY'],\n ['reader-package',v=>v.profile.execution_profile.reader.package='other','IDENTITY'],['version-overflow',v=>v.profile.execution_profile.reader.version='a'.repeat(33),'STRING'],['session-not-v4',v=>v.profile.execution_profile.producer.session_uuid='12345678-1234-1234-8234-123456789abc','SESSION'],\n ['scheduler-cap-zero',v=>v.profile.execution_profile.scheduler.cap=0,'INTEGER'],['scheduler-aliased-key',v=>v.profile.execution_profile.scheduler.environment_key='CAOS_GATE_SELFTEST_CONCURRENCY','IDENTITY'],['scheduler-defaults-changed',v=>v.profile.execution_profile.scheduler.group_defaults=[4,4],'SCHEDULER'],\n ['cost-incomplete',v=>v.costs_ms.pop(),'COSTS'],['cost-zero',v=>v.costs_ms[0]=0,'INTEGER'],['target-not-main',v=>v.intent.target_ref='refs/heads/develop','IDENTITY'],['target-node24',v=>v.intent.target.node_major=24,'IDENTITY'],['target-runner',v=>v.intent.target.runner_label='ubuntu-latest','IDENTITY'],\n ['target-browser-engine',v=>v.intent.browser_constraints.engine='firefox','IDENTITY'],['target-cap-five',v=>v.intent.cap=5,'INTEGER'],['execution-budget-increase',v=>v.intent.execution_budget_ms=1500001,'IDENTITY'],['overhead-budget-increase',v=>v.intent.overhead_budget_ms=300001,'IDENTITY'],['whole-budget-increase',v=>v.intent.whole_job_budget_ms=1800001,'IDENTITY'],\n ['reverse-future-receipt-edge',v=>v.profile.execution_profile.receipt_set_sha256='a'.repeat(64),'FIELDS']\n ])mutate(name,change,reason);\nfor(const key of ['profile_sha256','costs_sha256','intent_sha256'])mutate('raw-child-hash-'+key,v=>v[key]='b'.repeat(64),'IDENTITY',false);\nconst original=raw(example);for(const [name,buffer,reason] of [['trailing-newline',Buffer.concat([original,Buffer.from('\\n')]),'JSON_LEXICAL'],['duplicate-key',Buffer.from(original.toString().replace('{','{\"schema\":\"duplicate\",')),'JSON_CANONICAL'],['oversize',Buffer.alloc(32769,32),'BOUND'],['non-ASCII',Buffer.from([255]),'ENCODING']]){assert.throws(()=>validateGateReferenceEnvelope(buffer,expected(example)),e=>e.code==='ERR_GATE_SELECTION'&&e.reason===reason,name);checks.push(name)}\nconsole.log(JSON.stringify({scope:'Actual closed reference-wire SOURCE controls on AUTHORed cost/profile fixtures only; no real source/provider/reference/target or measured-layout authority',checksPassed:checks.length,checks,qualification:false}));\n";
test('adversarial: reference envelope requires complete closed source profile cost and target joins', { timeout: 30_000 }, () => {
  const actual = runPureAdapterProbe('reference-wire', gateReferenceWireSource);
  assert.equal(actual.checksPassed, 60);
  assert.equal(actual.qualification, false, 'authored reference metadata never attests execution');
});

// Real source-owned catalogs and whole-assignment selection; authored joins are not execution authority.
const wholeMapSelectionSource = "import assert from 'node:assert/strict';\nimport { readFileSync } from 'node:fs';\nimport { join } from 'node:path';\nimport { pathToFileURL } from 'node:url';\nconst req=JSON.parse(process.argv.at(-1));\nconst {loadVerifiedReader,deriveGateSelftestCatalog,selectGateSelftestCases}=await import(pathToFileURL(join(req.root,'test/gate-selftest-catalog.mjs')).href);\nconst {canonicalJSON,sha256}=await import(pathToFileURL(join(req.root,'test/release-qualification.mjs')).href);\nconst {createGateSelftestDeclarations}=await import(pathToFileURL(join(req.root,'test/gate-selftest-cases.mjs')).href);\nconst {parseGateCliOptions}=await import(pathToFileURL(join(req.root,'gate/cli-options.mjs')).href);\nconst reader=loadVerifiedReader({sourceRoot:req.root,trustedCompilerProfile:{path:join(req.root,'node_modules/typescript/lib/typescript.js'),bytes:9112572,sha256:'3ae902c92cc44dace175c0e69e13a4b0899f6983c6121d76b9ab8dd5795e7675',version:'5.9.3'}});\nlet actuators=0,attachments=0,getterCalls=0;const ports=Object.fromEntries(['spawnSync','createServer','existsSync','readdirSync','readFileSync','statSync','writeFileSync','build','buildFixture','makePlant','runGate'].map(name=>[name,()=>{actuators++;throw Error('ACTUATOR:'+name)}]));\nfunction make(){const declarations=createGateSelftestDeclarations({root:req.root,work:join(req.root,'not-created'),cap:1,ports});const catalog=deriveGateSelftestCatalog({sourceRoot:req.root,reader,declarations,cliParser:parseGateCliOptions});const expectedJoins=Object.fromEntries(['source_content_sha256','catalog_sha256','lock_sha256','reference_envelope_sha256','reference_profile_sha256','reference_costs_sha256','target_intent_sha256','target_profile_sha256'].map(k=>[k,'a'.repeat(64)]));expectedJoins.catalog_sha256=sha256(canonicalJSON(catalog));expectedJoins.lock_sha256=sha256(readFileSync(join(req.root,'package-lock.json')));const ids=catalog.cases.map(c=>c.id);const assignment={schema:'caos-g15-assignment/v1',...expectedJoins,layout_kind:'reference-certified',shards:[ids.slice(0,1),ids.slice(1)]};return{declarations,catalog,expectedJoins,assignment,ids}}\nconst own=make(),checks=[];\nconst s0=selectGateSelftestCases({...own,index:0});assert.equal(s0.qualification,false);assert.equal(s0.rows.length,1);assert.equal(s0.rows[0],own.declarations.cases[0]);checks.push('valid-exact-first-shard');\nconst s1=selectGateSelftestCases({...own,index:1});assert.deepEqual(s1.rows,own.declarations.cases.slice(1));checks.push('valid-complete-other-shard');\nconst observed=[];const node={test(name,options,fn){assert.equal(this,undefined);if(typeof options==='function'){fn=options;options=undefined}const row=s0.rows.find(x=>x.name===name);assert.ok(row);assert.equal(fn,row.callback);assert.equal(options,row.optionsPresent?row.options:undefined);observed.push(row);attachments++},describe(name,options,fn){assert.equal(this,undefined);if(typeof options==='function')fn=options;fn();attachments++},before(fn){assert.equal(this,undefined);assert.ok(own.declarations.hooks.some(x=>x.callback===fn));attachments++},after(fn){assert.equal(this,undefined);assert.ok(own.declarations.hooks.some(x=>x.callback===fn));attachments++}};own.declarations.register(node,s0.rows);assert.deepEqual(observed,s0.rows);checks.push('same-original-functions-options-hooks');\nfunction invalid(name,change,reason){const assignment=structuredClone(own.assignment);change(assignment);assert.throws(()=>selectGateSelftestCases({...own,assignment,index:0}),e=>e.code==='ERR_GATE_SELECTION'&&(!reason||e.reason===reason),name);checks.push(name)}\ninvalid('duplicate-other-shard',a=>a.shards[1].push(a.shards[0][0]),'COVERAGE');invalid('missing-other-shard',a=>a.shards[1].pop(),'COVERAGE');invalid('foreign-other-shard',a=>a.shards[1][0]='foreign-case','COVERAGE');invalid('empty-other-shard',a=>a.shards[1]=[],'INTEGER');invalid('empty-all-shards',a=>a.shards=[],'INTEGER');invalid('reverse-case-order',a=>a.shards[1].reverse(),'ORDER');invalid('wrong-profile-join',a=>a.reference_profile_sha256='b'.repeat(64),'IDENTITY');invalid('unknown-layout-kind',a=>a.layout_kind='approved','SCHEMA');invalid('extra-field',a=>a.approved=true,'FIELDS');\nfor(const index of [-1,2,0.5,NaN,Infinity,-0]){assert.throws(()=>selectGateSelftestCases({...own,index}),e=>e.code==='ERR_GATE_SELECTION');checks.push('index-'+String(index)+(Object.is(index,-0)?'-negative-zero':''))}\nfor(const [name,catalog]of [['clone',{...own.catalog}],['inherited',Object.create(own.catalog)],['Proxy',new Proxy(own.catalog,{get(){getterCalls++;throw Error('Proxy')},getPrototypeOf(){getterCalls++;throw Error('Proxy')},ownKeys(){getterCalls++;throw Error('Proxy')}})],['getter',Object.defineProperty({},'cases',{get(){getterCalls++;throw Error('getter')}})]]){assert.throws(()=>selectGateSelftestCases({...own,catalog,index:0}),e=>e.code==='ERR_GATE_CATALOG'&&e.reason==='FOREIGN_CATALOG',name);checks.push('foreign-catalog-'+name)}\nconst foreign=make();assert.throws(()=>selectGateSelftestCases({...own,declarations:foreign.declarations,index:0}),e=>e.code==='ERR_GATE_CATALOG'&&e.reason==='FOREIGN_INSTANCE');checks.push('foreign-declaration-instance');\nconst drift=make();drift.catalog.cases[0].name+='changed';assert.throws(()=>selectGateSelftestCases({...drift,index:0}),e=>e.code==='ERR_GATE_CATALOG'&&e.reason==='CATALOG_DRIFT');checks.push('catalog-metadata-drift');\nconst wrong=make(),falseJoins={...wrong.expectedJoins,catalog_sha256:'b'.repeat(64)},coherentWrong={...wrong.assignment,catalog_sha256:'b'.repeat(64)};assert.throws(()=>selectGateSelftestCases({...wrong,assignment:coherentWrong,expectedJoins:falseJoins,index:0}),e=>e.code==='ERR_GATE_SELECTION'&&e.reason==='IDENTITY');checks.push('coherently-forged-catalog-digest');\nassert.equal(getterCalls,0);assert.equal(actuators,0);console.log(JSON.stringify({scope:'Actual public whole-map SOURCE selection with branded source catalogs and AUTHORed reference joins only; no actual provider/runtime/cost authority',checksPassed:checks.length,checks,selectedRowsAreOriginal:true,caseCount:own.declarations.cases.length,attachments,actuators,getterCalls,qualification:false}));\n";
test('adversarial: source selector binds the whole assignment to original declarations', { timeout: 30_000 }, () => {
  const actual = runPureAdapterProbe('whole-map-selection', wholeMapSelectionSource);
  assert.equal(actual.checksPassed, 25);
  assert.equal(actual.selectedRowsAreOriginal, true);
  assert.equal(actual.caseCount, baselineRegistration.registration.case_count);
  assert.equal(actual.actuators, 0); assert.equal(actual.getterCalls, 0);
  assert.equal(actual.qualification, false, 'authored joins establish source selection only');
});

// Canonical data validation must run before any nested array traversal.
const assignmentPlainDataSource = "import assert from 'node:assert/strict';\nimport { join } from 'node:path';\nimport { pathToFileURL } from 'node:url';\nconst request=JSON.parse(process.argv.at(-1));\nconst {validateGateAssignment,canonicalJSON}=await import(pathToFileURL(join(request.root,'test/release-qualification.mjs')).href);\nconst keys=['source_content_sha256','catalog_sha256','lock_sha256','reference_envelope_sha256','reference_profile_sha256','reference_costs_sha256','target_intent_sha256','target_profile_sha256'];\nconst joins=Object.fromEntries(keys.map(key=>[key,'a'.repeat(64)]));\nfunction valid(){return {schema:'caos-g15-assignment/v1',...joins,layout_kind:'reference-certified',shards:[['case-a'],['case-b']]}}\nconst checks=[];let calls=0;const denied=()=>{calls++;throw new Error('AUTHORed caller executable trap must never run')};\nconst original=valid(),good=validateGateAssignment(original,joins,['case-a','case-b'],0);assert.deepEqual(good.selectedIds,['case-a']);original.shards[0][0]='changed';assert.deepEqual(good.selectedIds,['case-a']);assert.equal(Object.isFrozen(good.selectedIds),true);checks.push('owned-selection-snapshot');\nfor(const [name,change]of [\n ['outer-array-Proxy',(a,ids)=>{a.shards=new Proxy(a.shards,{get:denied,ownKeys:denied,getPrototypeOf:denied});return ids}],\n ['inner-array-Proxy',(a,ids)=>{a.shards[0]=new Proxy(a.shards[0],{get:denied,ownKeys:denied,getPrototypeOf:denied});return ids}],\n ['outer-array-accessor',(a,ids)=>{Object.defineProperty(a.shards,'0',{get:denied});return ids}],\n ['inner-array-accessor',(a,ids)=>{Object.defineProperty(a.shards[0],'0',{get:denied});return ids}],\n ['case-ID-array-Proxy',(a,ids)=>new Proxy(ids,{get:denied,ownKeys:denied,getPrototypeOf:denied})],\n ['case-ID-array-accessor',(a,ids)=>{Object.defineProperty(ids,'0',{get:denied});return ids}],\n ['outer-array-custom-prototype',(a,ids)=>{Object.setPrototypeOf(a.shards,Object.assign(Object.create(Array.prototype),{[Symbol.iterator]:denied}));return ids}],\n ['inner-array-custom-prototype',(a,ids)=>{Object.setPrototypeOf(a.shards[0],Object.assign(Object.create(Array.prototype),{[Symbol.iterator]:denied}));return ids}],\n ['case-ID-array-custom-prototype',(a,ids)=>{Object.setPrototypeOf(ids,Object.assign(Object.create(Array.prototype),{entries:denied}));return ids}],\n ]){const a=valid(),ids=change(a,['case-a','case-b']),before=calls;assert.throws(()=>validateGateAssignment(a,joins,ids,0),error=>error.code==='ERR_GATE_SELECTION',name+' requires typed data refusal');assert.equal(calls,before,name+' must refuse before caller code');checks.push(name)}\nfor(const [name,value]of [['array-with-null-prototype',Object.setPrototypeOf([1],null)],['array-subclass',new(class extends Array{})(1,2)]]){assert.throws(()=>canonicalJSON(value),error=>error.code==='ERR_GATE_SELECTION'&&error.reason==='PROTOTYPE',name);checks.push(name)}\nassert.equal(calls,0);console.log(JSON.stringify({scope:'Actual public strict assignment/canonical-data boundary with AUTHORed executable-shape falsifiers; no actual execution ports or runtime authority',checksPassed:checks.length,checks,callerCodeCalls:calls,qualification:false}));\n";
test('adversarial: assignment arrays refuse caller code before semantic traversal', { timeout: 30_000 }, () => {
  const actual = runPureAdapterProbe('assignment-plain-data', assignmentPlainDataSource);
  assert.equal(actual.checksPassed, 12);
  assert.equal(actual.callerCodeCalls, 0);
  assert.equal(actual.qualification, false);
});
