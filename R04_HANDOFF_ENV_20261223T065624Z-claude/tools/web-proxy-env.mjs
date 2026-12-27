// R04 handoff environment: static guest/ops build + same-origin reverse proxy to the API.
// Usage: node web-proxy-env.mjs <bindHost> <port> <apiPort> <repoRoot> [certPem keyPem]
// With cert+key it serves HTTPS (secure context: crypto.randomUUID and Web Locks available on phones).
// It binds ONLY to <bindHost>. A LAN address is used only after explicit owner approval (see env.mjs expose-lan).
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';

const [bindHost, port, apiPort, repo, certPem, keyPem] = process.argv.slice(2);
const tlsOn = Boolean(certPem && keyPem);
const GUEST = path.join(repo, 'apps/guest/dist');
const OPS = path.join(repo, 'apps/operations/dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function serveStatic(root, rel, res) {
  const safe = path.normalize(decodeURIComponent(rel)).replace(/^([/\\])+/, '');
  let file = path.join(root, safe);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}

function handler(req, res) {
  const url = new URL(req.url ?? '/', 'http://placeholder');
  const p = url.pathname;
  if (p.startsWith('/api/') || p.startsWith('/socket.io/')) {
    const up = http.request(
      { host: '127.0.0.1', port: Number(apiPort), method: req.method, path: req.url, headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? '', 'x-forwarded-proto': tlsOn ? 'https' : 'http' } },
      (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); },
    );
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(up);
    return;
  }
  if (p === '/ops') { res.writeHead(301, { location: '/ops/' }); res.end(); return; }
  if (p.startsWith('/ops/')) return serveStatic(OPS, p.slice('/ops/'.length), res);
  return serveStatic(GUEST, p, res);
}

const server = tlsOn
  ? https.createServer({ cert: readFileSync(certPem), key: readFileSync(keyPem) }, handler)
  : http.createServer(handler);

server.on('upgrade', (req, socket, head) => {
  const up = net.connect(Number(apiPort), '127.0.0.1', () => {
    const headers = Object.entries({ ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? '', 'x-forwarded-proto': tlsOn ? 'https' : 'http' })
      .map(([k, v]) => `${k}: ${v}`).join('\r\n');
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
    if (head?.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

server.listen(Number(port), bindHost, () => console.log(JSON.stringify({ event: 'web.started', bindHost, port: Number(port), tls: tlsOn })));
