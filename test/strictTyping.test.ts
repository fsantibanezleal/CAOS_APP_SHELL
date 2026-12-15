import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDirectories = ['src', 'test', 'e2e', 'gate', 'bin', 'scripts', 'docs'];
const rootFiles = ['package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.tests.json', 'tsup.config.ts', 'styles.css', 'chart.css', 'VERSION', 'reserved-classes.json', 'README.md', 'CHANGELOG.md'];
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
async function snapshot() {
  const files: Record<string, { bytes: number; sha256: string }> = {};
  let total = 0;
  async function add(relative: string) {
    const absolute = path.join(root, relative), stat = await lstat(absolute);
    assert.equal(stat.isSymbolicLink(), false, relative);
    if (stat.isDirectory()) {
      for (const name of (await readdir(absolute)).sort()) await add(path.join(relative, name));
    } else {
      assert.equal(stat.isFile(), true, relative);
      assert.ok(Object.keys(files).length < 10000, 'bounded source file count');
      assert.ok(total + stat.size <= 50 * 1024 * 1024, 'bounded source bytes');
      const bytes = await readFile(absolute); total += bytes.length;
      assert.equal(bytes.length, stat.size, relative);
      files[relative.split(path.sep).join('/')] = { bytes: bytes.length, sha256: digest(bytes) };
    }
  }
  for (const relative of [...sourceDirectories, ...rootFiles]) await add(relative);
  return files;
}

async function compile(project: string) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^(NODE_OPTIONS|NODE_PATH|NODE_V8_COVERAGE|NODE_COMPILE_CACHE|TS_NODE.*|TSX_.*)$/.test(key)) delete env[key];
  env.NODE_DISABLE_COMPILE_CACHE = '1';
  return new Promise<{ code: number | null; signal: NodeJS.Signals | null; stdout: Buffer; stderr: Buffer; complete: boolean; errors: string[] }>((resolve) => {
    const chunks: Buffer[] = [], errors: string[] = [], stderr: Buffer[] = [];
    let total = 0, code: number | null = null, signal: NodeJS.Signals | null = null;
    let exited = false, closed = false, outEnded = false, errEnded = false, settled = false, killed = false;
    let secondary: ReturnType<typeof setTimeout> | undefined;
    const child = spawn(process.execPath, [path.join(root, 'node_modules/typescript/lib/tsc.js'), '--project', project, '--pretty', 'false', '--listFiles'], { cwd: root, env, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    function finish(forced = false) {
      if (settled) return;
      if (!forced && !(exited && closed && outEnded && errEnded)) return;
      settled = true; clearTimeout(primary); clearTimeout(ceiling); if (secondary) clearTimeout(secondary);
      if (forced) {
        errors.push('incomplete capture'); child.stdout.destroy(); child.stderr.destroy();
        // Detach only this owned handle; direct and descendant termination remain unknown.
        try { child.unref(); } catch { errors.push('child detach request failed'); }
      }
      resolve({ code, signal, stdout: Buffer.concat(chunks), stderr: Buffer.concat(stderr), complete: !forced && exited && closed && outEnded && errEnded, errors });
    }
    function terminate(reason: string) {
      errors.push(reason);
      if (!killed) { killed = true; try { child.kill(); } catch { errors.push('termination request failed'); } }
      if (!secondary) secondary = setTimeout(() => finish(true), 2000);
    }
    function accept(chunk: Buffer, destination: Buffer[]) {
      if (settled) return;
      total += chunk.length;
      if (total > 2 * 1024 * 1024) { terminate('compiler output exceeds 2MiB'); return; }
      destination.push(chunk);
    }
    const primary = setTimeout(() => terminate('compiler primary timeout'), 120000);
    const ceiling = setTimeout(() => { terminate('compiler administrative deadline'); finish(true); }, 122000);
    child.stdout.on('data', (chunk: Buffer) => accept(chunk, chunks));
    child.stderr.on('data', (chunk: Buffer) => accept(chunk, stderr));
    child.stdout.on('end', () => { outEnded = true; finish(); });
    child.stderr.on('end', () => { errEnded = true; finish(); });
    child.stdout.on('error', () => terminate('stdout capture error'));
    child.stderr.on('error', () => terminate('stderr capture error'));
    child.on('error', () => terminate('compiler spawn error'));
    child.on('exit', (status, reason) => { code = status; signal = reason; exited = true; clearTimeout(primary); if (!secondary) secondary = setTimeout(() => finish(true), 2000); finish(); });
    child.on('close', () => { closed = true; finish(); });
  });
}

test('SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation', { timeout: 180000 }, async () => {
  const library = JSON.parse(await readFile(path.join(root, 'tsconfig.json'), 'utf8'));
  const project = JSON.parse(await readFile(path.join(root, 'tsconfig.tests.json'), 'utf8'));
  for (const flag of ['strict', 'noUnusedLocals', 'noUnusedParameters', 'noEmit']) assert.equal(library.compilerOptions[flag], true, flag);
  assert.deepEqual(project, { extends: './tsconfig.json', include: ['src/**/*', 'test/**/*', 'e2e/**/*'], files: ['test/docFloors.test.ts', 'test/docFloors.test.tsx'], compilerOptions: { types: ['node', 'react', 'react-dom'], allowImportingTsExtensions: true } });
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['check:tests'], 'tsc --project tsconfig.tests.json --pretty false');
  assert.equal(pkg.scripts.test, 'node --import tsx --test "test/**/*.test.ts" "test/**/*.test.tsx" "test/**/*.test.mjs"');
  const locked = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'));
  const installed = JSON.parse(await readFile(path.join(root, 'node_modules/typescript/package.json'), 'utf8'));
  assert.equal(installed.version, locked.packages['node_modules/typescript'].version);
  const negative = await readFile(path.join(root, 'test/types/gate-contracts.types.ts'), 'utf8');
  assert.equal((negative.match(/@ts-expect-error/g) ?? []).length, 20);
  assert.doesNotMatch(negative, /@ts-ignore|@ts-nocheck/);
  assert.match(negative, /unvalidated: unknown/);
  assert.match(negative, /const requiredStateKey: string = selected.stateKey/);
  const before = await snapshot();
  const result = await compile(path.join(root, 'tsconfig.tests.json'));
  assert.deepEqual(await snapshot(), before, 'compiler must not mutate source');
  assert.deepEqual(result.errors, [], 'no forced or incomplete capture');
  assert.equal(result.complete, true, 'natural exit, close and both stream ends');
  assert.equal(result.signal, null);
  assert.equal(result.code, 0, result.stdout.toString('utf8').slice(0, 4096));
  assert.equal(result.stderr.length, 0);
  const normalize = (name: string) => path.resolve(name).split(path.sep).join('/');
  const included = new Set(result.stdout.toString('utf8').split(/\r?\n/).filter(Boolean).map(normalize));
  for (const name of Object.keys(before).filter(name => /^(src|test|e2e)\//.test(name) && /\.(ts|tsx|mts)$/.test(name))) assert.ok(included.has(normalize(path.join(root, name))), 'missing compiler input: ' + name);
});
