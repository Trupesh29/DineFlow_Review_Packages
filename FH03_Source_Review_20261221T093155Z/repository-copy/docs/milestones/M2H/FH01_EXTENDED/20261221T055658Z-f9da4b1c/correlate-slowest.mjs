import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const runId = '20261221T063343Z-204ddbf9';
const base = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', runId);
const readLines = (name) => readFileSync(path.join(base, name), 'utf8').split(/\r?\n/).filter(Boolean);
const proxy = readLines('nginx-proxy.log').filter((line) => line.startsWith('[stdout] {'))
  .map((line) => JSON.parse(line.slice(9)))
  .filter((row) => row.method === 'GET' && /^\/api\/v1\/kitchen\/stations\/[^/]+\/tasks$/.test(row.path));
const slowest = proxy.sort((a, b) => Number(b.upstreamResponse) - Number(a.upstreamResponse))[0];
const api = readLines('api.log').filter((line) => line.startsWith('{'))
  .map((line) => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const request = api.filter((row) => row.requestId === slowest.requestId && row.event?.startsWith('verify.'));
const health = readLines('infrastructure-health.jsonl').map((line) => JSON.parse(line))
  .filter((row) => row.event === 'verify.infrastructure.sample'
    && Math.abs(Date.parse(row.time) - Date.parse(slowest.time)) <= 10_000)
  .map((row) => ({ time: row.time, gapMs: row.gapMs, inspectMissing: Boolean(row.inspectError),
    statsMissing: Boolean(row.statsError), dbHealth: row.containers?.find((c) => c.name === 'dineflow-postgres-test')?.health ?? null,
    dbRestartCount: row.containers?.find((c) => c.name === 'dineflow-postgres-test')?.restartCount ?? null,
    apiWorkingSetBytes: row.api?.WorkingSet64 ?? null }));
const browser = JSON.parse(readFileSync(path.join(base, 'reliability-diagnostic.json'), 'utf8'));
const browserSample = browser.samples.find((row) =>
  row.main?.requestId === slowest.requestId || row.secondary?.requestId === slowest.requestId) ?? null;
const out = { runId, observation: 'slowest successful Kitchen GET; not a 504',
  proxy: { time: slowest.time, requestId: slowest.requestId, method: slowest.method,
    path: slowest.path.replace(/\/stations\/[^/]+\//, '/stations/:stationId/'),
    status: Number(slowest.status), upstreamAddr: slowest.upstreamAddr,
    upstreamStatus: slowest.upstreamStatus, upstreamConnect: slowest.upstreamConnect,
    upstreamHeader: slowest.upstreamHeader, upstreamResponse: slowest.upstreamResponse,
    requestTime: slowest.requestTime },
  api: request, browserSample, health };
writeFileSync(path.join(dir, 'slowest-correlated-observation.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out));
