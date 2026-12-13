// Bounded metadata and whole-assignment validation. No execution qualification marker.
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { types as utilTypes } from 'node:util';
import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export const LIMITS = Object.freeze({ bytes: 8 * 1024 * 1024, depth: 32, tokens: 131072, cases: 512, invocations: 16 });
export class GateSelectionError extends Error {
  constructor(reason, message) { super('Gate selection: ' + message); this.name = 'GateSelectionError'; this.code = 'ERR_GATE_SELECTION'; this.reason = reason; }
}
const refuse = (reason, message) => { throw new GateSelectionError(reason, message); };
export const sha256 = raw => createHash('sha256').update(raw).digest('hex');
export function strictRecord(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || utilTypes.isProxy(value)) refuse('SHAPE', label + ' must be a plain data object');
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) refuse('PROTOTYPE', label + ' must be plain data');
  if (Reflect.ownKeys(value).some(key => typeof key !== 'string')) refuse('FIELDS', label + ' cannot contain symbol fields');
  const own = Object.getOwnPropertyDescriptors(value);
  if (Object.keys(own).some(key => !keys.includes(key)) || keys.some(key => !Object.hasOwn(own, key))) refuse('FIELDS', label + ' has missing/unknown fields');
  for (const key of keys) if (!Object.hasOwn(own[key], 'value')) refuse('ACCESSOR', label + ' cannot contain accessors');
  return value;
}
const hex = (value, size, label) => {
  if (typeof value !== 'string' || value.length !== size || !/^[a-f0-9]+$/.test(value)) refuse('DIGEST', label + ' must be lowercase hexadecimal');
  return value;
};
const integer = (value, low, high, label) => {
  if (!Number.isSafeInteger(value) || value < low || value > high) refuse('INTEGER', label + ' is outside its finite integer domain');
  return value;
};
function bounded(limit, maximum, label) { return integer(limit, 1, maximum, label); }
const quoted = value => JSON.stringify(value).replace(/[\u007f-\uffff]/g, character => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'));
export function canonicalJSON(value) {
  const ancestors = new Set(); let tokens = 0;
  function encode(data, depth) {
    if (depth > LIMITS.depth || ++tokens > LIMITS.tokens) refuse('BOUND', 'canonical metadata depth/token limit');
    if (data === null) return 'null';
    if (typeof data === 'string') return quoted(data);
    if (typeof data === 'boolean') return data ? 'true' : 'false';
    if (typeof data === 'number') {
      if (!Number.isSafeInteger(data) || Object.is(data, -0)) refuse('NUMBER', 'canonical metadata requires safe integers and excludes negative zero');
      return JSON.stringify(data);
    }
    if (typeof data !== 'object' || ancestors.has(data) || utilTypes.isProxy(data)) refuse('VALUE', 'unsupported/cyclic/proxy metadata value');
    if (Reflect.ownKeys(data).some(key => typeof key !== 'string')) refuse('FIELDS', 'metadata cannot contain symbol fields');
    const prototype = Object.getPrototypeOf(data), array = Array.isArray(data);
    if (array ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) refuse('PROTOTYPE', 'metadata requires plain data records and arrays');
    ancestors.add(data);
    let text;
    if (array) {
      const descriptors = Object.getOwnPropertyDescriptors(data);
      const length = descriptors.length.value;
      if (!Number.isSafeInteger(length) || length < 0 || length > LIMITS.tokens || Object.keys(descriptors).length !== length + 1) refuse('ARRAY', 'sparse/decorated metadata array');
      const parts = [];
      for (let index = 0; index < length; index++) {
        const descriptor = descriptors[index];
        if (!descriptor || !Object.hasOwn(descriptor, 'value')) refuse('ACCESSOR', 'metadata arrays cannot contain accessors/holes');
        parts.push(encode(descriptor.value, depth + 1));
      }
      text = '[' + parts.join(',') + ']';
    } else {
      const descriptors = Object.getOwnPropertyDescriptors(data);
      text = '{' + Object.keys(descriptors).sort().map(key => {
        if (++tokens > LIMITS.tokens || !Object.hasOwn(descriptors[key], 'value')) refuse('ACCESSOR', 'metadata accessor/token bound');
        return quoted(key) + ':' + encode(descriptors[key].value, depth + 1);
      }).join(',') + '}';
    }
    ancestors.delete(data); return text;
  }
  const text = encode(value, 1);
  if (text.length > LIMITS.bytes) refuse('BOUND', 'canonical metadata byte limit');
  return text;
}
export function parseCanonicalJSON(raw, limits = {}) {
  const bytes = bounded(limits.bytes ?? LIMITS.bytes, LIMITS.bytes, 'byte bound');
  const depthLimit = bounded(limits.depth ?? LIMITS.depth, LIMITS.depth, 'depth bound');
  const tokenLimit = bounded(limits.tokens ?? LIMITS.tokens, LIMITS.tokens, 'token bound');
  if (!Buffer.isBuffer(raw) || raw.length < 1 || raw.length > bytes) refuse('BOUND', 'metadata byte bound before decode');
  for (const byte of raw) if (byte > 127) refuse('ENCODING', 'metadata wire must be canonical ASCII JSON');
  const text = raw.toString('ascii');
  const lexer = /"(?:[^"\\\x00-\x1f]|\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null|[{}\[\],:]/gy;
  let at = 0, depth = 0, tokens = 0;
  while (at < text.length) {
    lexer.lastIndex = at; const match = lexer.exec(text);
    if (!match || match.index !== at) refuse('JSON_LEXICAL', 'invalid/noncanonical JSON token');
    if (++tokens > tokenLimit) refuse('BOUND', 'metadata token bound before parse');
    const first = match[0][0];
    if (first === '{' || first === '[') { if (++depth > depthLimit) refuse('BOUND', 'metadata depth bound before parse'); }
    if (first === '}' || first === ']') { if (--depth < 0) refuse('JSON_SYNTAX', 'unbalanced metadata'); }
    at = lexer.lastIndex;
  }
  if (depth !== 0) refuse('JSON_SYNTAX', 'incomplete metadata');
  let value;
  try { value = JSON.parse(text); } catch { refuse('JSON_SYNTAX', 'invalid metadata JSON'); }
  // This also refuses duplicate object keys before values are used: JSON.parse's
  // reduced object cannot serialize back to a duplicate-key original wire.
  if (canonicalJSON(value) !== text) refuse('JSON_CANONICAL', 'duplicate keys/noncanonical JSON representation');
  return value;
}
export function parseGateSelectionInputs(env) {
  const file = env.CAOS_GATE_INPUT_FILE, shard = env.CAOS_GATE_SHARD_INDEX;
  if (file === undefined && shard === undefined) return Object.freeze({ mode: 'full' });
  if (typeof file !== 'string' || typeof shard !== 'string') refuse('INPUT_PAIR', 'both input file and shard index are required strings');
  if (!file || file.trim() !== file || /[\x00-\x1f\x7f]/.test(file) || !isAbsolute(file) || basename(file) !== 'run-input.json') refuse('INPUT_PATH', 'input file must be the exact absolute external run-input.json path');
  if (!/^(?:0|[1-9][0-9]*)$/.test(shard) || shard.length > 3) refuse('SHARD_INDEX', 'shard index must be canonical zero-based decimal');
  const index = integer(Number(shard), 0, LIMITS.cases - 1, 'shard index');
  return Object.freeze({ mode: 'shard', file, index });
}
const within = (parent, child) => { const rel = relative(parent, child); return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)); };
export function readStableMetadata(path, expected, sourceRoots = []) {
  if (typeof path !== 'string' || !isAbsolute(path) || resolve(path) !== path || realpathSync(path) !== path || sourceRoots.some(root => within(realpathSync(root), path))) refuse('PATH', 'metadata path must be canonical and outside source roots');
  const before = lstatSync(path);
  if (!before.isFile() || before.isSymbolicLink()) refuse('PATH', 'metadata must be an owned regular nonalias file');
  integer(before.size, 1, LIMITS.bytes, 'metadata size');
  if (expected) {
    strictRecord(expected, ['name', 'bytes', 'sha256'], 'descriptor');
    if (basename(path) !== expected.name) refuse('PATH', 'fixed sibling basename mismatch');
    integer(expected.bytes, 1, LIMITS.bytes, 'descriptor bytes'); hex(expected.sha256, 64, 'descriptor digest');
    if (before.size !== expected.bytes) refuse('LENGTH', 'metadata descriptor length mismatch');
  }
  const raw = readFileSync(path); const after = statSync(path);
  if (raw.length !== before.size || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs || before.ino !== after.ino || before.dev !== after.dev) refuse('DRIFT', 'metadata changed while read');
  if (expected && sha256(raw) !== expected.sha256) refuse('HASH', 'metadata raw digest mismatch');
  return { raw, value: parseCanonicalJSON(raw), sha256: sha256(raw), directory: dirname(path) };
}
export const ASSIGNMENT_FIELDS = Object.freeze(['schema', 'source_content_sha256', 'catalog_sha256', 'lock_sha256', 'reference_envelope_sha256', 'reference_profile_sha256', 'reference_costs_sha256', 'target_intent_sha256', 'target_profile_sha256', 'layout_kind', 'shards']);
export function validateGateAssignment(assignment, expectedJoins, caseIds, index) {
  strictRecord(assignment, ASSIGNMENT_FIELDS, 'assignment');
  // Reject executable nested shapes before semantic iteration can invoke them.
  const assignmentWire = canonicalJSON(assignment);
  canonicalJSON(caseIds);
  if (assignment.schema !== 'caos-g15-assignment/v1' || !['reference-certified', 'target-provisional'].includes(assignment.layout_kind)) refuse('SCHEMA', 'unsupported assignment schema/model domain');
  const joinKeys = ASSIGNMENT_FIELDS.filter(key => key.endsWith('_sha256'));
  strictRecord(expectedJoins, joinKeys, 'actual expected source/profile joins');
  for (const key of joinKeys) {
    hex(assignment[key], 64, key); hex(expectedJoins[key], 64, 'actual ' + key);
    if (assignment[key] !== expectedJoins[key]) refuse('IDENTITY', 'assignment source/profile mismatch: ' + key);
  }
  if (!Array.isArray(caseIds)) refuse('CATALOG', 'actual catalog ID array required');
  integer(caseIds.length, 1, LIMITS.cases, 'actual catalog size');
  const ordinal = new Map();
  for (const [position, id] of caseIds.entries()) {
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9/_-]{0,127}$/.test(id) || ordinal.has(id)) refuse('CATALOG', 'actual catalog has invalid/duplicate IDs');
    ordinal.set(id, position);
  }
  if (!Array.isArray(assignment.shards)) refuse('SHARDS', 'assignment needs an ordered shard map');
  integer(assignment.shards.length, 1, LIMITS.cases, 'shard count');
  integer(index, 0, assignment.shards.length - 1, 'selected shard index');
  const seen = new Set();
  for (const shard of assignment.shards) {
    if (!Array.isArray(shard)) refuse('SHARDS', 'each shard must be a nonempty ID array');
    integer(shard.length, 1, LIMITS.cases, 'shard size'); let last = -1;
    for (const id of shard) {
      if (!ordinal.has(id) || seen.has(id)) refuse('COVERAGE', 'unknown/duplicate case anywhere in assignment');
      const position = ordinal.get(id);
      if (position <= last) refuse('ORDER', 'cases inside each shard must retain catalog order');
      last = position; seen.add(id);
      if (seen.size > LIMITS.cases) refuse('BOUND', 'assignment total case bound');
    }
  }
  if (seen.size !== caseIds.length) refuse('COVERAGE', 'assignment omits actual catalog cases');
  return Object.freeze({ mode: 'shard', index, selectedIds: Object.freeze([...assignment.shards[index]]), assignment_sha256: sha256(assignmentWire), qualification: false });
}

