import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const evidence = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../evidence');
const beforeLabel = process.argv[2] ?? 'checkpoint-before';
const afterLabel = process.argv[3] ?? 'after-f05';
const before = JSON.parse(readFileSync(path.join(evidence, `${beforeLabel}-inventory.json`), 'utf8'));
const after = JSON.parse(readFileSync(path.join(evidence, `${afterLabel}-inventory.json`), 'utf8'));
const keys = (items, nameIndex = 1) => items.map((line) => line.split('|')[nameIndex]).sort();
const comparison = {
  before: { timestamp: before.timestamp, gitHead: before.gitHead },
  after: { timestamp: after.timestamp, gitHead: after.gitHead },
  protectedTableDifferences: [],
  databaseDifferences: [],
  containerNameDifferences: [],
  volumeDifferences: [],
  networkNameDifferences: [],
};

for (const [container, prior] of Object.entries(before.databases)) {
  const current = after.databases[container];
  if (!current) {
    comparison.databaseDifferences.push({ container, kind: 'container-missing' });
    continue;
  }
  const priorDbNames = prior.databases ?? [];
  const currentDbNames = current.databases ?? [];
  for (const name of priorDbNames.filter((x) => !currentDbNames.includes(x))) comparison.databaseDifferences.push({ container, database: name, kind: 'removed' });
  for (const name of currentDbNames.filter((x) => !priorDbNames.includes(x))) comparison.databaseDifferences.push({ container, database: name, kind: 'added' });
  for (const [db, priorState] of Object.entries(prior.protected ?? {})) {
    const currentState = current.protected?.[db];
    if (!currentState) {
      comparison.protectedTableDifferences.push({ container, database: db, kind: 'database-missing' });
      continue;
    }
    if (priorState.absent !== currentState.absent) comparison.protectedTableDifferences.push({ container, database: db, kind: 'presence-changed' });
    const tablesBefore = priorState.tables ?? {};
    const tablesAfter = currentState.tables ?? {};
    for (const table of new Set([...Object.keys(tablesBefore), ...Object.keys(tablesAfter)])) {
      const a = tablesBefore[table];
      const b = tablesAfter[table];
      if (JSON.stringify(a) !== JSON.stringify(b)) comparison.protectedTableDifferences.push({ container, database: db, table, kind: 'fingerprint-changed' });
    }
  }
}

comparison.containerNameDifferences = [...new Set([...keys(before.containers), ...keys(after.containers)])]
  .filter((name) => !keys(before.containers).includes(name) || !keys(after.containers).includes(name));
comparison.volumeDifferences = [...new Set([...keys(before.volumes, 0), ...keys(after.volumes, 0)])]
  .filter((name) => !keys(before.volumes, 0).includes(name) || !keys(after.volumes, 0).includes(name));
comparison.networkNameDifferences = [...new Set([...keys(before.networks, 1), ...keys(after.networks, 1)])]
  .filter((name) => !keys(before.networks, 1).includes(name) || !keys(after.networks, 1).includes(name));

const suffix = afterLabel === 'after-f05' ? 'after-f05' : 'final';
writeFileSync(path.join(evidence, `inventory-comparison-${suffix}.json`), `${JSON.stringify(comparison, null, 2)}\n`);
console.log(JSON.stringify(comparison, null, 2));
