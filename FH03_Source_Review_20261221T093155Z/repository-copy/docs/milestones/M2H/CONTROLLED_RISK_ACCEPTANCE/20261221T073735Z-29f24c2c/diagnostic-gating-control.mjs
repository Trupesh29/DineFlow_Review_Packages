import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requestIdMiddleware } from '../../../../../apps/api/dist/common/middleware/request-id.middleware.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const previous = process.env.DINEFLOW_VERIFY_LIFECYCLE;
delete process.env.DINEFLOW_VERIFY_LIFECYCLE;
const observed = [];
const previousLog = console.log;
console.log = (line) => {
  try { observed.push(JSON.parse(line)); } catch { /* no value stored */ }
};
try {
  const req = { headers: {}, method: 'GET', url: '/api/v1/health/ready' };
  const res = new EventEmitter();
  res.statusCode = 200;
  res.setHeader = () => {};
  let nextCalled = false;
  requestIdMiddleware(req, res, () => { nextCalled = true; });
  res.emit('finish');
  assert.equal(nextCalled, true);
  assert.equal(observed.length, 1);
  assert.equal(observed[0].event, undefined);
  assert.equal(observed[0].statusCode, 200);
  assert.equal(observed[0].path, '/api/v1/health/ready');
  const result = { status: 'PASS', verificationFlagAbsent: true,
    middlewareArrivalEvents: 0, productionCompletionRecords: 1 };
  writeFileSync(path.join(dir, 'diagnostic-gating-control.json'), JSON.stringify(result, null, 2) + '\n');
  previousLog(JSON.stringify(result));
} finally {
  console.log = previousLog;
  if (previous == null) delete process.env.DINEFLOW_VERIFY_LIFECYCLE;
  else process.env.DINEFLOW_VERIFY_LIFECYCLE = previous;
}
