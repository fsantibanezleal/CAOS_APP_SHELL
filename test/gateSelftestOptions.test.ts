import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { gateTestConcurrency, gateTestWorkRoot } from './gate-selftest-options.mjs';

test('SHR-005: a scheduling cap cannot disable, skip or loosen gate assertions', () => {
  assert.equal(gateTestConcurrency(undefined), undefined, 'existing4/3 defaults are retained');
  for (const value of ['1','2','3','4']) assert.equal(gateTestConcurrency(value), Number(value));
  for (const value of ['0','5','-1','1.5','NaN','','true',' 1','1 ']) {
    assert.throws(() => gateTestConcurrency(value), /CAOS_GATE_TEST_CONCURRENCY/);
  }
});

test('SHR-005: gate fixture work refuses missing, relative and repository roots before writing', () => {
  const base = mkdtempSync(join(tmpdir(), 'gate-options-'));
  try {
    const external = join(base,'external'); mkdirSync(external);
    const repo = join(base,'repository'); mkdirSync(repo); mkdirSync(join(repo,'.git'));
    const nested = join(repo,'nested'); mkdirSync(nested);
    const worktree = join(base,'worktree'); mkdirSync(worktree); writeFileSync(join(worktree,'.git'),'gitdir: elsewhere');
    assert.equal(gateTestWorkRoot(external), join(external,'.gate-selftest'));
    assert.throws(() => gateTestWorkRoot(undefined), /absolute external/);
    assert.throws(() => gateTestWorkRoot('relative-root'), /absolute external/);
    for (const path of [repo,nested,worktree]) assert.throws(() => gateTestWorkRoot(path), /outside every repository/);
    assert.equal(gateTestWorkRoot(external), join(external,'.gate-selftest'));
    symlinkSync(repo,join(external,'.gate-selftest'),'junction');
    assert.throws(() => gateTestWorkRoot(external), /redirected alias/);
  } finally {
    // Only the exact directory mkdtemp created for this test is removed.
    assert.equal(dirname(realpathSync(base)),realpathSync(tmpdir()));
    assert.ok(basename(base).startsWith('gate-options-'));
    rmSync(base, {recursive:true,force:true});
  }
});
