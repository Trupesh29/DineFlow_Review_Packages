import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';

type Emit = (record: Record<string, string | number | null>) => void;

const KNOWN_SEGMENTS = new Set([
  'api', 'v1', 'auth', 'me', 'health', 'ready', 'live', 'kitchen', 'stations', 'tasks',
  'orders', 'restaurant', 'tables', 'menu', 'guest', 'sessions', 'billing', 'receipt',
  'service-requests', 'operations', 'socket.io', 'ops', 'owner', 'waiter', 'cashier',
]);

export function sanitizeVerificationPath(raw: string | undefined): string {
  try {
    const pathname = new URL(raw ?? '/', 'http://verification.invalid').pathname;
    return '/' + pathname.split('/').filter(Boolean).slice(0, 12)
      .map((part) => KNOWN_SEGMENTS.has(part.toLowerCase()) ? part.toLowerCase() : ':param')
      .join('/');
  } catch {
    return '[invalid-path]';
  }
}

function safeRequestId(req: IncomingMessage): string | null {
  const id = req.headers['x-request-id'];
  return typeof id === 'string' && /^[a-f0-9]{32}$/i.test(id) ? id.toLowerCase() : null;
}

/** Verification-only observation at Node's request event, before Express/Nest middleware. */
export function installVerificationLifecycle(server: Server, runId: string, emit: Emit = (record) => {
  process.stdout.write(`${JSON.stringify(record)}\n`);
}): () => void {
  const socketInfo = new WeakMap<Socket, { id: number; opened: number; requests: number }>();
  let nextSocketId = 0;
  const record = (event: string, fields: Record<string, string | number | null> = {}) => {
    emit({ event, time: new Date().toISOString(), pid: process.pid, runId, ...fields });
  };
  const onConnection = (socket: Socket) => {
    const info = { id: ++nextSocketId, opened: performance.now(), requests: 0 };
    socketInfo.set(socket, info);
    record('verify.socket.open', { socketId: info.id });
    socket.once('close', () => record('verify.socket.close', {
      socketId: info.id, requests: info.requests,
      elapsedMs: Math.round(performance.now() - info.opened),
    }));
  };
  const onRequest = (req: IncomingMessage, res: ServerResponse) => {
    const started = performance.now();
    const info = socketInfo.get(req.socket);
    if (info) info.requests++;
    const fields = {
      requestId: safeRequestId(req),
      method: /^[A-Z]{1,10}$/.test(req.method ?? '') ? req.method! : '[invalid-method]',
      path: sanitizeVerificationPath(req.url),
      socketId: info?.id ?? null,
    };
    record('verify.http.arrival', fields);
    let settled = false;
    const onAbort = () => {
      if (!settled) record('verify.http.request-aborted', {
        ...fields, elapsedMs: Math.round(performance.now() - started),
      });
    };
    const onFinish = () => {
      if (settled) return;
      settled = true;
      req.off('aborted', onAbort);
      res.off('close', onClose);
      record('verify.http.finish', {
        ...fields, statusCode: res.statusCode,
        elapsedMs: Math.round(performance.now() - started),
      });
    };
    const onClose = () => {
      if (settled) return;
      settled = true;
      req.off('aborted', onAbort);
      res.off('finish', onFinish);
      record('verify.http.premature-close', {
        ...fields, statusCode: res.statusCode,
        elapsedMs: Math.round(performance.now() - started),
      });
    };
    req.once('aborted', onAbort);
    res.once('finish', onFinish);
    res.once('close', onClose);
  };
  const delay = monitorEventLoopDelay({ resolution: 20 });
  delay.enable();
  const interval = setInterval(() => {
    record('verify.event-loop', {
      meanMs: Number.isFinite(delay.mean) ? Math.round(delay.mean / 1e6) : null,
      maxMs: Number.isFinite(delay.max) ? Math.round(delay.max / 1e6) : null,
    });
    delay.reset();
  }, 5_000);
  interval.unref();
  server.on('connection', onConnection);
  server.prependListener('request', onRequest);
  const onSigterm = () => record('verify.process.signal', { signal: 'SIGTERM' });
  const onSigint = () => record('verify.process.signal', { signal: 'SIGINT' });
  const onProcessExit = (code: number) => record('verify.process.exit', { code });
  process.on('SIGTERM', onSigterm);
  process.on('SIGINT', onSigint);
  process.once('exit', onProcessExit);
  record('verify.listener.start', { address: String(server.address() && typeof server.address() === 'object'
    ? (server.address() as { port: number }).port : 'unknown') });
  const stop = () => {
    clearInterval(interval);
    delay.disable();
    server.off('connection', onConnection);
    server.off('request', onRequest);
    process.off('SIGTERM', onSigterm);
    process.off('SIGINT', onSigint);
    process.off('exit', onProcessExit);
    record('verify.listener.stop');
  };
  server.once('close', stop);
  return stop;
}
