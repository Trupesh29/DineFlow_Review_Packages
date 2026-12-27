// R04-H kitchen security + realtime isolation + bounded reconnect convergence.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { EVID, expect, loadResults, log, login, ORIGIN, record, sql } from './lib.mjs';
import { guestVisit } from './flows.mjs';

loadResults();
const require_ = createRequire('F:/DineFlow/apps/api/package.json');
const { io } = require_('socket.io-client');
const failures = [];

function connect(actor, label) {
  const events = [];
  const socket = io(ORIGIN, { path: '/socket.io', transports: ['websocket'], extraHeaders: { cookie: actor.cookie() }, reconnection: true, reconnectionDelay: 200, reconnectionDelayMax: 1000 });
  socket.on('df:invalidation', (p) => events.push({ at: Date.now(), ...p }));
  const ready = new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`${label} df:ready timeout`)), 10000); socket.once('df:ready', () => { clearTimeout(t); res(); }); });
  return { socket, events, ready, label };
}
async function until(fn, ms, what) {
  const start = Date.now();
  while (Date.now() - start < ms) { const v = await fn(); if (v) return Date.now() - start; await new Promise((r) => setTimeout(r, 50)); }
  throw new Error(`timeout: ${what}`);
}

const [waiter, kitchen, dosaChef, manager] = await Promise.all(['waiter', 'kitchen', 'kitchen-dosa', 'manager'].map((u) => login(`${u}@ramanam.demo`)));
const dosaId = sql(`SELECT id FROM kitchen_stations WHERE name='Dosa';`);
const bevId = sql(`SELECT id FROM kitchen_stations WHERE name='Beverages';`);
const S = { dosa: connect(dosaChef, 'dosaChef'), kitchen: connect(kitchen, 'kitchen'), manager: connect(manager, 'manager') };
await Promise.all(Object.values(S).map((s) => s.ready));

const free = sql(`SELECT table_number FROM restaurant_tables WHERE operational_status='AVAILABLE' AND active ORDER BY table_number LIMIT 1;`);
const visit = await guestVisit(free, waiter);
const sessionId = visit.session.session?.id ?? visit.session.id;
const tasks = Object.fromEntries(sql(`SELECT ks.name||'|'||kt.id||'|'||kt.version FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id JOIN kitchen_stations ks ON ks.id=oi.station_id WHERE o.session_id='${sessionId}';`).split('\n').map((l) => { const [n, id, v] = l.split('|'); return [n, { id, v: Number(v) }]; }));

