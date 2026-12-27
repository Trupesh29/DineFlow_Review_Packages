import { execFileSync, execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';

const root = 'F:/DineFlow';
const spike = path.join(root, 'engineering/spikes/m1a');
const audit = path.join(root, 'docs/milestones/M1_FINAL_FC2_AUDIT');
const db = `dineflow_verify_m1a_${Date.now().toString(36)}`;
if (!process.env.M1A_TEST_DATABASE_URL) throw new Error('M1A_TEST_DATABASE_URL is required');
const target = new URL(process.env.M1A_TEST_DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(target.hostname) || target.port !== '5433') {
  throw new Error('M1A_TEST_DATABASE_URL must target the isolated local spike server on port 5433');
}
target.pathname = `/${db}`;
const url = target.toString();
const tempSpec = path.join(spike, 'tests/e2e-audit-temp.spec.ts');
const env = { ...process.env, DATABASE_URL: url, PORT: '3000' };
let created = false;
const children = [];
const run = (file, args, opts = {}) => file === 'pnpm'
  ? execSync([file, ...args].join(' '), { cwd: opts.cwd ?? spike, env: opts.env ?? env, stdio: 'inherit' })
  : execFileSync(file, args, { cwd: opts.cwd ?? spike, env: opts.env ?? env, stdio: 'inherit' });
const wait = async (url) => {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout waiting for ${url}`);
};
const launch = (args, cwd) => {
  const p = spawn('node', args, { cwd, env, stdio: 'ignore' });
  children.push(p);
  return p;
};
try {
  mkdirSync(path.join(audit, 'screenshots'), { recursive: true });
  const original = readFileSync(path.join(spike, 'tests/e2e.spec.ts'), 'utf8');
  const screenshotDir = `${audit.replaceAll('\\', '/')}/screenshots`;
  writeFileSync(tempSpec, original
    .replace('docs/screenshots/guest-e2e.png', `${screenshotDir}/m1a-guest-e2e.png`)
    .replace('docs/screenshots/ops-e2e.png', `${screenshotDir}/m1a-ops-e2e.png`));
  run('docker', ['exec', 'dineflow-m1a-postgres', 'psql', '-U', 'dineflow_spike', '-d', 'postgres', '-c', `CREATE DATABASE ${db};`]);
  created = true;
  run('pnpm', ['build']);
  run('pnpm', ['--filter', '@dineflow/api-test', 'exec', 'prisma', 'migrate', 'deploy']);
  const api = launch(['apps/api-test/dist/main.js'], spike);
  launch([path.join(spike, 'apps/guest-test/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], path.join(spike, 'apps/guest-test'));
  launch([path.join(spike, 'apps/operations-test/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], path.join(spike, 'apps/operations-test'));
  await wait('http://127.0.0.1:3000/api/v1/health/ready');
  await wait('http://127.0.0.1:5175/guest/');
  await wait('http://127.0.0.1:5174/ops/');
  run('pnpm', ['exec', 'playwright', 'test', 'tests/e2e-audit-temp.spec.ts', '--workers=1']);
  const before = await (await fetch('http://127.0.0.1:3000/api/v1/test-records')).json();
  if (before.length < 2) throw new Error('Expected two persisted E2E records');
  api.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 1000));
  launch(['apps/api-test/dist/main.js'], spike);
  await wait('http://127.0.0.1:3000/api/v1/health/ready');
  const after = await (await fetch('http://127.0.0.1:3000/api/v1/test-records')).json();
  if (!before.every((x) => after.some((y) => y.id === x.id))) throw new Error('Records missing after API restart');
  console.log(`M1A E2E and restart persistence passed on ${db}`);
} finally {
  for (const p of children) if (p.exitCode === null) p.kill('SIGTERM');
  if (existsSync(tempSpec)) unlinkSync(tempSpec);
  if (created) run('docker', ['exec', 'dineflow-m1a-postgres', 'psql', '-U', 'dineflow_spike', '-d', 'postgres', '-c', `DROP DATABASE IF EXISTS ${db} WITH (FORCE);`]);
}
