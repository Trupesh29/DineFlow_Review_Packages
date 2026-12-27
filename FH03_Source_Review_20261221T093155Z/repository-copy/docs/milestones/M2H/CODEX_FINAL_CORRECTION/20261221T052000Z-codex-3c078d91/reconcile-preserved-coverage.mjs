import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateCoverageMatrix, loadAndValidateRegistry } from '../../../../../scripts/verification/m2h/requirements-registry.mjs';
import { MANDATORY_ACCEPTANCE_STAGES } from '../../../../../scripts/verification/verify-m2.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const source = 'docs/evidence/verification-runs/M2/20261221T042529Z-8e58b14d';
const manifest = JSON.parse(readFileSync(path.join(root, source, 'manifest.json'), 'utf8'));
const original = JSON.parse(readFileSync(path.join(root, source, 'coverage-matrix.json'), 'utf8'));
const registry = loadAndValidateRegistry(path.join(root, 'docs/milestones/M2H/requirements-registry.json'), root);
const corrected = evaluateCoverageMatrix({ registry, stageResults: manifest.stages,
  requiredStageIds: MANDATORY_ACCEPTANCE_STAGES, profile: 'acceptance' });
const result = {
  checkedAt: new Date().toISOString(), source,
  parentStatus: manifest.status,
  isolatedStageStatus: manifest.stages.find((stage) => stage.id === 'm2g_isolated_scenarios')?.status ?? 'MISSING',
  original: { summary: original.summary, mandatoryBlockingGapsCount: original.mandatoryBlockingGapsCount },
  corrected: {
    summary: corrected.summary,
    mandatoryBlockingGapsCount: corrected.mandatoryBlockingGapsCount,
    acceptanceEligible: corrected.acceptanceEligible,
    ux: corrected.rows.find((row) => row.id === 'M2-UX-01')?.disposition,
    verification: corrected.rows.find((row) => row.id === 'M2-VER-01')?.disposition,
  },
};
writeFileSync(path.join(dir, 'preserved-coverage-reconciliation.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
