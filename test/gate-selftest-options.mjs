import { existsSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

/** A scheduling cap cannot remove tests or silently become zero/NaN. */
export function gateTestConcurrency(value) {
  if (value === undefined) return undefined;
  if (!/^[1-4]$/.test(value)) throw new Error('CAOS_GATE_TEST_CONCURRENCY must be an integer from1 to4');
  return Number(value);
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
