import { existsSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

/** A scheduling cap cannot remove tests or silently become zero/NaN. */
export function gateTestConcurrency(value) {
  if (value === undefined) return undefined;
  if (!/^[1-4]$/.test(value)) throw new Error('CAOS_GATE_TEST_CONCURRENCY must be an integer from1 to4');
  return Number(value);
}

/** An explicit cap may reduce a group's existing limit, never increase it. */
export function gateTestGroupConcurrency(cap, defaultLimit) {
  if (!Number.isInteger(defaultLimit) || defaultLimit < 1 || defaultLimit > 4) {
    throw new Error('The existing gate group limit must be an integer from 1 to 4');
  }
  if (cap !== undefined && (!Number.isInteger(cap) || cap < 1 || cap > 4)) {
    throw new Error('A parsed gate scheduling cap must be an integer from 1 to 4');
  }
  return Math.min(cap ?? defaultLimit, defaultLimit);
}

/** Resolve before building any fixture; never put generated data in a repository. */
export function gateTestWorkRoot(value) {
  if (!value || !isAbsolute(value)) throw new Error('Set CAOS_TEMP_ROOT or RUNNER_TEMP to an existing absolute external directory');
  const root = realpathSync(value);
  if (!statSync(root).isDirectory()) throw new Error('The gate test temp root must be a directory');
  for (let path = root; ; path = dirname(path)) {
    if (existsSync(join(path, '.git'))) throw new Error('The gate test temp root must be outside every repository');
    if (dirname(path) === path) break;
  }
  const work = join(root, '.gate-selftest');
  if (existsSync(work) && (!statSync(work).isDirectory() || realpathSync(work) !== work)) {
    throw new Error('The gate test work directory must not be a file or redirected alias');
  }
  return work;
}
