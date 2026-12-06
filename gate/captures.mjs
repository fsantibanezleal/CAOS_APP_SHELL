// Required browser evidence: append-only attempts, exclusive PNGs and a verified completion reference.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { constants as bufferLimits } from 'node:buffer';
import { inflateSync } from 'node:zlib';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const json = (value) => JSON.stringify(value);
const line = (value) => `${json(value)}\n`;
const slug = (value) => String(value).replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '').slice(0, 42) || 'landing';
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = Array.from({ length: 256 }, (_, initial) => {
  let c = initial;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Bounded native8-bit RGB/RGBA PNG admission, not a general image decoder. */
function requirePng(bytes, viewport) {
  if (!viewport || !Number.isSafeInteger(viewport.width) || !Number.isSafeInteger(viewport.height) || viewport.width <= 0 || viewport.height <= 0) throw new Error('Screenshot needs positive safe-integer observed viewport dimensions');
  if (!Buffer.isBuffer(bytes) || bytes.length < 57 || !bytes.subarray(0, 8).equals(PNG)) throw new Error('Screenshot did not return PNG bytes');
  let offset = 8, header = false, data = false, dataClosed = false, end = false, palette = false, stride = 0, expectedLength = 0;
  const idat = [];
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw new Error('Truncated screenshot PNG chunk');
    const length = bytes.readUInt32BE(offset), next = offset + length + 12;
    if (next > bytes.length) throw new Error('Screenshot PNG chunk exceeds its bytes');
    const kind = bytes.toString('latin1', offset + 4, offset + 8);
    if (!/^[A-Za-z]{4}$/.test(kind) || !/[A-Z]/.test(kind[2])) throw new Error('Invalid screenshot PNG chunk name/reserved bit');
    if (crc32(bytes.subarray(offset + 4, next - 4)) !== bytes.readUInt32BE(next - 4)) throw new Error('Screenshot PNG checksum differs');
    if (!header && (kind !== 'IHDR' || length !== 13 || !bytes.readUInt32BE(offset + 8) || !bytes.readUInt32BE(offset + 12))) throw new Error('Screenshot PNG has no valid first IHDR');
    if (kind === 'IHDR') {
      if (header) throw new Error('Repeated screenshot PNG header');
      const width = bytes.readUInt32BE(offset + 8), height = bytes.readUInt32BE(offset + 12);
      const depth = bytes[offset + 16], color = bytes[offset + 17];
      if (width !== viewport.width || height !== viewport.height) throw new Error('Screenshot PNG pixel dimensions differ from the observed CSS viewport');
      if (depth !== 8 || ![2, 6].includes(color) || bytes[offset + 18] !== 0 || bytes[offset + 19] !== 0 || bytes[offset + 20] !== 0) throw new Error('Screenshot PNG is outside the native8-bit RGB/RGBA noninterlaced contract');
      stride = width * (color === 6 ? 4 : 3) + 1;
      expectedLength = stride * height;
      if (!Number.isSafeInteger(stride) || !Number.isSafeInteger(expectedLength) || expectedLength <= 0 || expectedLength > bufferLimits.MAX_LENGTH) throw new Error('Screenshot scanline length exceeds the numeric/Buffer domain');
      header = true;
    }
    if (kind === 'PLTE') {
      if (palette || data || length < 3 || length > 768 || length % 3 !== 0) throw new Error('Invalid screenshot PNG palette order/length');
      palette = true;
    }
    if (kind === 'IDAT') {
      if (dataClosed) throw new Error('Screenshot PNG IDAT chunks are not contiguous');
      data = true; idat.push(bytes.subarray(offset + 8, next - 4));
    } else if (data) dataClosed = true;
    if (/[A-Z]/.test(kind[0]) && !['IHDR', 'PLTE', 'IDAT', 'IEND'].includes(kind)) throw new Error('Unsupported critical screenshot PNG chunk');
    if (kind === 'IEND') {
      if (length !== 0 || next !== bytes.length || !data) throw new Error('Screenshot PNG has no complete final IEND');
      end = true;
    }
    offset = next;
  }
  if (!header || !data || !end) throw new Error('Incomplete screenshot PNG');
  const compressed = Buffer.concat(idat);
  // The cap is the observed native viewport's exact scanline length, not the
  // PNG's arbitrary declared dimensions. Buffer validity is not host reservation.
  const decoded = inflateSync(compressed, { info: true, maxOutputLength: expectedLength });
  if (!decoded || !Buffer.isBuffer(decoded.buffer) || !decoded.engine || !Number.isSafeInteger(decoded.engine.bytesWritten) || decoded.engine.bytesWritten !== compressed.length || decoded.buffer.length !== expectedLength) throw new Error('Screenshot PNG compressed/scanline length differs or has trailing data');
  for (let row = 0; row < viewport.height; row++) if (decoded.buffer[row * stride] > 4) throw new Error('Invalid screenshot PNG scanline filter');
  return { width: viewport.width, height: viewport.height };
}

export class CaptureEvidenceError extends Error {
  constructor(message, cause) { super(message, { cause }); this.name = 'CaptureEvidenceError'; }
}

/** Reserve a fresh output before any browser/server is opened; never remove prior evidence. */
export function createCaptureRecorder({ out, maxFailureCaptures = 40, onFailure }) {
  if (!Number.isSafeInteger(maxFailureCaptures) || maxFailureCaptures < 0) throw new CaptureEvidenceError('Invalid failure-capture cap');
  const shots = join(out, 'shots'), manifest = join(out, 'captures.jsonl');
  if (['captures.jsonl', 'gate-report.json', 'gate-report.json.tmp', 'index.html'].some((name) => existsSync(join(out, name))) || (existsSync(shots) && readdirSync(shots).length)) {
    throw new CaptureEvidenceError('Capture output contains prior evidence; use a fresh --out directory');
  }
  mkdirSync(shots, { recursive: true });
  writeFileSync(manifest, '', { flag: 'wx' });
  const events = [], records = [];
  let sequence = 0, failureCaptures = 0, closed = false;
  const append = (event) => {
    try { appendFileSync(manifest, line(event)); } catch (error) { throw new CaptureEvidenceError('Cannot append required capture evidence', error); }
    events.push(event);
  };
  const errorMessage = (error) => error instanceof Error ? error.message : String(error);
  return {
    async capture({ requested, observe, screenshot, failure = false }) {
      if (closed) throw new CaptureEvidenceError('Capture recorder is already finalized');
      const id = ++sequence;
      // Clone now: later caller mutations cannot rewrite the requested state in memory.
      const descriptor = JSON.parse(json(requested));
      append({ schema_version: '1.0.0', event: 'started', id, requested: descriptor });
      if (failure && failureCaptures >= maxFailureCaptures) {
        const record = { schema_version: '1.0.0', event: 'finished', id, status: 'skipped', requested: descriptor, before: null, after: null, image: null, error: 'Extra failure-capture cap reached' };
        append(record); records.push(record); return record;
      }
      if (failure) failureCaptures++;
      let before = null, after = null, image = null, problem = null;
      const started = performance.now();
      let captureMs = null, validationMs = null, writeMs = null;
      try {
        before = await observe();
        const bytes = await screenshot();
        captureMs = performance.now() - started;
        after = await observe();
        const validationStarted = performance.now();
        let dimensions;
        try { dimensions = requirePng(bytes, before); }
        finally { validationMs = performance.now() - validationStarted; }
        const name = `${failure ? 'fail_' : ''}${slug(descriptor.route)}_${String(id).padStart(6, '0')}_${slug(descriptor.kind)}_${descriptor.width}x${descriptor.height}_${slug(descriptor.theme)}_${slug(descriptor.lang)}${descriptor.wide_font ? '_wide' : ''}.png`;
        const writeStarted = performance.now();
        writeFileSync(join(shots, name), bytes, { flag: 'wx' });
        image = { path: `shots/${name}`, bytes: bytes.length, sha256: sha(bytes), ...dimensions };
        writeMs = performance.now() - writeStarted;
        if (json(before) !== json(after)) throw new Error('Actual browser identity changed during the screenshot; both observations and the image are retained');
      } catch (error) {
        problem = errorMessage(error);
      }
      const record = { schema_version: '1.0.0', event: 'finished', id, status: problem === null ? 'succeeded' : 'failed', requested: descriptor, before, after, image, error: problem, capture_ms: captureMs, validation_ms: validationMs, write_hash_ms: writeMs };
      append(record); records.push(record);
      if (problem !== null) onFailure(descriptor, problem);
      return record;
    },
    finalize() {
      if (closed) throw new CaptureEvidenceError('Capture recorder cannot be finalized twice');
      closed = true;
      const started = performance.now();
      let complete = true;
      try {
        const expected = events.map(line).join('');
        if (readFileSync(manifest, 'utf8') !== expected) throw new Error('Capture manifest bytes differ from the append-only event history');
        const parsed = expected.trim() ? expected.trimEnd().split('\n').map((value) => JSON.parse(value)) : [];
        if (parsed.length !== sequence * 2 || records.length !== sequence) throw new Error('Capture attempts do not all have one terminal record');
        for (let i = 0; i < sequence; i++) {
          if (parsed[2 * i].event !== 'started' || parsed[2 * i + 1].event !== 'finished' || parsed[2 * i].id !== i + 1 || parsed[2 * i + 1].id !== i + 1) throw new Error('Capture attempt order or terminal identity differs');
        }
        const images = records.flatMap((record) => record.image ? [record.image] : []);
        const names = images.map((image) => image.path.slice('shots/'.length));
        if (new Set(names).size !== names.length || json(readdirSync(shots).sort()) !== json([...names].sort())) throw new Error('Capture folder has missing, duplicate or unclaimed files');
        for (const image of images) {
          const bytes = readFileSync(join(out, image.path));
          if (bytes.length !== image.bytes || sha(bytes) !== image.sha256) throw new Error(`Retained screenshot bytes differ: ${image.path}`);
        }
      } catch (error) {
        complete = false;
        onFailure({ route: '', mode: 'capture verification', trail: '' }, errorMessage(error));
      }
      const counts = { attempted: sequence, succeeded: records.filter((r) => r.status === 'succeeded').length, failed: records.filter((r) => r.status === 'failed').length, skipped: records.filter((r) => r.status === 'skipped').length, images: records.filter((r) => r.image !== null).length };
      if (complete) append({ schema_version: '1.0.0', event: 'verified', ...counts });
      const bytes = readFileSync(manifest);
      return { reference: { schema_version: '1.0.0', path: 'captures.jsonl', bytes: bytes.length, sha256: sha(bytes), complete, ...counts, verification_ms: performance.now() - started }, records };
    },
  };
}

/** The report is the last completion marker; a failed index/report write cannot leave ok:true. */
export function writeCaptureCompletion(out, report, html) {
  const temporary = join(out, 'gate-report.json.tmp'), final = join(out, 'gate-report.json');
  if (existsSync(final) || existsSync(temporary)) throw new CaptureEvidenceError('Completion destination is not fresh');
  writeFileSync(join(out, 'index.html'), html, { flag: 'wx' });
  writeFileSync(temporary, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
  renameSync(temporary, final);
}
