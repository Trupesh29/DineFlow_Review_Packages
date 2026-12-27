import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(ownDir, '../../../../');
const ownRel = path.relative(root, ownDir).replaceAll('\\', '/');
const parentRunId = '20261221T042529Z-8e58b14d';
const firstRunId = '20261221T040944Z-45b516c0';
const firstM1RunId = '20261221T040951Z-22203344';
const parentDir = path.join(root, 'docs/evidence/verification-runs/M2', parentRunId);
const parent = JSON.parse(readFileSync(path.join(parentDir, 'manifest.json'), 'utf8'));
const first = JSON.parse(readFileSync(path.join(root, 'docs/evidence/verification-runs/M2', firstRunId, 'manifest.json'), 'utf8'));
const files = new Set();
const walk = dir => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name !== 'EVIDENCE_INDEX.json') files.add(full);
  }
};
walk(ownDir);

const add = rel => {
  const full = path.join(root, rel);
  if (existsSync(full)) files.add(full);
};
for (const runId of [firstRunId, parentRunId]) {
  add(`docs/evidence/verification-runs/M2/${runId}/manifest.json`);
  add(`docs/evidence/verification-runs/M2/${runId}/coverage-matrix.json`);
  add(`docs/evidence/verification-runs/M2/${runId}/stage-state.json`);
}
for (const stage of first.stages ?? []) {
  if (stage.logRel) add(`docs/evidence/verification-runs/M2/${firstRunId}/${stage.logRel}`);
}
add(`docs/evidence/verification-runs/M1/${firstM1RunId}/manifest.json`);
add(`docs/evidence/verification-runs/M1/${firstM1RunId}/verify-m1.log`);
for (const stage of parent.stages ?? []) {
  if (stage.logRel) add(`docs/evidence/verification-runs/M2/${parentRunId}/${stage.logRel}`);
  if (!stage.childRunId) continue;
  const type = {
    m1_foundation_complete: 'M1',
    altorder_integration: 'M2F_ALT_ORDER',
    m2g_concurrent_master: 'M2G_RAMANAM',
    m2g_responsive_and_a11y: 'M2G_RAMANAM',
    m2d_browser: 'M2D_RAMANAM',
    m2e_browser: 'M2E_RAMANAM',
    m2f_browser: 'M2F_RAMANAM',
    m2f_upgrade: 'M2F_UPGRADE',
  }[stage.id];
  if (type) add(`docs/evidence/verification-runs/${type}/${stage.childRunId}/manifest.json`);
}
const master = parent.stages.find(x => x.id === 'm2g_concurrent_master');
if (master?.childRunId) {
  for (const name of ['financial-ledger.json', 'scenario-results.json', 'invariant-matrix.json']) {
    add(`docs/evidence/verification-runs/M2G_RAMANAM/${master.childRunId}/${name}`);
  }
  const shotDir = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', master.childRunId, 'screenshots');
  if (existsSync(shotDir)) for (const name of readdirSync(shotDir)) if (name.endsWith('.png')) files.add(path.join(shotDir, name));
}
const responsive = parent.stages.find(x => x.id === 'm2g_responsive_and_a11y');
if (responsive?.childRunId) {
  add(`docs/evidence/verification-runs/M2G_RAMANAM/${responsive.childRunId}/responsive-qa-results.json`);
  const shotDir = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', responsive.childRunId, 'screenshots');
  if (existsSync(shotDir)) for (const name of readdirSync(shotDir)) if (name.endsWith('.png')) files.add(path.join(shotDir, name));
}
const isolatedLog = path.join(parentDir, 'logs/m2g_isolated_scenarios.log');
if (existsSync(isolatedLog)) {
  const body = readFileSync(isolatedLog, 'utf8');
  for (const match of body.matchAll(/\[verify:m2g:scenario\] T[1-8] Evidence: (docs[\\/]+evidence[\\/]+verification-runs[\\/]+M2G_RAMANAM[\\/]+[0-9TZ-]+[a-f0-9]{8})/g)) {
    const rel = match[1].replaceAll('\\', '/');
    add(`${rel}/manifest.json`);
    add(`${rel}/scenario-T1.json`);
    add(`${rel}/api.log`);
    add(`${rel}/playwright-artifacts/.last-run.json`);
    add(`${rel}/playwright-artifacts/m2g-m2g-scenarios-M2G-Rama-df705-ional-Scenarios-Scenario-T1/error-context.md`);
  }
}
add('docs/milestones/M2H/evidence/MACHINE_EVIDENCE_INDEX.json');
add('docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/machine-evidence/m2f-populated-upgrade-manifest.json');

const rows = [...files].sort().map(full => {
  const data = readFileSync(full);
  return { path: path.relative(root, full).replaceAll('\\', '/'),
    bytes: statSync(full).size, sha256: createHash('sha256').update(data).digest('hex') };
});
const index = { schemaVersion: 1, generatedAt: new Date().toISOString(),
  acceptedCandidate: 'b557f417e8d34db0f647b8cfeef67c7614dbb4d7',
  verifiedHead: parent.provenance?.headSha,
  runIds: { firstFailed: firstRunId, recovered: parentRunId },
  ownEvidenceDirectory: ownRel, count: rows.length, artifacts: rows };
writeFileSync(path.join(ownDir, 'EVIDENCE_INDEX.json'), JSON.stringify(index, null, 2) + '\n');
console.log(JSON.stringify({ count: rows.length, own: rows.filter(x => x.path.startsWith(ownRel)).length,
  external: rows.filter(x => !x.path.startsWith(ownRel)).length }));
