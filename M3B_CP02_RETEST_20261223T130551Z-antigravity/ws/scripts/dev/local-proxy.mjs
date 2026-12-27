import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULTS = {
  host: '127.0.0.1',
  port: 8080,
  api: 'http://127.0.0.1:3000',
  guest: 'http://127.0.0.1:5175',
  operations: 'http://127.0.0.1:5174',
};

function upstreamFor(pathname, origins) {
  if (pathname === '/ops') return { redirect: '/ops/' };
  if (pathname === '/socket.io' || pathname.startsWith('/socket.io/')) return origins.api;
  if (pathname === '/api' || pathname.startsWith('/api/')) return origins.api;
  if (pathname === '/ops/' || pathname.startsWith('/ops/')) return origins.operations;
  return origins.guest;
}

function clientIp(socket) {
  return socket.remoteAddress ?? 'unknown';
}

function forwardHeaders(incoming, target, socket) {
  const ip = clientIp(socket);
  return {
    ...incoming,
    host: target.host,
    'x-real-ip': ip,
    'x-forwarded-for': ip,
    'x-forwarded-host': incoming.host ?? '',
    'x-forwarded-proto': 'http',
  };
}

function proxyRequest(req, res, origins) {
  const route = upstreamFor(new URL(req.url ?? '/', 'http://localhost').pathname, origins);
  if (typeof route === 'object' && route.redirect) {
    res.writeHead(301, { location: route.redirect });
    res.end();
    return;
  }

  const target = new URL(req.url ?? '/', route);
  const headers = forwardHeaders(req.headers, target, req.socket);
  delete headers.connection;
  const upstream = http.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port,
      method: req.method,
      path: `${target.pathname}${target.search}`,
      headers,
    },
    (upstreamResponse) => {
      res.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.statusMessage, upstreamResponse.headers);
      upstreamResponse.pipe(res);
    },
  );

  upstream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    }
    res.end('DineFlow local upstream unavailable. Check pnpm dev:local service output.\n');
  });
  req.pipe(upstream);
}

function proxyUpgrade(req, socket, head, origins) {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  const route = upstreamFor(pathname, origins);
  if (typeof route !== 'string') {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    return;
  }
  const target = new URL(req.url ?? '/', route);
  const headers = forwardHeaders(req.headers, target, req.socket);
  headers.connection = 'Upgrade';
  headers.upgrade = req.headers.upgrade ?? 'websocket';

  const upstream = http.request({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port,
    method: req.method,
    path: `${target.pathname}${target.search}`,
    headers,
  });

  upstream.on('upgrade', (response, upstreamSocket, upstreamHead) => {
    const status = `HTTP/${response.httpVersion} ${response.statusCode} ${response.statusMessage}`;
    const responseHeaders = [];
    for (let i = 0; i < response.rawHeaders.length; i += 2) {
      responseHeaders.push(`${response.rawHeaders[i]}: ${response.rawHeaders[i + 1]}`);
    }
    socket.write(`${status}\r\n${responseHeaders.join('\r\n')}\r\n\r\n`);
    if (head.length) upstreamSocket.write(head);
    if (upstreamHead.length) socket.write(upstreamHead);
    upstreamSocket.pipe(socket);
    socket.pipe(upstreamSocket);
  });
  upstream.on('response', (response) => {
    socket.write(`HTTP/1.1 ${response.statusCode} ${response.statusMessage}\r\nConnection: close\r\n\r\n`);
    socket.end();
  });
  upstream.on('error', () => {
    socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');
  });
  upstream.end();
}

export function createLocalProxy({ host = DEFAULTS.host, port = DEFAULTS.port, api = DEFAULTS.api, guest = DEFAULTS.guest, operations = DEFAULTS.operations } = {}) {
  const origins = { api, guest, operations };
  const server = http.createServer((req, res) => proxyRequest(req, res, origins));
  server.on('upgrade', (req, socket, head) => proxyUpgrade(req, socket, head, origins));
  server.listen(port, host);
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const server = createLocalProxy();
  server.on('listening', () => {
    console.log(`[dev:local] same-origin proxy ready at http://${DEFAULTS.host}:${DEFAULTS.port}`);
  });
  server.on('error', (error) => {
    console.error(`[dev:local] proxy failed to start: ${error.message}`);
    process.exitCode = 1;
  });
}
