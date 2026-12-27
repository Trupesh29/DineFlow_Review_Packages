import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installVerificationLifecycle } from '../../../../../apps/api/dist/common/middleware/verification-lifecycle.js';
import { requestIdMiddleware } from '../../../../../apps/api/dist/common/middleware/request-id.middleware.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const events = [];
const oldLog = console.log;
const oldFlag = process.env.DINEFLOW_VERIFY_LIFECYCLE;
process.env.DINEFLOW_VERIFY_LIFECYCLE = '1';
console.log = (line) => {
  try { events.push(JSON.parse(line)); } catch { /* no log payload retained */ }
};
const server = http.createServer((req, res) => {
  requestIdMiddleware(req, res, () => {
    if (req.url?.includes('slow')) {
      const timer = setTimeout(() => { if (!res.destroyed) res.end('late'); }, 500);
      res.once('close', () => clearTimeout(timer));
    } else {
      res.statusCode = req.url?.includes('not-modified') ? 304 : 200;
      res.end(res.statusCode === 304 ? undefined : 'ok');
    }
  });
});
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const stop = installVerificationLifecycle(server, 'test-run', (event) => events.push(event));
  const base = `http://127.0.0.1:${server.address().port}`;
  const id = 'a'.repeat(32);
  const good = await fetch(`${base}/api/v1/guest/tables/tbl_SECRET123?qrId=SECRET123`,
    { headers: { 'x-request-id': id } });
  assert.equal(good.status, 200);
  const modified = await fetch(`${base}/api/v1/kitchen/stations/123e4567-e89b-42d3-a456-426614174000/tasks?not-modified`);
  assert.equal(modified.status, 304);
  let aborted = false;
  try { await fetch(`${base}/api/v1/kitchen/stations/123e4567-e89b-42d3-a456-426614174000/tasks?slow`,
    { signal: AbortSignal.timeout(75) }); }
  catch { aborted = true; }
  assert.equal(aborted, true);
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.ok(events.some((e) => e.event === 'verify.http.arrival' && e.requestId === id));
  assert.ok(events.some((e) => e.event === 'verify.http.middleware-arrival' && e.requestId === id));
  assert.ok(events.some((e) => e.event === 'verify.http.finish' && e.statusCode === 200));
  assert.ok(events.some((e) => e.event === 'verify.http.finish' && e.statusCode === 304));
  assert.ok(events.some((e) => e.event === 'verify.http.premature-close'));
  assert.doesNotMatch(JSON.stringify(events), /SECRET123|qrId=|123e4567/);
  stop();
  const out = { status: 'PASS', arrivals: events.filter((e) => e.event === 'verify.http.arrival').length,
    middlewareArrivals: events.filter((e) => e.event === 'verify.http.middleware-arrival').length,
    finishes: events.filter((e) => e.event === 'verify.http.finish').length,
    prematureCloses: events.filter((e) => e.event === 'verify.http.premature-close').length,
    sensitivePathRedacted: true };
  writeFileSync(path.join(dir, 'lifecycle-control.json'), JSON.stringify(out, null, 2) + '\n');
  oldLog(JSON.stringify(out));
} finally {
  console.log = oldLog;
  if (oldFlag == null) delete process.env.DINEFLOW_VERIFY_LIFECYCLE;
  else process.env.DINEFLOW_VERIFY_LIFECYCLE = oldFlag;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
