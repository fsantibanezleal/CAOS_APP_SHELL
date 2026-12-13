import { writeSync } from 'node:fs';
import { isNativeError, isProxy } from 'node:util/types';

export const FAILURE_DIAGNOSTIC_LIMITS = Object.freeze({ depth: 8, nodes: 64, bytes: 65536, text: 4096, indexes: 64 });
const getDescriptor = Object.getOwnPropertyDescriptor;
const getPrototype = Object.getPrototypeOf;
const arrayIsArray = Array.isArray;
const jsonString = JSON.stringify;
const BYTE_LIMIT = Symbol('diagnostic byte limit');
type RecordValue = Record<string, unknown>;
type DataField = { status: 'data'; value: unknown } | { status: 'missing' | 'unreadable'; reason?: string };
export type DiagnosticWriter = (line: string) => void;
export interface SerializedFailureObservation {
  readonly line: string;
  readonly incomplete: boolean;
  readonly serializationFailed: boolean;
  readonly serializationFailure: unknown;
}
export interface FailureObservationOutcome {
  readonly writeReturned: boolean;
  readonly fallbackWriteReturned: boolean;
  readonly writerFailed: boolean;
  readonly writerFailure: unknown;
  readonly fallbackWriterFailed: boolean;
  readonly fallbackWriterFailure: unknown;
  readonly serializationFailures: readonly unknown[];
}

function descriptor(value: object, key: string, inherited: boolean): DataField {
  let holder: object | null = value;
  for (let level = 0; holder !== null && level <= FAILURE_DIAGNOSTIC_LIMITS.depth; level++) {
    if (isProxy(holder)) return { status: 'unreadable', reason: 'proxy' };
    try {
      const own = getDescriptor(holder, key);
      if (own) return Object.hasOwn(own, 'value')
        ? { status: 'data', value: own.value }
        : { status: 'unreadable', reason: 'accessor' };
      if (!inherited) return { status: 'missing' };
      holder = getPrototype(holder);
    } catch { return { status: 'unreadable', reason: 'descriptor' }; }
  }
  return holder === null ? { status: 'missing' } : { status: 'unreadable', reason: 'prototype_limit' };
}

/** Only internal plain records reach this writer, never a thrown object's toJSON. */
function boundedJson(value: unknown): string {
  const tokens: string[] = [];
  let bytes = 1; // The required trailing newline belongs to the cap.
  const append = (token: string) => {
    const next = Buffer.byteLength(token, 'utf8');
    if (bytes + next > FAILURE_DIAGNOSTIC_LIMITS.bytes) throw BYTE_LIMIT;
    tokens.push(token); bytes += next;
  };
  const emit = (item: unknown): void => {
    if (item === null) { append('null'); return; }
    if (typeof item === 'string') { append(jsonString(item)!); return; }
    if (typeof item === 'number' || typeof item === 'boolean') { append(jsonString(item)!); return; }
    if (arrayIsArray(item)) {
      append('[');
      for (let i = 0; i < item.length; i++) { if (i) append(','); emit(item[i]); }
      append(']'); return;
    }
    append('{');
    const keys = Object.keys(item as RecordValue);
    for (let i = 0; i < keys.length; i++) {
      if (i) append(','); append(jsonString(keys[i])!); append(':'); emit((item as RecordValue)[keys[i]]);
    }
    append('}');
  };
  emit(value);
  return tokens.join('') + '\n';
}

