import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const runs = [
  '20261221T060457Z-569913bf',
  '20261221T060909Z-5878a9a7',
  '20261221T061039Z-9343f5dd',
  '20261221T062201Z-bc3e7699',
  '20261221T062558Z-ca99aae2',
  '20261221T063004Z-6a9bbbeb',
  '20261221T063343Z-204ddbf9',
];
const allowed = /^\d+\|(create|start|die|destroy|kill|stop|restart|oom|health_status: (?:healthy|unhealthy))\|[a-zA-Z0-9_.-]+$/;
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const records = [];
for (const runId of runs) {
  const file = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', runId, 'docker-events.log');
  const original = readFileSync(file);
  const lines = original.toString('utf8').split(/\r?\n/).filter(Boolean);
  const kept = lines.filter((line) => allowed.test(line));
  const clean = Buffer.from(`${kept.join('\n')}\n`);
  if (clean.length !== original.length || !clean.equals(original)) writeFileSync(file, clean);
  records.push({ runId, originalBytes: original.length, originalSha256: sha(original),
    originalEvents: lines.length, retainedBytes: clean.length, retainedSha256: sha(clean),
    retainedLifecycleEvents: kept.length, removedExecAndOtherEvents: lines.length - kept.length });
}
writeFileSync(path.join(dir, 'docker-event-sanitization.json'), JSON.stringify({
  time: new Date().toISOString(), rule: 'Only container lifecycle and health actions, with names; no exec commands or attributes', records,
}, null, 2) + '\n');
console.log(JSON.stringify(records.map((r) => ({ runId: r.runId, kept: r.retainedLifecycleEvents,
  removed: r.removedExecAndOtherEvents }))));
