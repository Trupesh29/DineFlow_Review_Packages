import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = path.join(PACKAGE, 'evidence');
const afterLabel = process.argv[2] ?? 'phase3-after';
const before = JSON.parse(readFileSync(path.join(evidence, 'phase3-before-inventory.json'), 'utf8'));
const after = JSON.parse(readFileSync(path.join(evidence, `${afterLabel}-inventory.json`), 'utf8'));
const hostBefore = JSON.parse(readFileSync(path.join(evidence, 'host-preflight.json'), 'utf8'));
const hostAfter = JSON.parse(readFileSync(path.join(evidence, `host-${afterLabel}.json`), 'utf8'));
const changes = { databases: [], protectedTableFingerprints: [], containers: [], volumes: [], networks: [], hostListeners: [] };

for (const [container, oldState] of Object.entries(before.databases)) {
  const newState = after.databases[container];
  if (!newState) {
    changes.databases.push({ container, kind: 'postgres-container-missing' });
    continue;
  }
  for (const name of oldState.databases.filter((value) => !newState.databases.includes(value))) changes.databases.push({ container, database: name, kind: 'removed' });
  for (const name of newState.databases.filter((value) => !oldState.databases.includes(value))) changes.databases.push({ container, database: name, kind: 'added' });
  for (const [database, oldDb] of Object.entries(oldState.protected ?? {})) {
    const newDb = newState.protected?.[database];
    if (!newDb) {
      changes.protectedTableFingerprints.push({ container, database, kind: 'protected-db-missing' });
      continue;
    }
    const tables = new Set([...Object.keys(oldDb.tables ?? {}), ...Object.keys(newDb.tables ?? {})]);
    for (const table of tables) {
      if (JSON.stringify(oldDb.tables?.[table]) !== JSON.stringify(newDb.tables?.[table])) {
        changes.protectedTableFingerprints.push({ container, database, table, kind: 'fingerprint-changed' });
      }
    }
  }
}

function stableContainer(line) {
  const [id, name, image, state, , ports] = line.split('|');
  return { id, name, image, state, ports };
}
const oldContainers = before.containers.map(stableContainer).sort((a, b) => a.name.localeCompare(b.name));
const newContainers = after.containers.map(stableContainer).sort((a, b) => a.name.localeCompare(b.name));
if (JSON.stringify(oldContainers) !== JSON.stringify(newContainers)) changes.containers.push({ before: oldContainers, after: newContainers });
if (JSON.stringify(before.volumes) !== JSON.stringify(after.volumes)) changes.volumes.push({ beforeCount: before.volumes.length, afterCount: after.volumes.length });
if (JSON.stringify(before.networks) !== JSON.stringify(after.networks)) changes.networks.push({ before: before.networks, after: after.networks });

function stableListeners(items) {
  return items.map(({ LocalAddress, LocalPort, OwningProcess, ProcessName }) => ({ LocalAddress, LocalPort, OwningProcess, ProcessName }))
    .sort((a, b) => `${a.LocalAddress}:${a.LocalPort}:${a.OwningProcess}`.localeCompare(`${b.LocalAddress}:${b.LocalPort}:${b.OwningProcess}`));
}
const oldListeners = stableListeners(hostBefore.listeners ?? []);
const newListeners = stableListeners(hostAfter.listeners ?? []);
if (JSON.stringify(oldListeners) !== JSON.stringify(newListeners)) changes.hostListeners.push({ before: oldListeners, after: newListeners });

const result = {
  comparedAt: new Date().toISOString(),
  candidateSha: after.gitHead,
  before: before.timestamp,
  after: after.timestamp,
  protectedDatabaseListsAndTableFingerprintsUnchanged: changes.databases.length === 0 && changes.protectedTableFingerprints.length === 0,
  containerIdentitiesStatesAndPortsUnchanged: changes.containers.length === 0,
  volumesUnchanged: changes.volumes.length === 0,
  networksUnchanged: changes.networks.length === 0,
  hostListeningPortsAndProcessesUnchanged: changes.hostListeners.length === 0,
  changes,
};
result.pass = result.protectedDatabaseListsAndTableFingerprintsUnchanged
  && result.containerIdentitiesStatesAndPortsUnchanged
  && result.volumesUnchanged
  && result.networksUnchanged
  && result.hostListeningPortsAndProcessesUnchanged;
writeFileSync(path.join(evidence, `resource-comparison-${afterLabel}.json`), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
console.log(JSON.stringify(result, null, 2));
