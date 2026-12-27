import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalDevelopmentEnv, REPOSITORY_ROOT } from './load-local-env.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const node = process.execPath;
const services = [];
let shuttingDown = false;

function fail(message) {
  console.error(`[dev:local] ${message}`);
  process.exitCode = 1;
}

function validateDevelopmentDatabase() {
  if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test') {
    throw new Error(`pnpm dev:local requires NODE_ENV=development; received ${process.env.NODE_ENV}`);
  }
  process.env.NODE_ENV ??= 'development';
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is required. Set the Ramanam development target in the root .env.');
  let target;
  try {
    target = new URL(raw);
  } catch {
    throw new Error('DATABASE_URL is invalid; expected the local Ramanam development database.');
  }
  const hostOk = ['127.0.0.1', 'localhost', '::1'].includes(target.hostname);
  if (!hostOk || target.port !== '5434' || target.pathname !== '/dineflow_ramanam') {
    throw new Error('pnpm dev:local only starts against 127.0.0.1:5434/dineflow_ramanam.');
  }
  return target;
}

async function assertPortsAvailable(ports) {
  const conflicts = [];
  for (const port of ports) {
    const available = await new Promise((resolve) => {
      const probe = net.createServer();
      probe.once('error', () => resolve(false));
      probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
    });
    if (!available) conflicts.push(port);
  }
  if (conflicts.length) {
    throw new Error(`Ports ${conflicts.join(', ')} are already in use. No process was stopped; close only the DineFlow service holding each port, then retry.`);
  }
}

function start(name, args, cwd, env) {
  const child = spawn(node, args, { cwd, env, stdio: 'inherit', windowsHide: true });
  const service = { name, child, ready: false };
  services.push(service);
  child.once('error', (error) => {
    if (!shuttingDown) fail(`${name} failed to launch: ${error.message}`);
    void shutdown(1);
  });
  child.once('exit', (code, signal) => {
    if (!shuttingDown) {
      fail(`${name} exited unexpectedly (${signal ?? code ?? 'unknown exit'}).`);
      void shutdown(code || 1);
    }
  });
  return service;
}

async function waitForHttp(service, url, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (service.child.exitCode !== null) throw new Error(`${service.name} exited before becoming ready.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
      if (response.ok) {
        service.ready = true;
        console.log(`[dev:local] ${service.name} ready at ${url}`);
        return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`${service.name} did not become ready within ${timeoutMs}ms (${lastError}).`);
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  process.exitCode = Math.max(process.exitCode ?? 0, exitCode);
  for (const { child } of services.reverse()) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  if (process.platform === 'win32') {
    for (const { child } of services) {
      if (child.pid && child.exitCode === null) {
        spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      }
    }
  }
  await Promise.all(services.map(({ child }) => new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    const timer = setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
      resolve();
    }, 5000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
  })));
}

process.once('SIGINT', () => { void shutdown(0); });
process.once('SIGTERM', () => { void shutdown(0); });

try {
  loadLocalDevelopmentEnv();
  const target = validateDevelopmentDatabase();
  await assertPortsAvailable([3000, 5174, 5175, 8080]);
  console.log(`[dev:local] using local Ramanam database at ${target.hostname}:${target.port}${target.pathname}`);

  const env = { ...process.env, NODE_ENV: 'development' };
  const api = start('API', ['--watch', path.join(SCRIPT_DIR, 'run-api.mjs')], path.join(REPOSITORY_ROOT, 'apps/api'), env);
  const guest = start('Guest Vite', [path.join(REPOSITORY_ROOT, 'apps/guest/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5175', '--strictPort'], path.join(REPOSITORY_ROOT, 'apps/guest'), env);
  const operations = start('Operations Vite', [path.join(REPOSITORY_ROOT, 'apps/operations/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5174', '--strictPort'], path.join(REPOSITORY_ROOT, 'apps/operations'), env);
  const proxy = start('Same-origin proxy', [path.join(SCRIPT_DIR, 'local-proxy.mjs')], REPOSITORY_ROOT, env);

  await Promise.all([
    waitForHttp(api, 'http://127.0.0.1:3000/api/v1/health/ready'),
    waitForHttp(guest, 'http://127.0.0.1:5175/'),
    waitForHttp(operations, 'http://127.0.0.1:5174/ops/'),
    waitForHttp(proxy, 'http://127.0.0.1:8080/api/v1/health/ready'),
  ]);
  console.log('[dev:local] ready: guest http://127.0.0.1:8080, operations http://127.0.0.1:8080/ops/');
  console.log('[dev:local] press Ctrl+C to stop all four owned child processes.');
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
  await shutdown(1);
}
