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
    const prototype = Object.getPrototypeOf(data);
    if (!Array.isArray(data) && prototype !== Object.prototype && prototype !== null) refuse('PROTOTYPE', 'metadata requires plain data');
    ancestors.add(data);
    let text;
    if (Array.isArray(data)) {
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
  return Object.freeze({ mode: 'shard', index, selectedIds: Object.freeze([...assignment.shards[index]]), assignment_sha256: sha256(canonicalJSON(assignment)), qualification: false });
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
