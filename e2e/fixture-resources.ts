import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

const PREFIX = '/katex/dist/';
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;
const DIST = new URL('../node_modules/katex/dist/', import.meta.url);
const FONT_NAME = /^fonts\/KaTeX_[A-Za-z0-9_-]+\.(woff2|woff|ttf)$/;

type AssetReader = (relative: string) => Promise<Uint8Array>;
export interface FixtureResourceInfo {
  readonly path: string;
  readonly type: string;
  readonly bytes: number;
  readonly sha256: string;
}
export interface FixtureResources {
  readonly payloadBytes: number;
  readonly resources: readonly FixtureResourceInfo[];
  /** Handle only the reserved namespace; caller-specific assets retain their routes. */
  serve: (request: IncomingMessage, response: ServerResponse) => boolean;
}

function pathInfo(raw = '/') {
  if (!raw.startsWith('/') || raw.startsWith('//') || /%(?![0-9a-f]{2})/i.test(raw)) return null;
  const rawPath = raw.split('?', 1)[0];
  try {
    const decoded = decodeURIComponent(rawPath);
    if (decoded.includes('\\') || /[\u0000-\u001f\u007f]/.test(decoded)) return null;
    if (decoded.split('/').some(segment => segment === '.' || segment === '..')) return null;
    const parsed = new URL(raw, 'http://fixture.invalid');
    if (parsed.origin !== 'http://fixture.invalid') return null;
    return { path: parsed.pathname, decoded };
  } catch { return null; }
}

export function fixtureNotFound(response: ServerResponse) {
  response.statusCode = 404;
  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.end('Fixture resource not found\n');
}

export function rejectFixtureMethod(request: IncomingMessage, response: ServerResponse) {
  if (request.method === 'GET' || request.method === 'HEAD') return false;
  response.statusCode = 405;
  response.setHeader('Allow', 'GET, HEAD');
  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.end('Fixture method not supported\n');
  return true;
}

/** A navigation fallback must never impersonate a missing stylesheet/font/script. */
export function fixtureNavigation(request: IncomingMessage) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const info = pathInfo(request.url);
  if (!info || info.decoded.startsWith(PREFIX) || info.decoded === '/katex/dist') return false;
  const last = info.decoded.slice(info.decoded.lastIndexOf('/') + 1);
  if (last.includes('.')) return false;
  const destination = request.headers['sec-fetch-dest'];
  const accept = request.headers.accept ?? '';
  return destination === 'document' || destination === 'iframe' || /(?:^|,)\s*text\/html(?:\s*;[^,]*)?(?:,|$)/i.test(accept);
}

function fontType(relative: string) {
  if (relative.endsWith('.woff2')) return 'font/woff2';
  if (relative.endsWith('.woff')) return 'font/woff';
  return 'font/ttf';
}

function validFont(relative: string, bytes: Buffer) {
  if (relative.endsWith('.woff2')) return bytes.subarray(0, 4).toString('ascii') === 'wOF2';
  if (relative.endsWith('.woff')) return bytes.subarray(0, 4).toString('ascii') === 'wOFF';
  return bytes.length >= 4 && bytes.readUInt32BE(0) === 0x00010000;
}

/** Test injection supplies trusted package inputs, never paths derived from a request. */
export async function loadFixtureResources(readAsset: AssetReader = relative => readFile(new URL(relative, DIST))): Promise<FixtureResources> {
  const css = Buffer.from(await readAsset('katex.min.css'));
  if (!css.length || css.length > MAX_PAYLOAD_BYTES) throw new Error('KaTeX CSS payload is missing or exceeds the fixture budget');
  const references = [...css.toString('utf8').matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/g)]
    .map(match => match[1] ?? match[2] ?? match[3]);
  if (!references.length || references.some(relative => !FONT_NAME.test(relative))) {
    throw new Error('KaTeX CSS must reference only declared local font basenames');
  }
  const buffers = new Map<string, { body: Buffer; info: FixtureResourceInfo }>();
  let payloadBytes = 0;
  const put = (relative: string, body: Buffer, type: string) => {
    payloadBytes += body.length;
    if (payloadBytes > MAX_PAYLOAD_BYTES) throw new Error('KaTeX fixture payload exceeds the 2 MiB budget');
    const info = Object.freeze({ path: PREFIX + relative, type, bytes: body.length,
      sha256: createHash('sha256').update(body).digest('hex') });
    buffers.set(info.path, { body, info });
  };
  put('katex.min.css', css, 'text/css; charset=utf-8');
  for (const relative of [...new Set(references)].sort()) {
    const body = Buffer.from(await readAsset(relative));
    if (!validFont(relative, body)) throw new Error(`Required KaTeX font has invalid bytes: ${relative}`);
    put(relative, body, fontType(relative));
  }
  const resources = Object.freeze([...buffers.values()].map(value => value.info));
  return Object.freeze({
    payloadBytes, resources,
    serve(request: IncomingMessage, response: ServerResponse) {
      const info = pathInfo(request.url);
      if (!info) { fixtureNotFound(response); return true; }
      const reserved = info.decoded.startsWith(PREFIX) || info.decoded === '/katex/dist';
      if (!reserved) return false;
      if (rejectFixtureMethod(request, response)) return true;
      const resource = info.path === info.decoded ? buffers.get(info.path) : undefined;
      if (!resource) { fixtureNotFound(response); return true; }
      response.statusCode = 200;
      response.setHeader('Content-Type', resource.info.type);
      response.setHeader('Content-Length', resource.info.bytes);
      response.end(request.method === 'HEAD' ? undefined : resource.body);
      return true;
    },
  });
}

let defaultResources: Promise<FixtureResources> | undefined;
export function fixtureResources() {
  return defaultResources ??= loadFixtureResources();
}
