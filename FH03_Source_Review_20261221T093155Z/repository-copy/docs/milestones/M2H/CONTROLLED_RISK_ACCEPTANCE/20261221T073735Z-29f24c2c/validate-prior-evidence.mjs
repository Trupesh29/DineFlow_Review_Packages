import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const locations = [
  ['independent', 'docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/EVIDENCE_INDEX.json', 111],
  ['correction', 'docs/milestones/M2H/CODEX_FINAL_CORRECTION/20261221T052000Z-codex-3c078d91/EVIDENCE_INDEX.json', 84],
  ['extended', 'docs/milestones/M2H/FH01_EXTENDED/20261221T055658Z-f9da4b1c/EVIDENCE_INDEX.json', 163],
];
const expectedCorrectionSourceDeltas = new Set([
  'scripts/verification/m2g/proxy-diagnostics.mjs',
  'scripts/verification/m2g/proxy-diagnostics.test.mjs',
  'scripts/verification/m2g/verify-m2g-env.mjs',
  'scripts/verification/m2g/verify-m2g-scenario.mjs',
]);
const out = { checkedAt: new Date().toISOString(), indexes: {}, manifestSemantics: {} };
let failed = false;
for (const [name, rel, expectedCount] of locations) {
  const bytes = readFileSync(path.join(root, rel));
  const index = JSON.parse(bytes);
  const seen = new Set();
  const mismatched = [];
  for (const item of index.artifacts ?? []) {
    if (seen.has(item.path) || /^(?:\/|[a-z]:)|(?:^|\/)\.\.(?:\/|$)/i.test(item.path)) {
      mismatched.push({ path: item.path, reason: 'duplicate or unsafe path' }); continue;
    }
    seen.add(item.path);
    const full = path.resolve(root, item.path);
    if (!full.startsWith(`${root}${path.sep}`)) {
      mismatched.push({ path: item.path, reason: 'path escaped root' }); continue;
    }
    try {
      const actual = readFileSync(full);
      if (actual.length !== item.bytes || sha(actual) !== item.sha256) {
        mismatched.push({ path: item.path, reason: 'live size/SHA delta', actualSha256: sha(actual) });
      }
    } catch (err) { mismatched.push({ path: item.path, reason: String(err?.message ?? err) }); }
  }
  const expectedDeltas = name === 'correction' && mismatched.length === 4
    && mismatched.every((row) => expectedCorrectionSourceDeltas.has(row.path))
    && expectedCorrectionSourceDeltas.size === new Set(mismatched.map((row) => row.path)).size;
  const pass = index.count === expectedCount && index.artifacts?.length === expectedCount
    && (mismatched.length === 0 || expectedDeltas);
  out.indexes[name] = { indexPath: rel, indexSha256: sha(bytes), indexed: index.artifacts?.length ?? null,
    matching: (index.artifacts?.length ?? 0) - mismatched.length,
    expectedLiveSourceDeltas: expectedDeltas ? mismatched : [],
    unexpected: expectedDeltas ? [] : mismatched, pass };
  if (!pass) failed = true;
}
const extendedManifest = JSON.parse(readFileSync(path.join(root,
  'docs/milestones/M2H/FH01_EXTENDED/20261221T055658Z-f9da4b1c/manifest.json'), 'utf8'));
const priorParent = JSON.parse(readFileSync(path.join(root,
  'docs/evidence/verification-runs/M2/20261221T042529Z-8e58b14d/manifest.json'), 'utf8'));
out.manifestSemantics = {
  extendedVerdict: extendedManifest.verdict,
  extendedCorrectedCommit: extendedManifest.correctedCommit,
  extendedFullAcceptance: extendedManifest.mandatoryFullAcceptance,
  historicalParentStatus: priorParent.finalStatus ?? priorParent.status ?? null,
};
if (extendedManifest.verdict !== 'M2 CONDITIONAL — F-H01 OPEN'
    || extendedManifest.correctedCommit !== null
    || extendedManifest.mandatoryFullAcceptance !== 'NOT_RUN_STOP_RULE'
    || !['FAIL', 'FAILED'].includes(out.manifestSemantics.historicalParentStatus)) failed = true;
out.passed = !failed;
writeFileSync(path.join(dir, 'prior-evidence-integrity.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ passed: out.passed, indexes: Object.fromEntries(Object.entries(out.indexes)
  .map(([name, row]) => [name, { indexed: row.indexed, matching: row.matching,
    expectedSourceDeltas: row.expectedLiveSourceDeltas.length, unexpected: row.unexpected.length, pass: row.pass }])),
  manifestSemantics: out.manifestSemantics }));
if (failed) process.exitCode = 1;
