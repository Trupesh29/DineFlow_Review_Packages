import { closeSync, openSync, writeSync } from 'node:fs';
import { redactSensitiveText } from '../m2h/provenance.mjs';

export function sanitizeProxyLogLine(line) {
  return redactSensitiveText(String(line))
    .replace(/\btbl_[A-Za-z0-9_-]+\b/g, ':tableQr')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, ':id')
    .replace(/(\b(?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s+\/[^?\s"']*)\?[^\s"']*/gi, '$1?[REDACTED]')
    .replace(/(https?:\/\/[^?\s"']+)\?[^\s"']*/gi, '$1?[REDACTED]')
    .replace(/\b(Cookie|Authorization|X-CSRF-Token):\s*[^"\r\n]+/gi, '$1: [REDACTED]');
}

export function captureProxyOutput(child, logPath) {
  const fd = openSync(logPath, 'wx');
  const pending = { stdout: '', stderr: '' };
  let error = null;
  let closed = false;
  let resolveClosed;
  const closedPromise = new Promise((resolve) => { resolveClosed = resolve; });

  const writeLine = (source, line) => {
    try {
      writeSync(fd, `[${source}] ${sanitizeProxyLogLine(line)}\n`);
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  };
  for (const source of ['stdout', 'stderr']) {
    child[source].on('data', (chunk) => {
      pending[source] += chunk.toString('utf8');
      let newline;
      while ((newline = pending[source].indexOf('\n')) >= 0) {
        writeLine(source, pending[source].slice(0, newline).replace(/\r$/, ''));
        pending[source] = pending[source].slice(newline + 1);
      }
    });
  }
  child.once('error', (err) => { error = err.message; });
  child.once('close', () => {
    for (const source of ['stdout', 'stderr']) {
      if (pending[source]) writeLine(source, pending[source]);
    }
    try { closeSync(fd); } catch (err) { error = err instanceof Error ? err.message : String(err); }
    closed = true;
    resolveClosed();
  });
  return { get error() { return error; }, get closed() { return closed; }, closedPromise };
}
