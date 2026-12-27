import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const ownRel = path.relative(root, dir).replaceAll('\\', '/');
const source = JSON.parse(readFileSync(path.join(dir, 'source-provenance.json'), 'utf8'));
const files = new Set();
const walk = (folder) => {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name !== 'EVIDENCE_INDEX.json') files.add(full);
  }
};
walk(dir);
const add = (rel) => {
  if (/^(?:\/|[a-z]:)|(?:^|\/)\.\.(?:\/|$)/i.test(rel)) throw new Error(`Unsafe artifact path: ${rel}`);
  const full = path.join(root, rel);
  if (!existsSync(full) || !statSync(full).isFile()) throw new Error(`Missing artifact: ${rel}`);
  files.add(full);
};

for (const rel of Object.keys(source.hashes)) add(rel);
add('docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/EVIDENCE_INDEX.json');
const oldParent = 'docs/evidence/verification-runs/M2/20261221T042529Z-8e58b14d';
for (const name of ['manifest.json', 'coverage-matrix.json', 'logs/m2g_isolated_scenarios.log']) add(`${oldParent}/${name}`);
const oldChild = 'docs/evidence/verification-runs/M2G_RAMANAM/20261221T044301Z-0ac6f4d0';
for (const name of ['manifest.json', 'scenario-T1.json', 'api.log',
  'playwright-artifacts/m2g-m2g-scenarios-M2G-Rama-df705-ional-Scenarios-Scenario-T1/error-context.md']) add(`${oldChild}/${name}`);
const targeted = 'docs/evidence/verification-runs/M2/20261221T052528Z-ff383a84';
for (const name of ['manifest.json', 'coverage-matrix.json', 'stage-state.json', 'resource-reconciliation.json']) add(`${targeted}/${name}`);
const t1Runs = ['20261221T053212Z-8e10dd5b', '20261221T053329Z-e53ba2e7', '20261221T053415Z-692cb0a7'];
for (const runId of t1Runs) {
  const base = `docs/evidence/verification-runs/M2G_RAMANAM/${runId}`;
  for (const name of ['manifest.json', 'scenario-T1.json', 'api.log', 'nginx-proxy.log']) add(`${base}/${name}`);
}

const artifacts = [...files].sort().map((full) => {
  const bytes = readFileSync(full);
  return { path: path.relative(root, full).replaceAll('\\', '/'), bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex') };
});
const index = {
  schemaVersion: 1, generatedAt: new Date().toISOString(), reviewedCandidate: source.reviewedCandidate,
  currentHead: source.baselineHead, correctedCommit: null, ownEvidenceDirectory: ownRel,
  runs: { targeted: '20261221T052528Z-ff383a84', controlledProxy: '20261221T053146Z-9f89c3cd', t1Runs },
  count: artifacts.length, ownCount: artifacts.filter((row) => row.path.startsWith(`${ownRel}/`)).length,
  artifacts,
};
writeFileSync(path.join(dir, 'EVIDENCE_INDEX.json'), JSON.stringify(index, null, 2) + '\n');
console.log(JSON.stringify({ count: index.count, ownCount: index.ownCount,
  externalCount: index.count - index.ownCount }));
