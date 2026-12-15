// Test-only same-host records. Correlation is not authentication against a hostile host user.
import { constants, closeSync, fstatSync, linkSync, lstatSync, mkdtempSync, openSync, readSync, realpathSync, unlinkSync, writeSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const SCHEMA = 'caos-reporter-control/1';
const CAP = 4096;
const FIVE_SECONDS = 5_000_000_000n;
export const SETUP_BUDGET_NS = 30_000_000_000n;
const FIELDS = Object.freeze({
  setup: ['deadline'], held: ['setupHash'], observe: ['setupHash', 'heldHash', 'deadline'],
  observing: ['setupHash', 'observeHash'], 'barrier-start': ['setupHash', 'observeHash'],
  'barrier-start-ack': ['setupHash', 'observeHash'], 'barrier-end': ['setupHash', 'observeHash'],
  'barrier-end-ack': ['setupHash', 'observeHash'], release: ['setupHash', 'heldHash', 'observeHash'],
  released: ['setupHash', 'releaseHash'], expired: ['setupHash', 'phase'], 'worker-failure': ['setupHash', 'phase'],
});
const PARENT_KINDS = new Set(['setup', 'observe', 'barrier-start', 'barrier-end', 'release']);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const normalized = value => process.platform === 'win32' ? value.toLowerCase() : value;
const inside = (child, parent) => { const rel = relative(parent, child); return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel)); };

function physicalDirectory(value) {
  if (typeof value !== 'string' || !isAbsolute(value)) throw new Error('Explicit absolute channel directory required');
  const path = resolve(value), stat = lstatSync(path), physical = realpathSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink() || normalized(path) !== normalized(physical)) throw new Error('Channel directory must be a physical directory');
  if (resolve(path, '..') === path) throw new Error('Drive/root directory refused');
  return path;
}
function channelRoot(value, source) {
  const root = physicalDirectory(value), checkout = physicalDirectory(source);
  if (inside(root, checkout) || inside(checkout, root)) throw new Error('Channel must be outside and not an ancestor of source');
  return root;
}
function validate(channel, kind, record) {
  const fields = FIELDS[kind];
  if (!fields || !record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Unknown control record');
  const keys = ['schema', 'id', 'kind', 'actor', ...fields];
  if (Object.keys(record).length !== keys.length || !keys.every(key => Object.hasOwn(record, key))) throw new Error('Unexpected control fields');
  if (record.schema !== SCHEMA || record.id !== channel.id || record.kind !== kind || record.actor !== (PARENT_KINDS.has(kind) ? 'parent' : 'worker')) throw new Error('Control identity mismatch');
  for (const key of fields) {
    if (typeof record[key] !== 'string' || record[key].length > 128) throw new Error('Control field refused');
    if (key.endsWith('Hash') && !/^[0-9a-f]{64}$/.test(record[key])) throw new Error('Control hash refused');
  }
  if (kind !== 'setup' && record.setupHash !== channel.setupHash) throw new Error('Setup reference mismatch');
  if (Object.hasOwn(record, 'deadline')) parseDeadline(record.deadline);
  if (Object.hasOwn(record, 'phase') && !['setup', 'observation', 'protocol'].includes(record.phase)) throw new Error('Unknown control phase');
}
export function parseDeadline(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,23}$/.test(value)) throw new Error('Invalid monotonic deadline');
  return BigInt(value);
}
export class ObservationStage {
  #setupDeadline; #deadline; #started = false;
  constructor(setupDeadline) {
    if (typeof setupDeadline !== 'bigint' || setupDeadline <= 0n) throw new Error('Invalid stage deadline');
    this.#setupDeadline = setupDeadline; this.#deadline = setupDeadline;
  }
  get setupDeadline() { return this.#setupDeadline; }
  get deadline() { return this.#deadline; }
  get started() { return this.#started; }
  begin(now, deadline) {
    if (typeof now !== 'bigint' || typeof deadline !== 'bigint' || this.#started || now < this.#setupDeadline - SETUP_BUDGET_NS || now >= this.#setupDeadline || deadline <= now || deadline > now + FIVE_SECONDS) throw new Error('Late, duplicate or extending observation transition');
    this.#started = true; this.#deadline = deadline;
  }
}
export function writeRecord(channel, kind, payload) {
  const record = { schema: SCHEMA, id: channel.id, kind, actor: PARENT_KINDS.has(kind) ? 'parent' : 'worker', ...payload };
  validate(channel, kind, record);
  const bytes = Buffer.from(JSON.stringify(record) + '\n', 'utf8');
  if (bytes.length > CAP) throw new Error('Control record cap exceeded');
  const path = join(channel.root, `${kind}.json`), staging = join(channel.root, `${kind}.writing`);
  let fd;
  try {
    fd = openSync(staging, 'wx', 0o600);
    if (writeSync(fd, bytes) !== bytes.length) throw new Error('Partial control record write');
  } finally { if (fd !== undefined) closeSync(fd); }
  // Publish a complete closed regular file exclusively; polling never accepts a partial write.
  linkSync(staging, path); unlinkSync(staging);
  return sha(bytes);
}
export function readRecord(channel, kind) {
  if (!Object.hasOwn(FIELDS, kind)) throw new Error('Unknown control filename');
  const path = join(channel.root, `${kind}.json`);
  let fd;
  try {
    let before;
    try { before = lstatSync(path); } catch (error) { if (error?.code === 'ENOENT') return undefined; throw error; }
    if (!before.isFile() || before.isSymbolicLink() || before.size > CAP || normalized(realpathSync(path)) !== normalized(path)) throw new Error('Unsafe control record');
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.dev !== before.dev || stat.ino !== before.ino || stat.size !== before.size) throw new Error('Control record changed during open');
    const bytes = Buffer.alloc(CAP + 1);
    const count = readSync(fd, bytes, 0, bytes.length, 0);
    if (count !== stat.size || count === 0 || count > CAP || bytes[count - 1] !== 10) throw new Error('Incomplete or oversized control record');
    const data = bytes.subarray(0, count), record = JSON.parse(data.toString('utf8'));
    validate(channel, kind, record);
    return Object.freeze({ record: Object.freeze(record), hash: sha(data) });
  } finally { if (fd !== undefined) closeSync(fd); }
}
export function createChannel(base, source, deadline) {
  const parent = physicalDirectory(base);
  const checkout = physicalDirectory(source);
  if (inside(parent, checkout)) throw new Error('Channel base must be outside source');
  if (typeof deadline !== 'bigint') throw new Error('Invalid monotonic deadline');
  parseDeadline(deadline.toString());
  const root = channelRoot(mkdtempSync(join(parent, 'caos-reporter-')), checkout);
  const channel = { root, id: randomUUID(), setupHash: '' };
  channel.setupHash = writeRecord(channel, 'setup', { deadline: deadline.toString() });
  return Object.freeze(channel);
}
export function connectChannel(env, source) {
  const root = channelRoot(env.CAOS_DIAGNOSTIC_CHANNEL, source);
  const id = env.CAOS_DIAGNOSTIC_CHANNEL_ID, setupHash = env.CAOS_DIAGNOSTIC_SETUP_HASH;
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || typeof setupHash !== 'string' || !/^[0-9a-f]{64}$/.test(setupHash)) throw new Error('Missing channel binding');
  const channel = Object.freeze({ root, id, setupHash });
  const setup = readRecord(channel, 'setup');
  if (!setup || setup.hash !== setupHash) throw new Error('Setup bytes mismatch');
  return { channel, setup };
}
