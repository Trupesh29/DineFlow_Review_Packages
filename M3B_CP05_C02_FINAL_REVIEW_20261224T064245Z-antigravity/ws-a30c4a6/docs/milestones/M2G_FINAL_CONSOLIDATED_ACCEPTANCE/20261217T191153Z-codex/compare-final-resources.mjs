import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8').replace(/^\uFEFF/, ''));
const before = read('resource-after.json');
const after = read('resource-after-final-runs.json');
const databaseBaseline = read('fingerprint-after.json');
const fingerprints = read('fingerprint-after-final-runs.json');
const categories = ['containers', 'images', 'volumes', 'networks'];
const resourceChanges = {};
for (const category of categories) {
  const oldValues = new Set(before[category]);
  const newValues = new Set(after[category]);
  resourceChanges[category] = {
    added: [...newValues].filter((value) => !oldValues.has(value)),
    removed: [...oldValues].filter((value) => !newValues.has(value)),
  };
}
const listenerKey = (listener) => `${listener.address}|${listener.port}|${listener.process}`;
const beforeListeners = new Set(before.listeners.map(listenerKey));
const afterListeners = new Set(after.listeners.map(listenerKey));
resourceChanges.listeners = {
  added: [...afterListeners].filter((value) => !beforeListeners.has(value)),
  removed: [...beforeListeners].filter((value) => !afterListeners.has(value)),
  pidChanges: after.listeners.flatMap((listener) => {
    const previous = before.listeners.find((item) => listenerKey(item) === listenerKey(listener));
    return previous && previous.pid !== listener.pid
      ? [{ address: listener.address, port: listener.port, process: listener.process, beforePid: previous.pid, afterPid: listener.pid }]
      : [];
  }),
};
const protectedTags = [
  'm1-foundation-verified', 'm2b-verified', 'm2c-verified', 'm2d-verified',
  'm2e-verified', 'm2f-verified', 'r03-verified',
];
const tagMismatches = [];
for (const name of protectedTags) {
  for (const field of ['type', 'object', 'commit']) {
    if (before.tags?.[name]?.[field] !== after.tags?.[name]?.[field]) tagMismatches.push(`${name}.${field}`);
  }
}
const fileMismatches = Object.keys(before.files).filter((name) => before.files[name] !== after.files?.[name]);
const databaseListMismatches = Object.entries(fingerprints.databases).flatMap(([name, database]) =>
  JSON.stringify(databaseBaseline.databases[name]?.currentDatabaseList) === JSON.stringify(database.currentDatabaseList) ? [] : [name],
);
const result = {
  generatedAt: new Date().toISOString(),
  baselineAt: before.timestamp,
  finalSnapshotAt: after.timestamp,
  sourceShaBefore: before.head,
  sourceShaAfter: after.head,
  branchBefore: before.branch,
  branchAfter: after.branch,
  databaseBaselineAt: databaseBaseline.generatedAt,
  trackedDiffBefore: before.trackedDiff,
  trackedDiffAfter: after.trackedDiff,
  resourceChanges,
  protectedTagMismatches: tagMismatches,
  protectedFileHashMismatches: fileMismatches,
  protectedDatabaseFingerprint: fingerprints.summary,
  protectedDatabaseListMismatches: databaseListMismatches,
  note: 'Database names are compared to the immediate 2026-12-18 08:35 UTC final-M1/M2G snapshot. That snapshot already included the preserved older M1A disposable DB omitted from the original 2026-12-17 inventory. Protected database row fingerprints are separately checked against both historical hash methods. The new m2g-verified tag is created after this pre-freeze comparison and is verified separately against the accepted source SHA.',
};
result.passed = result.sourceShaBefore === result.sourceShaAfter
  && result.branchBefore === result.branchAfter
  && JSON.stringify(result.trackedDiffBefore) === JSON.stringify(result.trackedDiffAfter)
  && Object.values(resourceChanges).every((changes) => changes.added.length === 0 && changes.removed.length === 0)
  && tagMismatches.length === 0
  && fileMismatches.length === 0
  && databaseListMismatches.length === 0
  && fingerprints.summary.oldPreMatches === fingerprints.summary.tables
  && fingerprints.summary.oldPostMatches === fingerprints.summary.tables
  && fingerprints.summary.mismatches.length === 0;
writeFileSync(path.join(dir, 'resource-reconciliation.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({
  passed: result.passed,
  protectedTables: fingerprints.summary,
  resourceChanges,
  protectedTagMismatches: tagMismatches,
  protectedFileHashMismatches: fileMismatches,
}));
if (!result.passed) process.exitCode = 1;