/** One transactional map for the original named-import execution ports. */
export const GATE_EXECUTION_PORT_NAMES = Object.freeze(['spawnSync', 'createServer', 'existsSync', 'readdirSync', 'readFileSync', 'statSync', 'writeFileSync', 'build', 'buildFixture', 'makePlant', 'runGate']);
export function createGateExecutionPorts() {
  let state = 'unbound', bindings = null;
  const fail = message => { state = 'failed'; bindings = null; throw Object.assign(new Error('Gate execution ports: ' + message), { code: 'ERR_GATE_EXECUTION_PORT' }); };
  const ports = Object.create(null);
  for (const name of GATE_EXECUTION_PORT_NAMES) ports[name] = function (...args) {
    if (state !== 'bound') return fail('execution before complete binding or after failed admission');
    return Reflect.apply(bindings[name], undefined, args);
  };
  return Object.freeze({
    ports: Object.freeze(ports),
    bind(candidate) {
      if (state !== 'unbound') return fail('binding is exactly once for this declaration instance');
      state = 'binding';
      try {
        strictRecord(candidate, GATE_EXECUTION_PORT_NAMES, 'execution port map');
        const frozen = Object.create(null);
        for (const name of GATE_EXECUTION_PORT_NAMES) {
          const value = Object.getOwnPropertyDescriptor(candidate, name).value;
          if (typeof value !== 'function' || utilTypes.isProxy(value) || /^\s*class\b/.test(Function.prototype.toString.call(value))) return fail('every port must be the original callable named function');
          frozen[name] = value;
        }
        bindings = Object.freeze(frozen); state = 'bound';
      } catch (error) { state = 'failed'; bindings = null; throw error; }
    },
    assertBound() { if (state !== 'bound') return fail('all execution ports must be atomically bound before registration'); },
  });
}

