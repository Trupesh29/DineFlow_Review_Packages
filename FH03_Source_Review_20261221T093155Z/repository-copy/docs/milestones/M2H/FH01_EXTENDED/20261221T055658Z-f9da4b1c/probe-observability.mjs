import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRunId, ResourceRegistry } from '../../../../../scripts/verification/harness-lib.mjs';
import { captureProxyOutput } from '../../../../../scripts/verification/m2g/proxy-diagnostics.mjs';
import { findFreePort } from '../../../../../scripts/verification/m2g/verify-m2g-env.mjs';
import { installVerificationLifecycle } from '../../../../../apps/api/dist/common/middleware/verification-lifecycle.js';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(ownDir, '../../../../..');
const runId = buildRunId();
const evidenceDir = path.join(ownDir, 'proxy-probes', runId);
mkdirSync(evidenceDir, { recursive: true });
const registry = new ResourceRegistry(runId);
const backendEvents = [];
const backend = http.createServer((req, res) => {
  if (req.url?.includes('mode=slow')) {
    const timer = setTimeout(() => { if (!res.destroyed) res.end('{"ready":true}'); }, 2500);
    res.once('close', () => clearTimeout(timer));
  } else {
    const status = req.url?.includes('mode=304') ? 304 : 200;
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(status === 304 ? undefined : '{"ready":true}');
  }
});
const listen = async () => new Promise((resolve, reject) => {
  backend.once('error', reject);
  backend.listen(0, '0.0.0.0', () => resolve(backend.address().port));
});
const closeBackend = async () => {
  if (!backend.listening) return;
  backend.closeAllConnections();
  await new Promise((resolve) => backend.close(resolve));
};

let result = null;
let capture = null;
let cleanup = null;
try {
  const apiPort = await listen();
  installVerificationLifecycle(backend, runId, (record) => backendEvents.push(record));
  const httpPort = await findFreePort(8080);
  const gateway = execFileSync('docker', ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"],
    { cwd: root, encoding: 'utf8' }).trim();
  const conf = readFileSync(path.join(root, 'infrastructure/verification/nginx-http.conf.template'), 'utf8')
    .replaceAll('__API_UPSTREAM__', `${gateway}:${apiPort}`);
  const confPath = path.join(evidenceDir, 'nginx-http.conf');
  writeFileSync(confPath, conf);
  const name = `dineflow-m2h-proxy-${runId.toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(0, 48);
  const nginx = spawn('docker', ['run', '--rm', '--name', name, '-p', `${httpPort}:80`,
    '-v', `${confPath}:/etc/nginx/conf.d/default.conf:ro`, 'nginx:alpine'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  registry.registerContainer(name);
  const logPath = path.join(evidenceDir, 'nginx-proxy.log');
  capture = captureProxyOutput(nginx, logPath);
  const url = `http://127.0.0.1:${httpPort}/api/v1/health/ready`;
  let good = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) {
        good = { status: response.status, requestId: response.headers.get('x-request-id') };
        break;
      }
    } catch { /* bounded readiness probe */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(good, 'proxy never returned the successful control response');
  const notModifiedResponse = await fetch(`${url}?mode=304`, { signal: AbortSignal.timeout(5000) });
  const notModified = { status: notModifiedResponse.status, requestId: notModifiedResponse.headers.get('x-request-id') };
  assert.equal(notModified.status, 304);
  let aborted = false;
  try { await fetch(`${url}?mode=slow&token=do-not-record`, { signal: AbortSignal.timeout(250) }); }
  catch { aborted = true; }
  assert.equal(aborted, true);
  await new Promise((resolve) => setTimeout(resolve, 350));
  await closeBackend();
  const failureResponse = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const failed = { status: failureResponse.status, requestId: failureResponse.headers.get('x-request-id') };
  assert.ok(failed.status >= 500, `controlled upstream closure returned ${failed.status}`);
  result = { runId, startedAt: new Date().toISOString(), good, notModified, failed, backendEvents };
} finally {
  await closeBackend();
  cleanup = await registry.cleanupAll();
  if (capture) await Promise.race([capture.closedPromise, new Promise((resolve) => setTimeout(resolve, 2000))]);
  if (result) {
    const log = readFileSync(path.join(evidenceDir, 'nginx-proxy.log'), 'utf8');
    const entries = log.split(/\r?\n/).filter((line) => line.startsWith('[stdout] {')).map((line) => {
      try { return JSON.parse(line.slice('[stdout] '.length)); } catch { return null; }
    }).filter(Boolean);
    result.proxyEvents = entries.filter((entry) => entry.path === '/api/v1/health/ready');
    result.capture = { closed: capture?.closed ?? false, error: capture?.error ?? null };
    result.cleanup = cleanup;
    result.finishedAt = new Date().toISOString();
    writeFileSync(path.join(evidenceDir, 'probe-result.json'), JSON.stringify(result, null, 2) + '\n');
    assert.equal(cleanup.ok, true);
    assert.equal(capture.closed, true);
    assert.equal(capture.error, null);
    assert.ok(result.proxyEvents.some((entry) => entry.status === '200' && entry.requestId === result.good.requestId));
    assert.ok(result.proxyEvents.some((entry) => entry.status === '304' && entry.requestId === result.notModified.requestId));
    assert.ok(result.proxyEvents.some((entry) => Number(entry.status) >= 500 && entry.requestId === result.failed.requestId));
    assert.ok(backendEvents.some((entry) => entry.event === 'verify.http.arrival' && entry.requestId === result.good.requestId));
    assert.ok(backendEvents.some((entry) => entry.event === 'verify.http.finish' && entry.requestId === result.good.requestId && entry.statusCode === 200));
    assert.ok(backendEvents.some((entry) => entry.event === 'verify.http.finish' && entry.requestId === result.notModified.requestId && entry.statusCode === 304));
    assert.ok(backendEvents.some((entry) => entry.event === 'verify.http.premature-close'));
    assert.ok(!backendEvents.some((entry) => entry.event === 'verify.http.arrival' && entry.requestId === result.failed.requestId));
    assert.doesNotMatch(JSON.stringify(result), /do-not-record/);
    console.log(JSON.stringify({ evidenceDir: path.relative(root, evidenceDir), good: result.good, failed: result.failed,
      proxyEvents: result.proxyEvents.length, backendEvents: backendEvents.length, cleanupOk: cleanup.ok }));
  }
}
