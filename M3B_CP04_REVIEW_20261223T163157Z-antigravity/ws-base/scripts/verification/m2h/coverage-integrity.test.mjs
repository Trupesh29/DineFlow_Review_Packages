import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { evaluateCoverageMatrix, loadAndValidateRegistry } from './requirements-registry.mjs';
import { decideVerifyM2FinalStatus, MANDATORY_ACCEPTANCE_STAGES, ROOT } from '../verify-m2.mjs';

const registry = loadAndValidateRegistry(path.join(ROOT, 'docs/milestones/M2H/requirements-registry.json'), ROOT);
const allPassedStages = () => MANDATORY_ACCEPTANCE_STAGES.map((id) => id === 'm2f_upgrade'
  ? { id, status: 'REUSED_VALID', sourceSha: 'a'.repeat(40) }
  : { id, status: 'PASS', exitCode: 0 });
const evaluate = (stageResults, profile = 'acceptance') => evaluateCoverageMatrix({
  registry, stageResults, profile,
  requiredStageIds: profile === 'acceptance' || profile === 'full' ? MANDATORY_ACCEPTANCE_STAGES : [],
});

test('F-H02: failed isolated child prevents all-mandatory-verified coverage', () => {
  const stages = allPassedStages();
  Object.assign(stages.find((stage) => stage.id === 'm2g_isolated_scenarios'), { status: 'FAIL', exitCode: 1 });
  const matrix = evaluate(stages);
  assert.ok(matrix.mandatoryBlockingGapsCount > 0, 'failed mandatory browser gate must create a blocking gap');
  assert.equal(matrix.allMandatoryRequirementsVerified, false);
  assert.equal(matrix.acceptanceEligible, false);
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix }), 'FAIL');
  for (const id of ['M2-UX-01', 'M2-VER-01']) {
    const row = matrix.rows.find((req) => req.id === id);
    assert.equal(row.disposition, 'FAILED', `${id} must reflect the isolated browser failure`);
  }
});

test('F-H02: all required stages passing yields eligible coverage with honest fresh/mixed counts', () => {
  const stages = allPassedStages();
  const matrix = evaluate(stages);
  const mandatoryCount = registry.requirements.filter((req) => req.mandatory).length;
  assert.equal(matrix.totalRequirements, registry.requirements.length);
  assert.equal(matrix.summary.VERIFIED_FRESH + matrix.summary.VERIFIED_MIXED + matrix.summary.VERIFIED_REUSED, mandatoryCount);
  assert.equal(matrix.rows.find((req) => req.id === 'M1-INF-01').disposition, 'VERIFIED_MIXED');
  assert.equal(matrix.rows.find((req) => req.id === 'G05-REQ-11').disposition, 'DEFERRED_APPROVED');
  assert.equal(matrix.rows.find((req) => req.id === 'M2-UX-02').disposition, 'MANUAL_PENDING');
  assert.equal(matrix.mandatoryBlockingGapsCount, 0);
  assert.equal(matrix.stageGates.length, MANDATORY_ACCEPTANCE_STAGES.length);
  assert.equal(matrix.allMandatoryRequirementsVerified, true);
  assert.equal(matrix.acceptanceEligible, true);
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix }), 'PASS');
  assert.equal(evaluate(stages, 'targeted').acceptanceEligible, false);
  assert.equal(evaluate(stages, 'smoke').acceptanceEligible, false);
});

test('F-H02: failed, missing, skipped and interrupted isolated gates block acceptance', () => {
  for (const status of ['FAIL', 'MISSING', 'SKIPPED', 'INCOMPLETE']) {
    const stages = allPassedStages().filter((stage) => stage.id !== 'm2g_isolated_scenarios');
    if (status !== 'MISSING') stages.push({ id: 'm2g_isolated_scenarios', status });
    const matrix = evaluate(stages);
    assert.ok(matrix.mandatoryBlockingGapsCount > 0, status);
    assert.equal(matrix.acceptanceEligible, false, status);
    assert.equal(matrix.stageGates.find((gate) => gate.stageId === 'm2g_isolated_scenarios').status, status, status);
    for (const id of ['M2-UX-01', 'M2-VER-01']) {
      assert.equal(matrix.rows.find((req) => req.id === id).disposition, status === 'FAIL' ? 'FAILED' : 'PARTIAL', status);
    }
    const interruptedSignal = status === 'INCOMPLETE' ? 'SIGINT' : null;
    assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix, interruptedSignal }),
      interruptedSignal ? 'INCOMPLETE' : 'FAIL', status);
  }
});

test('F-H02: malformed stage evidence cannot return eligible coverage', () => {
  const variants = [
    (stages) => stages.push({ id: 'm2g_isolated_scenarios', status: 'PASS', exitCode: 0 }),
    (stages) => { stages.find((stage) => stage.id === 'm2g_isolated_scenarios').exitCode = 1; },
    (stages) => { stages.find((stage) => stage.id === 'm2g_isolated_scenarios').status = 'UNKNOWN'; },
    (stages) => { delete stages.find((stage) => stage.id === 'm2f_upgrade').sourceSha; },
    (stages) => stages.push({ status: 'PASS' }),
  ];
  for (const mutate of variants) {
    const stages = allPassedStages();
    mutate(stages);
    const matrix = evaluate(stages);
    assert.ok(matrix.mandatoryBlockingGapsCount > 0);
    assert.equal(matrix.acceptanceEligible, false);
    assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix }), 'FAIL');
    assert.ok(matrix.blockingGaps.some((gap) => gap.kind === 'MALFORMED_STAGE_EVIDENCE'));
  }
});

test('F-H02: controller exit and freeze policy stay closed on cleanup failure and interruption', () => {
  const matrix = evaluate(allPassedStages());
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix, cleanupError: new Error('cleanup failed') }), 'FAIL');
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix, primaryError: new Error('child failed') }), 'FAIL');
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix, interruptedSignal: 'SIGTERM' }), 'INCOMPLETE');
  assert.equal(decideVerifyM2FinalStatus({ policyEligible: true, matrix, dryRun: true }), 'DRY_RUN');
});
