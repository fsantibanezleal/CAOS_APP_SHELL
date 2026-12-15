import type { ArtifactResult } from './artifacts.mjs';
import type { CaptureManifestReference, CaptureRecord } from './captures.mjs';
export interface GateDefaults {
  sizes: string;
  themes: string;
  langs: string;
  workbench: string;
  appRoute: string;
  idleMs: number;
  settleMs: number;
  textFloor: number;
  instrumentMin: number;
  stageFillMin: number;
  stageFloor: number;
  viewportMinWidth: number;
  out: string;
  maxShots: number;
  wideFont: boolean;
  wideFontSizes: string;
  requireFocus: boolean;
  requireShowcase: boolean;
}
export const DEFAULTS: GateDefaults;
export const G21_P05_INTERVAL_MS: number;
export type RunGateOptions = Partial<GateDefaults> & {
  expectBrand: string;
  basePath?: string;
  routes?: string;
  caseSample?: string;
  singleCase?: boolean;
  spaFallback?: boolean;
} & ({ url: string; serve?: string } | { serve: string; url?: string });
export interface GateFailure { check: string; route: string; mode: string; trail: string; message: string }
export interface GateWaiver { route: string; lang: string; floor: string; reason: string; valid: boolean }
export interface GateMinimum { value: number; route: string; mode: string; trail: string }
export interface GateReport {
  ok: boolean;
  base: string;
  expectBrand: string;
  sizes: string;
  themes: string;
  langs: string;
  wideFontSizes: string;
  states: number;
  minima: { drawnShare: GateMinimum | null; stageFill: GateMinimum | null };
  waivers: GateWaiver[];
  /** Traversal observations have no separately validated public data schema. */
  docWalks: unknown[];
  storyContexts: { mode: string; routes: number }[];
  checks: Record<string, number>;
  captures: number;
  captureManifest: CaptureManifestReference;
  failures: GateFailure[];
  artifactChecks: ({ path: string } & ArtifactResult)[];
}
export function runGate(options: RunGateOptions): Promise<GateReport>;
export type CaptureIndexReport = Pick<GateReport, 'ok' | 'base' | 'expectBrand' | 'states' | 'failures'> & Partial<Pick<GateReport, 'waivers' | 'captureManifest'>>;
export function captureIndex(report: CaptureIndexReport, captures: readonly string[], records?: readonly CaptureRecord[]): string;
