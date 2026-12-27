import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '../../..');
const evidence = import.meta.dirname;
const suffix = randomBytes(3).toString('hex');
const db = `dineflow_verify_m2b_web_${suffix}`;
const container = `dineflow-m2b-audit-nginx-${suffix}`;
const url = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${db}?schema=public`;
const env = { ...process.env, DATABASE_URL: url, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: 'DineFlowDemo!2026' };
const children = [];
let created = false;
const run = (file, args, options = {}) => {
  const executable = file === 'pnpm' && process.platform === 'win32' ? 'cmd.exe' : file;
  const actualArgs = executable === 'cmd.exe' ? ['/d', '/s', '/c', `pnpm ${args.join(' ')}`] : args;
  return execFileSync(executable, actualArgs, { cwd: root, env, stdio: 'inherit', ...options });
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  mkdirSync(path.join(evidence, 'screenshots'), { recursive: true });
  run('docker', ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', `CREATE DATABASE ${db}`]);
  created = true;
  run('pnpm', ['--filter', '@dineflow/api', 'prisma:migrate:deploy']);
  run('pnpm', ['--filter', '@dineflow/api', 'prisma:seed']);
  const ip = execFileSync('docker', ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"], { encoding: 'utf8' }).trim();
  const conf = readFileSync(path.join(root, 'infrastructure/verification/nginx-http.conf.template'), 'utf8').replaceAll('__API_UPSTREAM__', `${ip}:3000`);
  const confPath = path.join(evidence, 'nginx-http.conf');
  writeFileSync(confPath, conf);
  children.push(spawn('node', ['apps/api/dist/main.js'], { cwd: root, env: { ...env, HOST: '0.0.0.0', PORT: '3000', NODE_ENV: 'development', CORS_ORIGINS: 'http://127.0.0.1:8080', TRUST_PROXY: `loopback,${ip}` }, stdio: 'inherit' }));
  children.push(spawn('docker', ['run', '--rm', '--name', container, '-p', '127.0.0.1:8080:80', '-v', `${confPath}:/etc/nginx/conf.d/default.conf:ro`, '-v', `${path.join(root, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`, '-v', `${path.join(root, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`, 'nginx:alpine'], { stdio: 'inherit' }));
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch('http://127.0.0.1:8080/api/v1/health/ready');
      if (res.ok) { ready = true; break; }
    } catch {}
    await wait(500);
  }
  if (!ready) throw new Error('HTTP stack did not become ready');
  run('pnpm', ['exec', 'playwright', 'test', 'tests/e2e/m2b-sessions-guest.spec.ts', 'tests/e2e/m2a-owner-config.spec.ts', '--workers=1'], { env: { ...env, E2E_ORIGIN: 'http://127.0.0.1:8080', DINEFLOW_SCREENSHOT_DIR: path.join(evidence, 'screenshots') } });
  console.log('BROWSER_EXIT=0');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  for (const child of children.reverse()) child.kill('SIGTERM');
  if (children.length > 0) {
    try { run('docker', ['rm', '-f', container]); } catch {}
  }
  if (created) {
    try { run('docker', ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', `DROP DATABASE ${db} WITH (FORCE)`]); }
    catch { process.exitCode = 1; }
  }
}
