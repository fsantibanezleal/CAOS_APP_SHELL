export const SETUP_BUDGET_NS: bigint;
export interface Channel { readonly root: string; readonly id: string; readonly setupHash: string }
export interface ControlRecord { readonly record: Readonly<Record<string, string>>; readonly hash: string }
export function parseDeadline(value: string): bigint;
export class ObservationStage {
  constructor(setupDeadline: bigint);
  readonly setupDeadline: bigint;
  readonly deadline: bigint;
  readonly started: boolean;
  begin(now: bigint, deadline: bigint): void;
}
export function writeRecord(channel: Channel, kind: string, payload: Record<string, string>): string;
export function readRecord(channel: Channel, kind: string): ControlRecord | undefined;
export function createChannel(base: string | undefined, source: string, deadline: bigint): Channel;
export function connectChannel(env: NodeJS.ProcessEnv, source: string): { channel: Channel; setup: ControlRecord };
