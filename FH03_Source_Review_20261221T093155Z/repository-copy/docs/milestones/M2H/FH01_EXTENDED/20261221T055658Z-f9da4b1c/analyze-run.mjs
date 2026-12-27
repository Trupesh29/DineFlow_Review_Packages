import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const runId = process.argv[2];
if (!/^\d{8}T\d{6}Z-[a-f0-9]{8}$/.test(runId ?? '')) throw new Error('Expected a safe M2G run ID');
const base = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', runId);
const lines = (name) => readFileSync(path.join(base, name), 'utf8').split(/\r?\n/).filter(Boolean);
const proxy = lines('nginx-proxy.log').filter((line) => line.startsWith('[stdout] {'))
  .map((line) => { try { return JSON.parse(line.slice(9)); } catch { return null; } }).filter(Boolean);
const api = lines('api.log').filter((line) => line.startsWith('{'))
  .map((line) => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const health = lines('infrastructure-health.jsonl').map((line) => JSON.parse(line));
const browser = (() => { try { return JSON.parse(readFileSync(path.join(base, 'reliability-diagnostic.json'), 'utf8')); } catch { return null; } })();
const byId = (rows, event) => new Map(rows.filter((row) => row.event === event && row.requestId).map((row) => [row.requestId, row]));
const arrivals = byId(api, 'verify.http.arrival');
const finishes = byId(api, 'verify.http.finish');
const closes = byId(api, 'verify.http.premature-close');
const socketCounts = new Map();
for (const row of api.filter((row) => row.event === 'verify.http.arrival' && row.socketId != null)) {
  socketCounts.set(row.socketId, (socketCounts.get(row.socketId) ?? 0) + 1);
}
const kitchen = proxy.filter((row) => row.method === 'GET' && /^\/api\/v1\/kitchen\/stations\/[^/]+\/tasks$/.test(row.path));
const quantile = (values, p) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * p) - 1];
};
const timings = kitchen.map((row) => Number(row.upstreamResponse) * 1000).filter(Number.isFinite);
const statusCounts = Object.fromEntries([...new Set(kitchen.map((row) => row.status))]
  .map((status) => [status, kitchen.filter((row) => row.status === status).length]));
const listenerStart = api.find((row) => row.event === 'verify.listener.start')?.time ?? null;
const actual5xx = proxy.filter((row) => Number(row.status) >= 500 && row.path.startsWith('/api/v1/')
  && (!listenerStart || Date.parse(row.time) >= Date.parse(listenerStart)));
const incidents = actual5xx.map((row) => ({
  time: row.time, requestId: row.requestId, method: row.method, path: row.path,
  status: Number(row.status), upstreamAddr: row.upstreamAddr, upstreamStatus: row.upstreamStatus,
  upstreamConnect: row.upstreamConnect, upstreamHeader: row.upstreamHeader,
  upstreamResponse: row.upstreamResponse, requestTime: row.requestTime,
  apiArrival: arrivals.get(row.requestId) ?? null,
  apiFinish: finishes.get(row.requestId) ?? null,
  apiPrematureClose: closes.get(row.requestId) ?? null,
}));
const healthSamples = health.filter((row) => row.event === 'verify.infrastructure.sample');
const summary = {
  runId, proxyRequests: proxy.length, apiArrivalCount: arrivals.size, apiFinishCount: finishes.size,
  apiPrematureCloseCount: closes.size,
  successfulApiProxyWithoutArrival: proxy.filter((row) => row.path.startsWith('/api/v1/')
    && Number(row.status) < 500 && !arrivals.has(row.requestId)).length,
  successfulApiProxyWithoutFinish: proxy.filter((row) => row.path.startsWith('/api/v1/')
    && Number(row.status) < 500 && !finishes.has(row.requestId)).length,
  socketCount: socketCounts.size, reusedSocketCount: [...socketCounts.values()].filter((count) => count > 1).length,
  maxRequestsPerSocket: Math.max(0, ...socketCounts.values()),
  kitchen: { requests: kitchen.length, statusCounts, p50UpstreamMs: quantile(timings, .5),
    p95UpstreamMs: quantile(timings, .95), maxUpstreamMs: quantile(timings, 1) },
  postListenerApi5xx: incidents,
  health: { samples: healthSamples.length,
    maxGapMs: Math.max(0, ...healthSamples.map((row) => row.gapMs ?? 0)),
    missingInspect: healthSamples.filter((row) => row.inspectError).length,
    missingStats: healthSamples.filter((row) => row.statsError).length,
    unhealthy: healthSamples.filter((row) => row.containers?.some((c) => c.health && c.health !== 'healthy')).length,
    restarted: healthSamples.filter((row) => row.containers?.some((c) => c.restartCount > 0)).length },
  browser: browser ? { status: browser.status, http5xx: browser.http5xx, samples: browser.samples?.length,
    stationIsolation: browser.stationIsolation, t1: browser.t1?.status ?? null } : null,
};
writeFileSync(path.join(dir, `analysis-${runId}.json`), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary));