/** Validate the closed reference wire only. Provider authority is separate. */
export function validateGateReferenceEnvelope(raw, expected) {
  const value = parseCanonicalJSON(raw, { bytes: 32768, depth: 12, tokens: 8192 });
  strictRecord(expected, ['repository','tree_sha1','content_sha256','lock_sha256','catalog_sha256','order_sha256','case_count'], 'independently regenerated source/catalog joins');
  const same = (actual, wanted, label) => { if (actual !== wanted) refuse('IDENTITY', 'reference mismatch: ' + label); };
  const record = (data, fields, label) => strictRecord(data, fields.split(' '), label);
  const hash = (data, label) => hex(data, 64, label);
  const sha1 = (data, label) => hex(data, 40, label);
  const version = (data, cap, label) => { if (typeof data !== 'string' || data.length < 1 || data.length > cap || !/^[A-Za-z0-9.+_-]+$/.test(data)) refuse('STRING', 'unsupported ' + label); };
  const count = (data, low, high, label) => { if (Object.is(data, -0)) refuse('INTEGER', 'negative zero ' + label); return integer(data, low, high, label); };
  record(value, 'schema source catalog profile profile_sha256 costs_ms costs_sha256 intent intent_sha256', 'reference envelope');
  same(value.schema, 'caos-g15-reference-envelope/v1', 'envelope schema');
  record(value.source, 'repository tree_sha1 content_sha256 lock_sha256', 'source');
  same(value.source.repository, 'fsantibanezleal/CAOS_APP_SHELL', 'repository');
  sha1(value.source.tree_sha1, 'source tree'); hash(value.source.content_sha256, 'source content'); hash(value.source.lock_sha256, 'source lock');
  for (const key of ['repository','tree_sha1','content_sha256','lock_sha256']) same(value.source[key], expected[key], key);
  record(value.catalog, 'sha256 order_sha256 case_count', 'catalog join');
  hash(value.catalog.sha256, 'catalog'); hash(value.catalog.order_sha256, 'catalog order');count(value.catalog.case_count, 1, 512, 'case count');
  same(value.catalog.sha256, expected.catalog_sha256, 'catalog');same(value.catalog.order_sha256, expected.order_sha256, 'catalog order');same(value.catalog.case_count, expected.case_count, 'catalog count');
  record(value.profile, 'schema execution_profile execution_profile_sha256 receipt_set_sha256 parent_stream_sha256 case_count', 'completed reference profile');
  const p=value.profile, e=p.execution_profile;
  same(p.schema, 'caos-g15-reference-profile/v1', 'reference schema');
  for (const key of ['execution_profile_sha256','receipt_set_sha256','parent_stream_sha256'])hash(p[key],key);same(p.case_count,value.catalog.case_count,'completed profile count');
  record(e, 'schema source_commit_sha1 source_tree_sha1 source_content_sha256 catalog_sha256 lock_sha256 dependencies_sha256 build_sha256 reader runtime browser scheduler producer', 'pre-execution profile');
  same(e.schema,'caos-g15-execution-profile/v1','execution schema');sha1(e.source_commit_sha1,'actual reference commit');sha1(e.source_tree_sha1,'reference tree');
  for (const key of ['source_content_sha256','catalog_sha256','lock_sha256','dependencies_sha256','build_sha256'])hash(e[key],key);
  same(e.source_tree_sha1,value.source.tree_sha1,'reference tree');same(e.source_content_sha256,value.source.content_sha256,'reference source');same(e.catalog_sha256,value.catalog.sha256,'reference catalog');same(e.lock_sha256,value.source.lock_sha256,'reference lock');
  record(e.reader,'package version module_sha256','reader');same(e.reader.package,'typescript','reader package');version(e.reader.version,32,'reader version');hash(e.reader.module_sha256,'reader module');
  record(e.runtime,'node platform release arch hardware_sha256','runtime');version(e.runtime.node,32,'Node');version(e.runtime.release,64,'OS release');same(e.runtime.arch,'x64','reference architecture');if(!['win32','linux'].includes(e.runtime.platform))refuse('PLATFORM','unsupported reference platform');hash(e.runtime.hardware_sha256,'hardware profile');
  record(e.browser,'playwright engine version revision executable_sha256','browser');same(e.browser.engine,'chromium','reference engine');for(const key of ['playwright','version','revision'])version(e.browser[key],32,'browser '+key);hash(e.browser.executable_sha256,'browser executable');
  record(e.scheduler,'environment_key cap group_defaults owner_contract_sha256 work_root_role serialization','scheduler');same(e.scheduler.environment_key,'CAOS_GATE_TEST_CONCURRENCY','scheduler key');count(e.scheduler.cap,1,4,'reference cap');
  if(canonicalJSON(e.scheduler.group_defaults)!=='[4,3]')refuse('SCHEDULER','original4/3 defaults required');hash(e.scheduler.owner_contract_sha256,'owner helper');same(e.scheduler.work_root_role,'external-owned-scratch','work root');same(e.scheduler.serialization,'parent-before-cases','parent serialization');
  record(e.producer,'source_sha256 session_uuid','producer');hash(e.producer.source_sha256,'producer source');if(typeof e.producer.session_uuid!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(e.producer.session_uuid))refuse('SESSION','canonical UUIDv4 required');
  same(sha256(canonicalJSON(e)),p.execution_profile_sha256,'execution profile payload');hash(value.profile_sha256,'completed profile hash');same(sha256(canonicalJSON(p)),value.profile_sha256,'completed profile payload');
  if(!Array.isArray(value.costs_ms)||value.costs_ms.length!==value.catalog.case_count)refuse('COSTS','complete ordered costs required');for(const cost of value.costs_ms)count(cost,1,Number.MAX_SAFE_INTEGER,'reference cost milliseconds');
  const costs={schema:'caos-g15-reference-costs/v1',source_content_sha256:value.source.content_sha256,catalog_sha256:value.catalog.sha256,order_sha256:value.catalog.order_sha256,profile_sha256:value.profile_sha256,session_uuid:e.producer.session_uuid,costs_ms:value.costs_ms};
  hash(value.costs_sha256,'cost hash');same(sha256(canonicalJSON(costs)),value.costs_sha256,'cost payload');
  const i=value.intent;record(i,'schema source_content_sha256 catalog_sha256 costs_sha256 target_ref target browser_constraints cap execution_budget_ms overhead_budget_ms whole_job_budget_ms','target intent');
  same(i.schema,'caos-g15-target-intent/v1','intent schema');same(i.source_content_sha256,value.source.content_sha256,'intent source');same(i.catalog_sha256,value.catalog.sha256,'intent catalog');same(i.costs_sha256,value.costs_sha256,'intent costs');same(i.target_ref,'refs/heads/main','target ref');
  record(i.target,'runner_label platform arch node_major','target');same(i.target.runner_label,'ubuntu-24.04','target runner');same(i.target.platform,'linux','target platform');same(i.target.arch,'x64','target architecture');same(i.target.node_major,22,'target Node major');
  record(i.browser_constraints,'source_pin_sha256 playwright engine revision','browser constraints');hash(i.browser_constraints.source_pin_sha256,'target browser source pin');same(i.browser_constraints.engine,'chromium','target engine');version(i.browser_constraints.playwright,32,'target Playwright');version(i.browser_constraints.revision,32,'target revision');count(i.cap,1,4,'target cap');
  same(i.execution_budget_ms,1500000,'execution budget');same(i.overhead_budget_ms,300000,'overhead budget');same(i.whole_job_budget_ms,1800000,'whole budget');
  hash(value.intent_sha256,'intent hash');same(sha256(canonicalJSON(i)),value.intent_sha256,'intent payload');
  return Object.freeze({ envelope:value,sha256:sha256(raw),reference_profile_sha256:value.profile_sha256,reference_costs_sha256:value.costs_sha256,target_intent_sha256:value.intent_sha256,qualification:false });
}