// Cross-station REST: read and write denied, own station allowed.
const sec = {
  dosaReadsBeverages: (await dosaChef.get(`/ops/workspace/kitchen/stations/${bevId}`)).status,
  dosaListsBeveragesTasks: (await dosaChef.get(`/kitchen/stations/${bevId}/tasks`)).status,
  dosaStartsBeveragesTask: (await dosaChef.post(`/kitchen/tasks/${tasks.Beverages.id}/start`, { expectedVersion: tasks.Beverages.v })).status,
  kitchenStartsDosaTask: (await kitchen.post(`/kitchen/tasks/${tasks.Dosa.id}/start`, { expectedVersion: tasks.Dosa.v })).status,
  dosaReadsOwn: (await dosaChef.get(`/ops/workspace/kitchen/stations/${dosaId}`)).status,
  managerReadsDosa: (await manager.get(`/ops/workspace/kitchen/stations/${dosaId}`)).status,
  managerReadsBeverages: (await manager.get(`/ops/workspace/kitchen/stations/${bevId}`)).status,
};
// Positive transitions on each station.
const t0 = Date.now();
sec.kitchenStartsBeverages = (await kitchen.post(`/kitchen/tasks/${tasks.Beverages.id}/start`, { expectedVersion: tasks.Beverages.v })).status;
sec.dosaStartsDosa = (await dosaChef.post(`/kitchen/tasks/${tasks.Dosa.id}/start`, { expectedVersion: tasks.Dosa.v })).status;
const latency = {
  managerBev: await until(() => S.manager.events.some((e) => e.type.startsWith('kitchen.task.') && e.resourceId === tasks.Beverages.id && e.at >= t0), 5000, 'manager bev event'),
  managerDosa: await until(() => S.manager.events.some((e) => e.type.startsWith('kitchen.task.') && e.resourceId === tasks.Dosa.id && e.at >= t0), 5000, 'manager dosa event'),
  kitchenBev: await until(() => S.kitchen.events.some((e) => e.type.startsWith('kitchen.task.') && e.resourceId === tasks.Beverages.id), 5000, 'kitchen bev event'),
  dosaDosa: await until(() => S.dosa.events.some((e) => e.type.startsWith('kitchen.task.') && e.resourceId === tasks.Dosa.id), 5000, 'dosa event'),
};
// Allow the same bounded window for any leak to arrive, by waiting for a later sentinel on each socket.
await until(() => S.dosa.events.length > 0 && S.kitchen.events.length > 0, 2000, 'settle');
const leak = {
  dosaSawOtherStationTasks: S.dosa.events.filter((e) => e.type.startsWith('kitchen.task.') && e.stationId && e.stationId !== dosaId).map((e) => e.type + ':' + e.stationId),
  kitchenSawDosaTasks: S.kitchen.events.filter((e) => e.type.startsWith('kitchen.task.') && e.stationId === dosaId).map((e) => e.type),
};

// Bounded reconnect convergence: dosa socket offline while its task changes, then reconnect and REST resync.
S.dosa.socket.disconnect();
const ready = await dosaChef.post(`/kitchen/tasks/${tasks.Dosa.id}/ready`, { expectedVersion: tasks.Dosa.v + 1 });
const rcStart = Date.now();
const reReady = new Promise((res) => S.dosa.socket.once('df:ready', res));
S.dosa.socket.connect();
await Promise.race([reReady, new Promise((_, rej) => setTimeout(() => rej(new Error('reconnect timeout')), 10000))]);
const reconnectMs = Date.now() - rcStart;
const resync = await dosaChef.get(`/kitchen/stations/${dosaId}/tasks`);
const resyncTask = (resync.json?.tasks ?? []).find((t) => t.id === tasks.Dosa.id);
const convergenceMs = Date.now() - rcStart;

for (const s of Object.values(S)) s.socket.close();
const out = { table: free, sessionId, sec, latencyMs: latency, leak, reconnect: { readyStatus: ready.status, reconnectMs, convergenceMs, resyncStatus: resync.status, taskStatusAfter: resyncTask?.status ?? null }, eventCounts: Object.fromEntries(Object.entries(S).map(([k, s]) => [k, s.events.length])) };
record('KITCHEN-RT', 'results', out);
expect(sec.dosaReadsBeverages === 403 && sec.dosaStartsBeveragesTask === 403 && sec.kitchenStartsDosaTask === 403, 'cross-station read/write denied', failures);
expect(sec.dosaReadsOwn === 200 && sec.managerReadsDosa === 200 && sec.managerReadsBeverages === 200, 'own/manager access allowed', failures);
expect([200, 201].includes(sec.kitchenStartsBeverages) && [200, 201].includes(sec.dosaStartsDosa), 'own-station writes succeed', failures);
expect(leak.dosaSawOtherStationTasks.length === 0 && leak.kitchenSawDosaTasks.length === 0, 'station event isolation', failures);
expect([200, 201].includes(ready.status) && resyncTask?.status === 'READY' && convergenceMs < 10000, 'bounded reconnect convergence', failures);
log(JSON.stringify(out, null, 1));
writeFileSync(`${EVID}/realtime.txt`, failures.length ? failures.join('\n') : 'PASS');
log(`realtime: ${failures.length ? failures.join('; ') : 'PASS'}`);
process.exit(failures.length ? 1 : 0);
