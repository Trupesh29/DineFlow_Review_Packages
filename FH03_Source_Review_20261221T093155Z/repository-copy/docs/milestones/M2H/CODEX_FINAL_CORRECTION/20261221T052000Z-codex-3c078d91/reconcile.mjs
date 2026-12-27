import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reconcileResourceSnapshots } from '../../../../../scripts/verification/m2h/resource-audit.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
const before = load('resource-before.json');
const after = load('resource-after.json');
const beforeSchema = load('schema-before.json');
const afterSchema = load('schema-after.json');
const resource = reconcileResourceSnapshots(before, after);
const diffs = [...resource.diffs];
for (const [key, record] of Object.entries(beforeSchema.records)) {
  if (afterSchema.records[key]?.sha256 !== record.sha256) diffs.push(`SCHEMA_CATALOG:${key}`);
}
if (JSON.stringify(before.ports) !== JSON.stringify(after.ports)) diffs.push('LISTENING_PORTS');
if (JSON.stringify(before.extra.dockerImages) !== JSON.stringify(after.extra.dockerImages)) diffs.push('DOCKER_IMAGES');
if (before.extra.pdfSha256 !== after.extra.pdfSha256) diffs.push('RAMANAM_MENU_PDF');
const result = {
  checkedAt: new Date().toISOString(),
  beforeCapturedAt: before.capturedAt,
  afterCapturedAt: after.capturedAt,
  protectedTables: Object.values(before.protectedDatabases).reduce((n, db) => n + Object.keys(db.tables).length, 0),
  protectedDatabaseCatalogs: Object.keys(beforeSchema.records).length,
  historicalFiles: before.historicalFiles.checked,
  verifiedTags: Object.keys(before.tags).length,
  pdfSha256: before.extra.pdfSha256,
  trackedWorkingTreeChangedByAuthorizedCorrections: after.extra.trackedStatus !== before.extra.trackedStatus,
  passed: diffs.length === 0,
  diffs,
};
writeFileSync(path.join(dir, 'resource-reconciliation.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
