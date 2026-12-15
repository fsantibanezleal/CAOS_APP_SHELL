import type { Buffer } from 'node:buffer';
export interface CaptureRequested {
  kind: string;
  route: string;
  width: number;
  height: number;
  theme: string;
  lang: string;
  mode?: string;
  trail?: string;
  wide_font?: boolean;
  subject?: unknown;
}
/** Extra observed metadata is serialized, not semantically validated by the recorder. */
export interface CaptureIdentity {
  width: number;
  height: number;
  [key: string]: unknown;
}
export interface CaptureImage { path: string; bytes: number; sha256: string; width: number; height: number }
export interface CaptureRecord {
  schema_version: '1.0.0';
  event: 'finished';
  id: number;
  status: 'succeeded' | 'failed' | 'skipped';
  requested: CaptureRequested;
  before: CaptureIdentity | null;
  after: CaptureIdentity | null;
  image: CaptureImage | null;
  error: string | null;
  capture_ms?: number | null;
  validation_ms?: number | null;
  write_hash_ms?: number | null;
}
export interface CaptureManifestReference {
  schema_version: '1.0.0';
  path: 'captures.jsonl';
  bytes: number;
  sha256: string;
  complete: boolean;
  attempted: number;
  succeeded: number;
  failed: number;
  skipped: number;
  images: number;
  verification_ms: number;
}
export interface CaptureFailureLocation { route: string; mode?: string; trail?: string }
export class CaptureEvidenceError extends Error {
  constructor(message?: string, cause?: unknown);
}
export interface CaptureRecorder {
  capture(options: {
    requested: CaptureRequested;
    observe(): Promise<CaptureIdentity>;
    screenshot(): Promise<Buffer>;
    failure?: boolean;
  }): Promise<CaptureRecord>;
  finalize(): { reference: CaptureManifestReference; records: CaptureRecord[] };
}
export function createCaptureRecorder(options: {
  out: string;
  maxFailureCaptures?: number;
  onFailure(location: CaptureFailureLocation, message: string): void;
}): CaptureRecorder;
export function writeCaptureCompletion(out: string, report: unknown, html: string): void;
