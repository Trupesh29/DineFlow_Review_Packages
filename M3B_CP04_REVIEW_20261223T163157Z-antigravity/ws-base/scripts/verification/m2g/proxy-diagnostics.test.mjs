import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './verify-m2g-env.mjs';
import { captureProxyOutput, sanitizeProxyLogLine } from './proxy-diagnostics.mjs';

test('verification proxy capture retains upstream diagnostics and removes query and credential values', () => {
  const dir = mkdtempSync(path.join(ROOT, '.verification-cache', 'proxy-diagnostics-'));
  try {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    const file = path.join(dir, 'nginx-proxy.log');
    const capture = captureProxyOutput(child, file);
    child.stdout.emit('data', Buffer.from('{"requestId":"abc","upstreamAddr":"172.17.0.1:3000","upstreamConnect":"5.001","upstreamStatus":"504"}\n'));
    child.stderr.emit('data', Buffer.from('upstream timed out, request: "GET /api/v1/kitchen/tasks?token=do-not-record HTTP/1.1", upstream: "http://host:3000/api/v1/kitchen/tasks?secret=also-hidden", Cookie: df_staff_session=private\n'));
    child.emit('close', 0);
    const output = readFileSync(file, 'utf8');
    assert.equal(capture.error, null);
    assert.equal(capture.closed, true);
    assert.match(output, /"upstreamConnect":"5\.001"/);
    assert.match(output, /request: "GET \/api\/v1\/kitchen\/tasks\?\[REDACTED\]/);
    assert.doesNotMatch(output, /do-not-record|also-hidden|private/);
    assert.match(sanitizeProxyLogLine('POST /api/v1/orders?csrf=unsafe'), /\?\[REDACTED\]/);
    assert.doesNotMatch(sanitizeProxyLogLine('GET /api/v1/guest/tables/tbl_ABcd1234?qrId=tbl_ABcd1234'), /tbl_ABcd1234/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
