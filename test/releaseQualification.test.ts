import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const guard = join(root, 'scripts/check_ci_budget.py');
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

// These tiny authored workflows measure the real policy guard's behavior. They
// execute no workflow, browser, training job or simulated release qualification.
test('adversarial: workflow timeout ceiling refuses unsupported values', { timeout: 120_000 }, async (t) => {
  const configured = process.env.CAOS_TEMP_ROOT ?? process.env.RUNNER_TEMP;
  assert.ok(configured && isAbsolute(configured), 'setup requires an explicit external scratch root');
  const scratch = realpathSync(configured);
  const rel = relative(realpathSync(root), scratch);
  assert.ok(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), 'scratch must be outside the repository');
  const out = mkdtempSync(join(scratch, 'shell-ci-budget-'));
  const before = hash(guard);
  const cases: Array<{ id: string; value?: string; style?: string; exit: number }> = [
    { id: 'one-minute', value: '1', exit: 0 },
    { id: 'thirty-minutes', value: '30', exit: 0 },
    { id: 'missing-timeout', exit: 1 },
    { id: 'zero-minutes', value: '0', exit: 1 },
    { id: 'thirty-one-minutes', value: '31', exit: 1 },
    { id: 'seventy-five-minutes', value: '75', exit: 1 },
    { id: 'fractional-minutes', value: '1.5', exit: 1 },
    { id: 'quoted-number', value: '"30"', exit: 1 },
    { id: 'expression', value: '${{ 30 }}', exit: 1 },
    { id: 'not-a-number', value: 'NaN', exit: 1 },
    { id: 'timeout-comment', value: '30 # literal limit', exit: 0 },
    { id: 'duplicate-timeout', value: '30\n    timeout-minutes: 30', exit: 1 },
    { id: 'commented-job-positive', value: '30', style: 'commented', exit: 0 },
    { id: 'commented-job-over-limit', value: '75', style: 'commented', exit: 1 },
    { id: 'inline-job-over-limit', value: '75', style: 'inline-job', exit: 1 },
    { id: 'inline-jobs-over-limit', value: '75', style: 'inline-jobs', exit: 1 },
    { id: 'quoted-job-over-limit', value: '75', style: 'quoted', exit: 1 },
    { id: 'duplicate-job', value: '30', style: 'duplicate', exit: 1 },
    { id: 'unbounded-local-reusable', style: 'reusable-local', exit: 1 },
    { id: 'unbounded-remote-reusable', style: 'reusable-remote', exit: 1 },
    { id: 'caller-timeout-does-not-bound-reusable', value: '30', style: 'reusable-local', exit: 1 },
  ];
  try {
    for (const item of cases) await t.test(item.id, () => {
      const fixture = join(out, item.id);
      const workflows = join(fixture, '.github/workflows');
      mkdirSync(workflows, { recursive: true });
      const timeout = item.value === undefined ? '' : `    timeout-minutes: ${item.value}\n`;
      const job = '    runs-on: ubuntu-latest\n' + timeout + '    steps:\n      - run: echo checked\n';
      let jobs = 'jobs:\n  check:\n' + job;
      if (item.style === 'commented') jobs = 'jobs:\n  check: # actual job\n' + job;
      if (item.style === 'quoted') jobs = 'jobs:\n  "check":\n' + job;
      if (item.style === 'duplicate') jobs += '  check:\n' + job;
      if (item.style === 'inline-job') jobs = `jobs:\n  check: {runs-on: ubuntu-latest, timeout-minutes: ${item.value}, steps: [{run: echo checked}]}\n`;
      if (item.style === 'inline-jobs') jobs = `jobs: {check: {runs-on: ubuntu-latest, timeout-minutes: ${item.value}, steps: [{run: echo checked}]}}\n`;
      if (item.style === 'reusable-local' || item.style === 'reusable-remote') {
        const target = item.style === 'reusable-local' ? './.github/workflows/uninspected.yml' : 'someone/workflows/.github/workflows/uninspected.yml@main';
        jobs = 'jobs:\n  check:\n    uses: ' + target + '\n' + timeout;
      }
      const yaml = 'name: Authored budget fixture\non:\n  push:\n    branches: [main, develop]\n'
        + 'concurrency:\n  group: authored-fixture\n  cancel-in-progress: true\n' + jobs;
      writeFileSync(join(workflows, 'ci.yml'), yaml);
      const child = spawnSync(process.env.CAOS_CI_BUDGET_PYTHON ?? 'python', ['-B', guard, fixture], {
        encoding: 'utf8', timeout: 10_000, maxBuffer: 1024 * 1024,
        cwd: root, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
      writeFileSync(join(fixture, 'guard.stdout.log'), child.stdout ?? '');
      writeFileSync(join(fixture, 'guard.stderr.log'), child.stderr ?? '');
      writeFileSync(join(fixture, 'outcome.json'), JSON.stringify({
        scope: 'Authored workflow policy fixture only; no workflow execution',
        id: item.id, expected_exit: item.exit, actual_exit: child.status,
        signal: child.signal, launch_error: child.error?.message ?? null, source_sha256: before,
      }, null, 2) + '\n');
      assert.equal(child.error, undefined, 'setup: actual Python guard must launch and settle');
      assert.equal(child.signal, null, 'setup: actual Python guard must not time out or be signalled');
      assert.equal(child.stderr, '', 'setup: syntax/import errors are not intended policy refusals');
      assert.equal(child.status, item.exit, `actual timeout policy for ${item.id}: ${child.stdout}`);
      if (item.exit === 0) assert.match(child.stdout, /^ci budget: OK\s*$/);
      else assert.match(child.stdout, /timeout-minutes/, 'the actual refusal must concern the timeout policy');
    });
  } finally {
    assert.equal(hash(guard), before, 'the tests must not edit the production guard');
  }
});
