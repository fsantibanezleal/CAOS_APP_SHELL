import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
test('candidate packaging stdlib tests enforce safe deterministic local payloads',()=>{
 const external=process.env.CAOS_TEMP_ROOT||process.env.RUNNER_TEMP;
 assert.ok(external,'Set CAOS_TEMP_ROOT to an external test data directory (CI may use RUNNER_TEMP).');
 const run=spawnSync(process.env.PYTHON||'python',['-I','-B','test/test_pack_candidate.py'],{encoding:'utf8',env:{...process.env,CAOS_TEMP_ROOT:external}});
 assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
});