function buildObservation(primary: unknown, writerFailure?: { value: unknown }): SerializedFailureObservation {
  const nodes: RecordValue[] = [];
  const seen = new WeakMap<object, number>();
  const active = new WeakSet<object>();
  const issues = new Set<string>();
  const text = (value: string) => {
    const truncated = value.length > FAILURE_DIAGNOSTIC_LIMITS.text;
    if (truncated) issues.add('text_limit');
    return { value: value.slice(0, FAILURE_DIAGNOSTIC_LIMITS.text), truncated };
  };
  const visit = (value: unknown, depth: number): RecordValue => {
    const object = value !== null && (typeof value === 'object' || typeof value === 'function');
    if (object && isProxy(value)) { issues.add('proxy'); return { unavailable: 'proxy' }; }
    if (object && seen.has(value)) return { node: seen.get(value)!, cycle: active.has(value) };
    if (depth > FAILURE_DIAGNOSTIC_LIMITS.depth) { issues.add('depth_limit'); return { unavailable: 'depth_limit' }; }
    if (nodes.length >= FAILURE_DIAGNOSTIC_LIMITS.nodes) { issues.add('node_limit'); return { unavailable: 'node_limit' }; }
    const node: RecordValue = { id: nodes.length, kind: value === null ? 'null' : typeof value };
    nodes.push(node);
    if (!object) {
      if (typeof value === 'string') node.value = text(value);
      else if (value === null || typeof value === 'boolean') node.value = value;
      else if (typeof value === 'number') node.value = Number.isFinite(value) && !Object.is(value, -0)
        ? value : Number.isNaN(value) ? 'NaN' : Object.is(value, -0) ? '-0' : value > 0 ? 'Infinity' : '-Infinity';
      else if (typeof value === 'bigint' || typeof value === 'symbol') {
        node.valueUnavailable = 'coercion_omitted'; issues.add('primitive_text_omitted');
      }
      return { node: node.id };
    }
    seen.set(value, node.id as number);
    if (typeof value === 'function') {
      node.detailUnavailable = 'function_not_inspected'; issues.add('function_not_inspected'); return { node: node.id };
    }
    node.kind = isNativeError(value) ? 'error' : 'object';
    active.add(value);
    try {
      const fields: RecordValue = {};
      for (const key of ['name', 'message', 'stack']) {
        const field = descriptor(value, key, key === 'name');
        if (field.status === 'data') {
          if (typeof field.value === 'string') fields[key] = { status: 'data', ...text(field.value) };
          else { fields[key] = { status: 'unreadable', reason: 'non_string', type: typeof field.value }; issues.add('non_string_field'); }
        } else {
          fields[key] = field;
          if (field.status === 'unreadable') issues.add('unreadable_field');
        }
      }
      node.fields = fields;
      const cause = descriptor(value, 'cause', false);
      node.cause = cause.status === 'data' ? visit(cause.value, depth + 1) : cause;
      if (cause.status === 'unreadable') issues.add('unreadable_cause');
      const errors = descriptor(value, 'errors', false);
      if (errors.status !== 'data') {
        node.errors = errors;
        if (errors.status === 'unreadable') issues.add('unreadable_errors');
      } else if (errors.value === null || typeof errors.value !== 'object' || isProxy(errors.value) || !arrayIsArray(errors.value)) {
        node.errors = { status: 'unreadable', reason: 'non_plain_array' }; issues.add('unreadable_errors');
      } else {
        const length = descriptor(errors.value, 'length', false);
        if (length.status !== 'data' || typeof length.value !== 'number' || !Number.isSafeInteger(length.value) || length.value < 0) {
          node.errors = { status: 'unreadable', reason: 'array_length' }; issues.add('unreadable_errors');
        } else {
          const count = Math.min(length.value, FAILURE_DIAGNOSTIC_LIMITS.indexes);
          const items: RecordValue[] = [];
          for (let i = 0; i < count; i++) {
            const child = descriptor(errors.value, `${i}`, false);
            items.push(child.status === 'data' ? visit(child.value, depth + 1) : child);
            if (child.status === 'unreadable') issues.add('unreadable_child');
          }
          const omitted = length.value - count;
          if (omitted) issues.add('index_limit');
          node.errors = { status: 'data', items, total: length.value, omitted };
        }
      }
    } finally { active.delete(value); }
    return { node: node.id };
  };
  try {
    const root = visit(primary, 0);
    const administration = writerFailure ? [{ stage: 'primary_writer', error: visit(writerFailure.value, 0) }] : [];
    const incomplete = issues.size !== 0;
    const line = boundedJson({ schema: 'native-failure-diagnostic/1', primary: root, administration, incomplete, issues: [...issues], nodes });
    return Object.freeze({ line, incomplete, serializationFailed: false, serializationFailure: undefined });
  } catch (failure) {
    const byteLimit = failure === BYTE_LIMIT;
    const line = `{"schema":"native-failure-diagnostic/1","incomplete":true,"issues":["${byteLimit ? 'byte_limit' : 'serialization_failure'}"],"observedNodes":${nodes.length},"writerFailurePresent":${writerFailure !== undefined},"detailsUnavailable":true}\n`;
    return Object.freeze({ line, incomplete: true, serializationFailed: !byteLimit, serializationFailure: byteLimit ? undefined : failure });
  }
}

export function serializeFailureObservation(primary: unknown): SerializedFailureObservation {
  return buildObservation(primary);
}

function stderrWriter(line: string): void {
  const expected = Buffer.byteLength(line, 'utf8');
  if (writeSync(2, line) !== expected) throw new Error('Diagnostic stderr write was partial');
}

/** Sinks are trusted synchronous administration. There is no arbitrary callback time guarantee. */
export function observeFailure(primary: unknown, write: DiagnosticWriter = stderrWriter, fallback: DiagnosticWriter = stderrWriter): FailureObservationOutcome {
  const first = buildObservation(primary);
  const serializationFailures: unknown[] = first.serializationFailed ? [first.serializationFailure] : [];
  try {
    write(first.line);
    return Object.freeze({ writeReturned: true, fallbackWriteReturned: false, writerFailed: false, writerFailure: undefined,
      fallbackWriterFailed: false, fallbackWriterFailure: undefined, serializationFailures: Object.freeze(serializationFailures) });
  } catch (writerFailure) {
    const second = buildObservation(primary, { value: writerFailure });
    if (second.serializationFailed) serializationFailures.push(second.serializationFailure);
    try {
      fallback(second.line);
      return Object.freeze({ writeReturned: false, fallbackWriteReturned: true, writerFailed: true, writerFailure,
        fallbackWriterFailed: false, fallbackWriterFailure: undefined, serializationFailures: Object.freeze(serializationFailures) });
    } catch (fallbackWriterFailure) {
      return Object.freeze({ writeReturned: false, fallbackWriteReturned: false, writerFailed: true, writerFailure,
        fallbackWriterFailed: true, fallbackWriterFailure, serializationFailures: Object.freeze(serializationFailures) });
    }
  }
}

export function rethrowObservedFailure(primary: unknown, write?: DiagnosticWriter, fallback?: DiagnosticWriter): never {
  try { observeFailure(primary, write, fallback); }
  finally { throw primary; }
}
