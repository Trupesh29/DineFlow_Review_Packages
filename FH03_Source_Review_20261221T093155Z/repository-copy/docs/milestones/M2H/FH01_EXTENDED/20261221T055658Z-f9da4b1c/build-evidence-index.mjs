import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const ownRel = path.relative(root, dir).replaceAll('\\', '/');
const provenance = JSON.parse(readFileSync(path.join(dir, 'source-provenance-current.json'), 'utf8'));
const ids = [
  '20261221T060457Z-569913bf', '20261221T060909Z-5878a9a7',
  '20261221T061039Z-9343f5dd', '20261221T062201Z-bc3e7699',
  '20261221T062558Z-ca99aae2', '20261221T063004Z-6a9bbbeb',
  '20261221T063343Z-204ddbf9',
];
const files = new Set();
const walk = (folder) => {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Evidence symlink rejected: ${full}`);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name !== 'EVIDENCE_INDEX.json') files.add(full);
  }
};
walk(dir);
for (const id of ids) walk(path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', id));
const add = (rel) => {
  if (/^(?:\/|[a-z]:)|(?:^|\/)\.\.(?:\/|$)/i.test(rel)) throw new Error(`Unsafe path: ${rel}`);
  const full = path.resolve(root, rel);
  if (!full.startsWith(`${root}${path.sep}`) || !existsSync(full) || !statSync(full).isFile()) {
    throw new Error(`Missing or unsafe artifact: ${rel}`);
  }
  files.add(full);
};
for (const rel of Object.keys(provenance.hashes)) add(rel);
add('docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/EVIDENCE_INDEX.json');
add('docs/milestones/M2H/CODEX_FINAL_CORRECTION/20261221T052000Z-codex-3c078d91/EVIDENCE_INDEX.json');
const artifacts = [...files].sort().map((full) => {
  const bytes = readFileSync(full);
  return { path: path.relative(root, full).replaceAll('\\', '/'), bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex') };
});
const index = { schemaVersion: 1, generatedAt: new Date().toISOString(),
  reviewedCandidate: provenance.reviewedCandidate, head: provenance.head, correctedCommit: null,
  verdict: 'M2 CONDITIONAL — F-H01 OPEN', ownEvidenceDirectory: ownRel,
  runs: { probe: '20261221T060457Z-569913bf', failedLauncher: '20261221T060909Z-5878a9a7',
    A: ids[2], B: ids.slice(3, 6), C: ids[6] }, count: artifacts.length,
  ownCount: artifacts.filter((row) => row.path.startsWith(`${ownRel}/`)).length,
  childCount: artifacts.filter((row) => row.path.startsWith('docs/evidence/verification-runs/M2G_RAMANAM/')).length,
  artifacts };
writeFileSync(path.join(dir, 'EVIDENCE_INDEX.json'), JSON.stringify(index, null, 2) + '\n');
console.log(JSON.stringify({ count: index.count, ownCount: index.ownCount, childCount: index.childCount }));
