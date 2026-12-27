// Diagnostic latency proxy: listens 127.0.0.1:3000, forwards to the API on 127.0.0.1:3001,
// delaying each HTTP response by a random value in [LAT_MIN, LAT_MAX] ms. WebSocket upgrades pass through.
import http from 'node:http';
import net from 'node:net';
const MIN = Number(process.env.LAT_MIN ?? 0);
const MAX = Number(process.env.LAT_MAX ?? MIN);
const delay = () => MIN + Math.random() * (MAX - MIN);
const server = http.createServer((req, res) => {
  const up = http.request({ host: '127.0.0.1', port: 3001, method: req.method, path: req.url, headers: req.headers }, (r) => {
    setTimeout(() => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }, delay());
  });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
});
server.on('upgrade', (req, socket, head) => {
  const up = net.connect(3001, '127.0.0.1', () => {
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${req.rawHeaders.reduce((s, v, i) => s + (i % 2 ? `${v}\r\n` : `${v}: `), '')}\r\n`);
    if (head.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});
server.listen(3000, '127.0.0.1');
