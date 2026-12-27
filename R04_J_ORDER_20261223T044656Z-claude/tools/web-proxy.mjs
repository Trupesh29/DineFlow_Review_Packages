// Loopback-only static + reverse proxy for the R04-H fixture (no LAN bind, no Docker host-gateway hop).
// Usage: node web-proxy.mjs <webPort> <apiPort> <repoRoot>
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';

const [webPort, apiPort, repo] = process.argv.slice(2);
const GUEST = path.resolve(process.env.GUEST_DIST || path.join(repo, 'apps/guest/dist'));
const OPS = path.join(repo, 'apps/operations/dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function serveStatic(root, rel, res) {
  const safe = path.normalize(rel).replace(/^([/\\])+/, '');
  let file = path.join(root, safe);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const p = url.pathname;
  if (p.startsWith('/api/') || p.startsWith('/socket.io/')) {
    const up = http.request(
      { host: '127.0.0.1', port: Number(apiPort), method: req.method, path: req.url, headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? '', 'x-forwarded-proto': 'http' } },
      (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); },
    );
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(up);
    return;
  }
  if (p === '/ops') { res.writeHead(301, { location: '/ops/' }); res.end(); return; }
  if (p.startsWith('/ops/')) return serveStatic(OPS, p.slice('/ops/'.length), res);
  return serveStatic(GUEST, p, res);
});

server.on('upgrade', (req, socket, head) => {
  const up = net.connect(Number(apiPort), '127.0.0.1', () => {
    const headers = Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n');
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
    if (head?.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

server.listen(Number(webPort), '127.0.0.1', () => console.log(JSON.stringify({ event: 'web.started', host: '127.0.0.1', port: Number(webPort) })));
