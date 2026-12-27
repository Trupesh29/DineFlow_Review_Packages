import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureResourceSnapshot } from '../../../../../scripts/verification/m2h/resource-audit.mjs';

const phase = process.argv[2];
if (!['before', 'after'].includes(phase)) throw new Error('Expected before or after');
const evidenceDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(evidenceDir, '../../../../..');
const run = (bin, args) => execFileSync(bin, args, { cwd: root, encoding: 'utf8' }).trim();
const snapshot = await captureResourceSnapshot(root, { includeHistoricalFiles: true });
snapshot.extra = {
  headSha: run('git', ['rev-parse', 'HEAD']),
  trackedStatus: run('git', ['status', '--short', '--untracked-files=no']),
  dockerImages: run('docker', ['image', 'ls', '--format', '{{.ID}}|{{.Repository}}:{{.Tag}}']).split(/\r?\n/).filter(Boolean).sort(),
  pdfSha256: createHash('sha256').update(readFileSync(path.join(root, 'Ramanam_Menu.pdf'))).digest('hex'),
};
const file = path.join(evidenceDir, `resource-${phase}.json`);
writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n');
console.log(JSON.stringify({ phase, capturedAt: snapshot.capturedAt,
  databases: Object.fromEntries(Object.entries(snapshot.clusters).map(([k, v]) => [k, v.databases.length])),
  protectedTables: Object.values(snapshot.protectedDatabases).reduce((n, v) => n + Object.keys(v.tables).length, 0),
  historicalFiles: snapshot.historicalFiles.checked,
  historicalMismatches: snapshot.historicalFiles.mismatches.length,
  tags: Object.keys(snapshot.tags).length,
  trackedClean: snapshot.extra.trackedStatus === '' }));
