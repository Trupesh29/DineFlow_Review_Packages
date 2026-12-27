import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureResourceSnapshot, reconcileResourceSnapshots } from '../../../../../scripts/verification/m2h/resource-audit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const indexes = [
  'docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/EVIDENCE_INDEX.json',
  'docs/milestones/M2H/FH03_INDEPENDENT_DIAGNOSIS/20261221T085854Z-b3e6c1f8/EVIDENCE_INDEX.json',
  'docs/milestones/M2H/FH03_TARGETED_CORRECTION/20261221T090404Z-8e3f8ece/EVIDENCE_INDEX.json',
];
const indexResults = indexes.map((indexPath) => {
  const index = read(indexPath);
  const mismatches = [];
  for (const item of index.artifacts) {
    const full = path.resolve(root, item.path);
    if (!full.startsWith(`${root}${path.sep}`)) {
      mismatches.push({ path: item.path, reason: 'outside repository' });
      continue;
    }
    try {
      const bytes = readFileSync(full);
      if (bytes.length !== item.bytes || sha256(bytes) !== item.sha256) {
        mismatches.push({ path: item.path, reason: 'byte count or SHA-256 differs' });
      }
    } catch {
      mismatches.push({ path: item.path, reason: 'unreadable' });
    }
  }
  return { indexPath, checked: index.artifacts.length, mismatches };
});

const previous = read('docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/resource-after.json');
const current = await captureResourceSnapshot(root, { includeHistoricalFiles: true });
const reconciliation = reconcileResourceSnapshots(previous, current);
const differences = [...reconciliation.diffs];
for (const [port, state] of Object.entries(previous.ports)) {
  if (current.ports[port] !== state) differences.push(`PORT:${port}:${state}->${current.ports[port]}`);
}
const result = {
  capturedAt: current.capturedAt,
  indexes: indexResults,
  resources: {
    comparedTo: 'docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/resource-after.json',
    protectedTableCount: Object.values(current.protectedDatabases).reduce((n, db) => n + Object.keys(db.tables).length, 0),
    historicalFiles: current.historicalFiles,
    tags: current.tags,
    clusters: current.clusters,
    ports: current.ports,
    docker: current.docker,
    differences,
    schemaCatalogs: 'NOT RUN: this read-only audit compares table content, resource inventories, tags and historical files; no fresh schema catalog was captured.',
  },
};
writeFileSync(path.join(dir, 'audit-result.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({
  indexes: indexResults.map(({ indexPath, checked, mismatches }) => ({ indexPath, checked, mismatches: mismatches.length })),
  protectedTableCount: result.resources.protectedTableCount,
  historicalFiles: current.historicalFiles.checked,
  historicalMismatches: current.historicalFiles.mismatches.length,
  differences,
}));
if (indexResults.some((x) => x.mismatches.length) || differences.length) process.exitCode = 1;
