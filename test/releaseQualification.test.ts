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
