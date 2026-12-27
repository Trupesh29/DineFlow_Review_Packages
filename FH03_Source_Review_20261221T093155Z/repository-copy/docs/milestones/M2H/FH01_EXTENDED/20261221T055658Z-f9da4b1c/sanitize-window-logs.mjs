import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeProxyLogLine } from '../../../../../scripts/verification/m2g/proxy-diagnostics.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const runs = [
  '20261221T060457Z-569913bf', '20261221T060909Z-5878a9a7',
  '20261221T061039Z-9343f5dd', '20261221T062201Z-bc3e7699',
  '20261221T062558Z-ca99aae2', '20261221T063004Z-6a9bbbeb',
  '20261221T063343Z-204ddbf9',
];
const known = new Set(['api','v1','auth','me','health','ready','live','kitchen','stations','tasks',
  'orders','restaurant','tables','menu','guest','sessions','billing','receipt','receipts',
  'service-requests','operations','socket.io','ops','owner','waiter','cashier','staff',
  'floor','requests','bills','payments','items','adjustments','summary','checkout','settle',
  'start','complete','clean','activate','verify','accept','login','logout','revoke']);
const pathSafe = (raw) => {
  try { return '/' + new URL(raw, 'http://verification.invalid').pathname.split('/').filter(Boolean)
    .slice(0, 12).map((part) => known.has(part.toLowerCase()) ? part.toLowerCase() : ':param').join('/'); }
  catch { return '[invalid-path]'; }
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const records = [];
for (const runId of runs) {
  const base = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', runId);
  for (const name of ['api.log', 'nginx-proxy.log']) {
    const file = path.join(base, name);
    const original = readFileSync(file);
    const lines = original.toString('utf8').split(/\r?\n/);
    let changedLines = 0;
    const sanitized = lines.map((line) => {
      let next = line;
      if (name === 'api.log' && line.startsWith('{')) {
        try {
          const row = JSON.parse(line);
          if (typeof row.path === 'string') row.path = pathSafe(row.path);
          next = JSON.stringify(row);
        } catch { /* preserve non-JSON log line */ }
      }
      if (name === 'nginx-proxy.log') next = sanitizeProxyLogLine(next);
      if (next !== line) changedLines++;
      return next;
    });
    const cleaned = Buffer.from(sanitized.join('\n'));
    if (!cleaned.equals(original)) writeFileSync(file, cleaned);
    const cleanText = cleaned.toString('utf8');
    if (/tbl_[A-Za-z0-9_-]+|\bqrId=|\?token=|\?secret=/i.test(cleanText)) {
      throw new Error(`Sensitive URL marker remained in ${runId}/${name}`);
    }
    records.push({ runId, file: name, changedLines,
      originalBytes: original.length, originalSha256: sha(original),
      retainedBytes: cleaned.length, retainedSha256: sha(cleaned) });
  }
}
writeFileSync(path.join(dir, 'window-log-sanitization.json'), JSON.stringify({
  time: new Date().toISOString(), scope: 'new F-H01 window API and proxy logs only', records,
}, null, 2) + '\n');
console.log(JSON.stringify(records.map((r) => ({ runId: r.runId, file: r.file, changedLines: r.changedLines }))));
