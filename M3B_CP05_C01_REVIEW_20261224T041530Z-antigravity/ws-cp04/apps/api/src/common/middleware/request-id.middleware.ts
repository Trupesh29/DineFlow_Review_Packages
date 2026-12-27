import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { sanitizeVerificationPath } from './verification-lifecycle.js';

export interface RequestWithId extends IncomingMessage {
  requestId?: string;
}

export function requestIdMiddleware(req: RequestWithId, res: ServerResponse, next: () => void): void {
  const incoming = req.headers['x-request-id'];
  const requestId = typeof incoming === 'string' && incoming.trim().length > 0 ? incoming.trim() : randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  if (process.env.DINEFLOW_VERIFY_LIFECYCLE === '1') {
    console.log(JSON.stringify({ event: 'verify.http.middleware-arrival', time: new Date().toISOString(),
      pid: process.pid, requestId: /^[a-f0-9]{32}$/i.test(requestId) ? requestId : 'invalid',
      method: req.method, path: sanitizeVerificationPath(req.url) }));
  }

  const startedAt = Date.now();
  res.on('finish', () => {
    const verificationLog = process.env.DINEFLOW_VERIFY_LIFECYCLE === '1';
    const entry = {
      level: res.statusCode >= 500 ? 'error' : 'info',
      requestId: verificationLog && !/^[a-f0-9]{32}$/i.test(requestId) ? 'invalid' : requestId,
      method: req.method,
      path: verificationLog ? sanitizeVerificationPath(req.url) : req.url,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    };
    console.log(JSON.stringify(entry));
  });

  next();
}
