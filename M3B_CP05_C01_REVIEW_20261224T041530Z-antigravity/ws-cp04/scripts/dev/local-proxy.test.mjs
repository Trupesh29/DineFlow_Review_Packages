import assert from 'node:assert/strict';
import http from 'node:http';
import { afterEach, test } from 'node:test';
import { createLocalProxy } from './local-proxy.mjs';

const servers = [];

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      servers.push(server);
      resolve(server.address().port);
    });
  });
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))));
});

test('routes guest, operations, API and Socket.IO polling through one origin', async () => {
  const apiPort = await listen(http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ path: req.url, ip: req.headers['x-real-ip'] }));
  }));
  const guestPort = await listen(http.createServer((_req, res) => { res.end('guest'); }));
  const operationsPort = await listen(http.createServer((_req, res) => { res.end('operations'); }));
  const proxy = createLocalProxy({
    port: 0,
    api: `http://127.0.0.1:${apiPort}`,
    guest: `http://127.0.0.1:${guestPort}`,
    operations: `http://127.0.0.1:${operationsPort}`,
  });
  servers.push(proxy);
  await new Promise((resolve) => proxy.once('listening', resolve));
  const origin = `http://127.0.0.1:${proxy.address().port}`;

  assert.equal(await (await fetch(origin)).text(), 'guest');
  assert.equal(await (await fetch(`${origin}/ops/owner`)).text(), 'operations');
  const api = await (await fetch(`${origin}/api/v1/health/ready`)).json();
  assert.equal(api.path, '/api/v1/health/ready');
  assert.equal(api.ip, '127.0.0.1');
  const socket = await (await fetch(`${origin}/socket.io/?EIO=4&transport=polling`)).json();
  assert.equal(socket.path, '/socket.io/?EIO=4&transport=polling');
});

test('normalizes /ops to the operations base path', async () => {
  const operationsPort = await listen(http.createServer((_req, res) => { res.end('operations'); }));
  const proxy = createLocalProxy({ port: 0, operations: `http://127.0.0.1:${operationsPort}` });
  servers.push(proxy);
  await new Promise((resolve) => proxy.once('listening', resolve));
  const response = await fetch(`http://127.0.0.1:${proxy.address().port}/ops`, { redirect: 'manual' });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/ops/');
});
