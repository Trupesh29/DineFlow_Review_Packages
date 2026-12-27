import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  EvidenceValidationError,
  readAndVerifyFinalizedPackage,
} from './evidence-metadata.mjs';
import {
  createStage5ObservationTracker,
  evaluateDetailedCollectionRequest,
  mapCleanupResultToOutcome,
  resolveIntegratedOverallStatus,
  runObservedCommand,
  STAGE5_NAMESPACES,
} from './observability-adapter.mjs';
import { getTimingReportRelativePath } from './runtime-evidence.mjs';

function makeTempRoot(prefix = 'dineflow-int02-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createPermittedArtifact(root, runId, namespaceLabel, filename = 'timing.json', content = '{"ok":true}\n') {
  const invId = `${runId}-${namespaceLabel}`;
  const relPath = `diagnostics/${invId}/permitted-artifacts/${filename}`;
  mkdirSync(path.join(root, 'diagnostics', invId, 'permitted-artifacts'), { recursive: true });
  writeFileSync(path.join(root, relPath), content, 'utf8');
  return {
    artifactId: `art-${namespaceLabel}`,
    artifactType: 'TIMING_REPORT',
    status: 'PRESENT',
    relativePath: relPath,
    completeness: 'COMPLETE',
    captureSource: 'SYNTHETIC',
  };
}

test('IC03: distinct valid run/invocation identity and duplicate/mismatched rejection', () => {
  const root = makeTempRoot();
  try {
    assert.throws(
      () => createStage5ObservationTracker({ runRoot: root, runId: '../bad-run' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_IDENTIFIER',
    );
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic03' });
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    assert.equal(invId, 'run-ic03-http-stage5');
    assert.throws(
      () => tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:01.000Z' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'DUPLICATE_INVOCATION',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC04: invented HTTP/HTTPS labels produce independent namespaces with no cross-invocation artifact reuse', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic04' });
    const artHttp = createPermittedArtifact(root, 'run-ic04', STAGE5_NAMESPACES.HTTP);
    const artHttps = createPermittedArtifact(root, 'run-ic04', STAGE5_NAMESPACES.HTTPS);

    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [artHttp],
    });

    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTPS, { startedAtUtc: '2026-12-21T10:00:06.000Z' });
    // Cross-invocation artifact reuse must be rejected
    assert.throws(
      () =>
        tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTPS, {
          primaryOutcome: 'PASS',
          endedAtUtc: '2026-12-21T10:00:10.000Z',
          testDurationMs: 4000,
          artifacts: [artHttp],
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVOCATION_ISOLATION_VIOLATION',
    );

    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTPS, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:10.000Z',
      testDurationMs: 4000,
      artifacts: [artHttps],
    });

    const summary = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:11.000Z',
    });
    assert.equal(summary.finalized, true);
    assert.equal(summary.results.length, 2);
    assert.notEqual(summary.results[0].invocationId, summary.results[1].invocationId);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC05: synthetic complete primary/evidence/cleanup PASS produces finalized authoritative PASS', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic05' });
    const art = createPermittedArtifact(root, 'run-ic05', STAGE5_NAMESPACES.HTTP);
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });
    assert.equal(out.finalized, true);
    assert.equal(out.results[0].overallStatus, 'PASS');
    assert.equal(out.results[0].blocking, false);

    const pkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId });
    assert.equal(pkg.recomputedState.overallStatus, 'PASS');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC06: synthetic primary FAIL/ERROR remains failure even if evidence complete; evidence error does not erase primary', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic06' });
    const art = createPermittedArtifact(root, 'run-ic06', STAGE5_NAMESPACES.HTTP);
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'FAIL',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });
    assert.equal(out.finalized, true);
    assert.equal(out.results[0].overallStatus, 'FAIL');
    assert.equal(out.results[0].blocking, true);

    // Evidence error (tampered artifact before finalize) does not erase primary FAIL
    const root2 = makeTempRoot();
    try {
      const tracker2 = createStage5ObservationTracker({ runRoot: root2, runId: 'run-ic06b' });
      const art2 = createPermittedArtifact(root2, 'run-ic06b', STAGE5_NAMESPACES.HTTP);
      tracker2.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
      tracker2.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
        primaryOutcome: 'ERROR',
        endedAtUtc: '2026-12-21T10:00:05.000Z',
        testDurationMs: 5000,
        artifacts: [art2],
      });
      rmSync(path.join(root2, art2.relativePath));
      const out2 = tracker2.finalizeAfterCleanup({
        cleanupResult: { ok: true },
        finalizedAtUtc: '2026-12-21T10:00:06.000Z',
      });
      assert.equal(out2.finalized, false);
      assert.equal(out2.results[0].overallStatus, 'FAIL');
      assert.equal(out2.evidenceErrors[0].code, 'ARTIFACT_MISSING');
    } finally {
      rmSync(root2, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC07: synthetic TIMEOUT remains failure; unknown action timing null and no invented cause', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic07' });
    const art = createPermittedArtifact(root, 'run-ic07', STAGE5_NAMESPACES.HTTP);
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'TIMEOUT',
      endedAtUtc: null,
      testDurationMs: 60000,
      actionDurationMs: null,
      artifacts: [art],
    });
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:01:00.000Z',
    });
    assert.equal(out.results[0].overallStatus, 'FAIL');
    const pkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId });
    assert.equal(pkg.metadata.actionDurationMs, null);
    assert.equal(pkg.metadata.endedAtUtc, null);
    assert.equal(pkg.metadata.noteCode, 'TIMEOUT_ACTION_UNKNOWN');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC08: required absent/empty/missing evidence cannot PASS under REQUIRE_INDEX', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({
      runRoot: root,
      runId: 'run-ic08',
      evidencePolicy: 'REQUIRE_INDEX',
    });
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [],
    });
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });
    assert.equal(out.results[0].overallStatus, 'INCOMPLETE');
    assert.equal(out.results[0].blocking, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC09: same-size tampered or deleted synthetic artifact cannot PASS; authoritative read rejects', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic09' });
    const art = createPermittedArtifact(root, 'run-ic09', STAGE5_NAMESPACES.HTTP, 'rep.txt', 'original-1234');
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });

    // Same-size tamper after finalization
    writeFileSync(path.join(root, art.relativePath), 'tampered-1234', 'utf8');
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'PACKAGE_CONSISTENCY_MISMATCH',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC10 & IC11: cleanup FAIL, UNKNOWN, and NOT_RUN block PASS', () => {
  assert.equal(mapCleanupResultToOutcome({ ok: true }), 'PASS');
  assert.equal(mapCleanupResultToOutcome({ ok: false }), 'FAIL');
  assert.equal(mapCleanupResultToOutcome(null), 'UNKNOWN');
  assert.equal(mapCleanupResultToOutcome('NOT_RUN'), 'NOT_RUN');

  for (const [label, cleanupResult, expected] of [
    ['fail', { ok: false }, 'FAIL'],
    ['unknown', null, 'INCOMPLETE'],
    ['not-run', 'NOT_RUN', 'INCOMPLETE'],
  ]) {
    const root = makeTempRoot();
    try {
      const runId = `run-ic10-${label}`;
      const tracker = createStage5ObservationTracker({ runRoot: root, runId });
      const art = createPermittedArtifact(root, runId, STAGE5_NAMESPACES.HTTP);
      tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
      tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
        primaryOutcome: 'PASS',
        endedAtUtc: '2026-12-21T10:00:05.000Z',
        testDurationMs: 5000,
        artifacts: [art],
      });
      const out = tracker.finalizeAfterCleanup({
        cleanupResult,
        finalizedAtUtc: '2026-12-21T10:00:06.000Z',
      });
      assert.equal(out.results[0].overallStatus, expected);
      assert.equal(out.results[0].blocking, true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('IC12: missing finalization record is rejected; partial package not authoritative', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic12' });
    const art = createPermittedArtifact(root, 'run-ic12', STAGE5_NAMESPACES.HTTP);
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });

    // Remove finalization.json -> partial package must be rejected
    rmSync(path.join(root, 'diagnostics', invId, 'finalization.json'));
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'UNFINALIZED_PACKAGE',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC13: duplicate invocation/collision rejected and original bytes preserved', () => {
  const root = makeTempRoot();
  try {
    const tracker1 = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic13' });
    const art = createPermittedArtifact(root, 'run-ic13', STAGE5_NAMESPACES.HTTP);
    const invId = tracker1.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker1.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    tracker1.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:06.000Z' });
    const originalBytes = readFileSync(path.join(root, 'diagnostics', invId, 'finalization.json'), 'utf8');

    const tracker2 = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic13' });
    tracker2.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:05:00.000Z' });
    tracker2.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:05:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    const out2 = tracker2.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:05:06.000Z' });
    assert.equal(out2.finalized, false);
    assert.equal(out2.evidenceErrors[0].code, 'DUPLICATE_INVOCATION');
    assert.equal(readFileSync(path.join(root, 'diagnostics', invId, 'finalization.json'), 'utf8'), originalBytes);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC14: sensitive sentinel is not echoed in shared metadata, summaries, or errors', () => {
  const root = makeTempRoot();
  const sentinel = 'SECRET_SENTINEL_INT02_DO_NOT_ECHO';
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic14' });
    try {
      tracker.recordInvocationStart(sentinel, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
      assert.fail('Expected SECRET_SENTINEL_DETECTED');
    } catch (err) {
      assert.equal(err.code, 'SECRET_SENTINEL_DETECTED');
      assert.equal(err.message.includes(sentinel), false);
      assert.equal(JSON.stringify(err.details).includes(sentinel), false);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC15: unauthorized diagnostic collection request rejected or represented RESTRICTED', () => {
  const root = makeTempRoot();
  try {
    assert.throws(
      () => evaluateDetailedCollectionRequest({ invocationId: 'inv-1', authorized: false, strict: true }),
      (err) => err instanceof EvidenceValidationError && err.code === 'UNAUTHORIZED_COLLECTION',
    );

    const tracker = createStage5ObservationTracker({
      runRoot: root,
      runId: 'run-ic15',
      detailedCollectionAuthorized: false,
    });
    const invId = tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, {
      startedAtUtc: '2026-12-21T10:00:00.000Z',
    });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      detailedCollectionRequested: true,
      artifacts: [],
    });
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });
    assert.equal(out.results[0].overallStatus, 'INCOMPLETE');
    const pkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId });
    assert.equal(pkg.summary.artifactCounts.RESTRICTED, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IC16: unexecuted invocation accurately represented with null timings and no fabricated PASS', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-ic16' });
    const invId = tracker.recordUnexecutedInvocation(STAGE5_NAMESPACES.HTTPS);
    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:00:06.000Z',
    });
    assert.equal(out.finalized, true);
    assert.equal(out.results[0].executed, false);
    assert.equal(out.results[0].overallStatus, 'INCOMPLETE');

    const pkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: invId });
    assert.equal(pkg.metadata.startedAtUtc, null);
    assert.equal(pkg.metadata.endedAtUtc, null);
    assert.equal(pkg.metadata.testDurationMs, null);
    assert.equal(pkg.metadata.actionDurationMs, null);
    assert.equal(pkg.summary.artifactCounts.NOT_COLLECTED, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('R01-R04: resolveIntegratedOverallStatus enforces fail-closed outcome integration', () => {
  // R01: primary PASS + cleanup PASS + complete verified required evidence -> PASS
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: {
        finalized: true,
        results: [{ overallStatus: 'PASS', blocking: false }],
      },
    }),
    'PASS',
  );

  // R02: blocking INCOMPLETE/MISSING/RESTRICTED evidence cannot permit PASS
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: {
        finalized: true,
        results: [{ overallStatus: 'INCOMPLETE', blocking: true }],
      },
    }),
    'INCOMPLETE',
  );

  // R03: publication error, absent required observation, or unfinalized result cannot permit PASS
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: null,
      observabilityError: 'publication failed',
    }),
    'FAIL',
  );
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: null,
    }),
    'INCOMPLETE',
  );
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: { finalized: false, results: [{ overallStatus: 'PASS', blocking: false }] },
    }),
    'INCOMPLETE',
  );

  // R04: primary FAIL or cleanup FAIL/UNKNOWN remain non-PASS even if evidence PASS
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'FAIL',
      stage5InScope: true,
      observability: { finalized: true, results: [{ overallStatus: 'PASS', blocking: false }] },
    }),
    'FAIL',
  );
  assert.equal(
    resolveIntegratedOverallStatus({
      baseStatus: 'INCOMPLETE',
      stage5InScope: true,
      observability: { finalized: true, results: [{ overallStatus: 'PASS', blocking: false }] },
    }),
    'INCOMPLETE',
  );
});

test('R05: explicit foreign artifact invocation identity rejected; absent identity assigned', () => {
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-r05' });
    const art = createPermittedArtifact(root, 'run-r05', STAGE5_NAMESPACES.HTTP);
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });

    assert.throws(
      () =>
        tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
          primaryOutcome: 'PASS',
          endedAtUtc: '2026-12-21T10:00:05.000Z',
          testDurationMs: 5000,
          artifacts: [{ ...art, invocationId: 'foreign-inv-99' }],
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'IDENTITY_MISMATCH',
    );

    // Absent invocationId is assigned cleanly
    const invId = tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:06.000Z' });
    assert.equal(out.results[0].invocationId, invId);
    assert.equal(out.results[0].overallStatus, 'PASS');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('R06-R08: same-size mutation, deletion/resize, and caller descriptor mutation after completion rejected/isolated', () => {
  // R06: same-size mutation between completion and finalization
  const root1 = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root1, runId: 'run-r06' });
    const art = createPermittedArtifact(root1, 'run-r06', STAGE5_NAMESPACES.HTTP, 'rep.txt', 'orig-1234');
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    writeFileSync(path.join(root1, art.relativePath), 'muta-1234', 'utf8');
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:06.000Z' });
    assert.equal(out.finalized, false);
    assert.equal(out.evidenceErrors[0].code, 'ARTIFACT_CHANGED_AFTER_COMPLETION');
    assert.notEqual(out.results[0].overallStatus, 'PASS');
  } finally {
    rmSync(root1, { recursive: true, force: true });
  }

  // R07: deletion or size change between completion and finalization
  const root2 = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root2, runId: 'run-r07' });
    const art = createPermittedArtifact(root2, 'run-r07', STAGE5_NAMESPACES.HTTP, 'rep.txt', 'orig-1234');
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art],
    });
    rmSync(path.join(root2, art.relativePath));
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:06.000Z' });
    assert.equal(out.finalized, false);
    assert.equal(out.evidenceErrors[0].code, 'ARTIFACT_MISSING');
  } finally {
    rmSync(root2, { recursive: true, force: true });
  }

  // R08: caller descriptor mutation cannot rewrite completion snapshot
  const root3 = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root3, runId: 'run-r08' });
    const art = createPermittedArtifact(root3, 'run-r08', STAGE5_NAMESPACES.HTTP);
    const artifactsArg = [art];
    tracker.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    tracker.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'PASS',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: artifactsArg,
    });
    art.status = 'MISSING';
    artifactsArg.pop();
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:06.000Z' });
    assert.equal(out.finalized, true);
    assert.equal(out.results[0].overallStatus, 'PASS');
  } finally {
    rmSync(root3, { recursive: true, force: true });
  }
});

test('R09-R11: duplicate completion, unexecuted-to-completed, early failure, and outside-scope selection', () => {
  const root = makeTempRoot();
  try {
    // R09: duplicate completion rejected, first result preserved
    const t1 = createStage5ObservationTracker({ runRoot: root, runId: 'run-r09' });
    const art1 = createPermittedArtifact(root, 'run-r09', STAGE5_NAMESPACES.HTTP);
    t1.recordInvocationStart(STAGE5_NAMESPACES.HTTP, { startedAtUtc: '2026-12-21T10:00:00.000Z' });
    t1.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
      primaryOutcome: 'FAIL',
      endedAtUtc: '2026-12-21T10:00:05.000Z',
      testDurationMs: 5000,
      artifacts: [art1],
    });
    assert.throws(
      () =>
        t1.recordInvocationEnd(STAGE5_NAMESPACES.HTTP, {
          primaryOutcome: 'PASS',
          endedAtUtc: '2026-12-21T10:00:06.000Z',
          testDurationMs: 6000,
          artifacts: [art1],
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'DUPLICATE_COMPLETION',
    );
    const out1 = t1.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:07.000Z' });
    assert.equal(out1.results[0].overallStatus, 'FAIL');

    // R10: unexecuted-to-completed transition rejected; null timings preserved
    const t2 = createStage5ObservationTracker({ runRoot: root, runId: 'run-r10' });
    const unexecId = t2.recordUnexecutedInvocation(STAGE5_NAMESPACES.HTTPS);
    assert.throws(
      () =>
        t2.recordInvocationEnd(STAGE5_NAMESPACES.HTTPS, {
          primaryOutcome: 'PASS',
          endedAtUtc: '2026-12-21T10:00:05.000Z',
          testDurationMs: 5000,
          artifacts: [],
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TRANSITION',
    );
    const out2 = t2.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:07.000Z' });
    assert.equal(out2.results[0].overallStatus, 'INCOMPLETE');
    const pkg2 = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: unexecId });
    assert.equal(pkg2.metadata.startedAtUtc, null);

    // R11: early failure before any invocation starts accounts for expected invocations truthfully
    const t3 = createStage5ObservationTracker({ runRoot: root, runId: 'run-r11' });
    t3.ensureExpectedInvocationsRecorded([STAGE5_NAMESPACES.HTTP, STAGE5_NAMESPACES.HTTPS]);
    const out3 = t3.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:00:07.000Z' });
    assert.equal(out3.results.length, 2);
    assert.equal(out3.results[0].executed, false);
    assert.equal(out3.results[1].executed, false);
    assert.equal(out3.results[0].overallStatus, 'INCOMPLETE');

    // Outside-scope selection (stage5InScope: false) does not fabricate or block PASS
    assert.equal(
      resolveIntegratedOverallStatus({
        baseStatus: 'PASS',
        stage5InScope: false,
        observability: null,
      }),
      'PASS',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RR13 & RR17: both expected HTTP/HTTPS executed PASS with standard timing reports and cleanup PASS yield overall PASS', () => {
  const root = makeTempRoot();
  try {
    const runId = 'run-rr13';
    const tracker = createStage5ObservationTracker({ runRoot: root, runId });
    let tick = 1000;
    const mono = () => { tick += 250; return tick; };
    const utc = () => '2026-12-21T10:35:00.000Z';

    runObservedCommand({
      observer: tracker,
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () => {},
      nowUtc: utc,
      nowMonotonicMs: mono,
      captureSource: 'SYNTHETIC',
    });
    runObservedCommand({
      observer: tracker,
      namespaceLabel: STAGE5_NAMESPACES.HTTPS,
      executeCommand: () => {},
      nowUtc: utc,
      nowMonotonicMs: mono,
      captureSource: 'SYNTHETIC',
    });

    const out = tracker.finalizeAfterCleanup({
      cleanupResult: { ok: true },
      finalizedAtUtc: '2026-12-21T10:35:05.000Z',
    });
    assert.equal(out.finalized, true);
    assert.equal(out.results.length, 2);

    const status = resolveIntegratedOverallStatus({
      baseStatus: 'PASS',
      stage5InScope: true,
      observability: out,
      expectedInvocationIds: [`${runId}-${STAGE5_NAMESPACES.HTTP}`, `${runId}-${STAGE5_NAMESPACES.HTTPS}`],
    });
    assert.equal(status, 'PASS');

    // Distinct HTTP and HTTPS timing-report.json artifacts verified
    const httpPkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: `${runId}-${STAGE5_NAMESPACES.HTTP}` });
    const httpsPkg = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: `${runId}-${STAGE5_NAMESPACES.HTTPS}` });
    assert.notEqual(httpPkg.artifactIndex.artifacts[0].relativePath, httpsPkg.artifactIndex.artifacts[0].relativePath);
    assert.equal(httpPkg.artifactIndex.artifacts[0].relativePath, getTimingReportRelativePath(`${runId}-${STAGE5_NAMESPACES.HTTP}`));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RR14 & RR18 & RR19: missing expected invocation, duplicate/wrong ID, or tampered timing-report.json blocks PASS', () => {
  const root = makeTempRoot();
  try {
    const runId = 'run-rr18';
    // Missing HTTPS invocation -> blocks PASS
    const tracker = createStage5ObservationTracker({ runRoot: root, runId });
    runObservedCommand({
      observer: tracker,
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () => {},
      nowUtc: () => '2026-12-21T10:36:00.000Z',
      nowMonotonicMs: () => 1000,
      captureSource: 'SYNTHETIC',
    });
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:36:05.000Z' });
    assert.equal(
      resolveIntegratedOverallStatus({
        baseStatus: 'PASS',
        stage5InScope: true,
        observability: out,
        expectedInvocationIds: [`${runId}-${STAGE5_NAMESPACES.HTTP}`, `${runId}-${STAGE5_NAMESPACES.HTTPS}`],
      }),
      'INCOMPLETE',
    );

    // Tampered timing-report.json (empty/arbitrary JSON) after completion detected at finalization
    const root2 = makeTempRoot();
    try {
      const tracker2 = createStage5ObservationTracker({ runRoot: root2, runId: 'run-rr19' });
      runObservedCommand({
        observer: tracker2,
        namespaceLabel: STAGE5_NAMESPACES.HTTP,
        executeCommand: () => {},
        nowUtc: () => '2026-12-21T10:36:00.000Z',
        nowMonotonicMs: () => 1000,
        captureSource: 'SYNTHETIC',
      });
      const timingRel = getTimingReportRelativePath('run-rr19-http-stage5');
      writeFileSync(path.join(root2, timingRel), '{"arbitrary":true}\n', 'utf8');
      const out2 = tracker2.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:36:05.000Z' });
      assert.equal(out2.finalized, false);
      assert.equal(out2.evidenceErrors[0].code, 'UNKNOWN_FIELD');
    } finally {
      rmSync(root2, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RR15 & RR16 & RR22: observation exceptions never replace primary error, skip command, or block cleanup; unauthorized detailed collection stays RESTRICTED', () => {
  const root = makeTempRoot();
  try {
    // Inert observer that throws on start/end -> executeCommand still runs, primary error preserved, cleanup runs
    const primaryErr = new Error('PRIMARY_COMMAND_FAILURE');
    const recordedObsErrors = [];
    const faultyObserver = {
      recordInvocationStart() { throw new EvidenceValidationError('INVALID_TIMESTAMP', 'bad start'); },
      recordInvocationEnd() { throw new Error('unexpected end error'); },
      recordObservationError(ns, phase, err) {
        recordedObsErrors.push({ ns, phase, code: err.code ?? 'ERR' });
      },
    };

    let commandRan = false;
    let cleanupRan = false;
    try {
      runObservedCommand({
        observer: faultyObserver,
        namespaceLabel: STAGE5_NAMESPACES.HTTP,
        executeCommand: () => {
          commandRan = true;
          throw primaryErr;
        },
      });
      assert.fail('Expected primaryErr');
    } catch (caught) {
      assert.equal(caught, primaryErr);
    } finally {
      cleanupRan = true;
    }
    assert.equal(commandRan, true);
    assert.equal(cleanupRan, true);
    assert.equal(recordedObsErrors.length, 1);
    assert.equal(recordedObsErrors[0].phase, 'start');

    // Command succeeds, observer end throws -> command success preserved, observationErrors non-empty -> INCOMPLETE
    const tracker = createStage5ObservationTracker({
      runRoot: root,
      runId: 'run-rr16',
      detailedCollectionAuthorized: false,
    });
    const throwingEndObserver = {
      recordInvocationStart: tracker.recordInvocationStart,
      recordInvocationEnd() {
        throw new EvidenceValidationError('ATOMIC_PUBLISH_FAILED', 'simulated end error');
      },
      recordObservationError: tracker.recordObservationError,
    };
    assert.doesNotThrow(() =>
      runObservedCommand({
        observer: throwingEndObserver,
        namespaceLabel: STAGE5_NAMESPACES.HTTP,
        executeCommand: () => {},
        nowUtc: () => '2026-12-21T10:37:00.000Z',
        nowMonotonicMs: () => 1000,
      }),
    );
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:37:05.000Z' });
    assert.equal(out.finalized, false);
    assert.equal(out.observationErrors.length, 1);
    assert.equal(
      resolveIntegratedOverallStatus({
        baseStatus: 'PASS',
        stage5InScope: true,
        observability: out,
        expectedInvocationIds: ['run-rr16-http-stage5'],
      }),
      'INCOMPLETE',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RT-F02: clock, start/end, and reporting callback faults isolate primary command, preserve falsy/sentinel errors, and reach caller cleanup', () => {
  // 1. Start clock/observer + reporting callback both fail -> command still runs once; cleanup reached
  let runs1 = 0;
  let cleanup1 = false;
  try {
    runObservedCommand({
      observer: {
        recordInvocationStart() { throw new Error('START_BOOM'); },
        recordInvocationEnd() { assert.fail('Should not record end when start failed'); },
        recordObservationError() { throw new Error('REPORT_BOOM'); },
      },
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () => { runs1 += 1; },
      nowUtc: () => '2026-12-21T10:45:00.000Z',
      nowMonotonicMs: () => 100,
    });
  } finally {
    cleanup1 = true;
  }
  assert.equal(runs1, 1);
  assert.equal(cleanup1, true);

  // 2. End clock throws after command throws distinct sentinel Error -> exact primary error preserved; cleanup reached
  const primarySentinel = new Error('PRIMARY_SENTINEL');
  let runs2 = 0;
  let cleanup2 = false;
  let clockReads = 0;
  try {
    runObservedCommand({
      observer: {
        recordInvocationStart() {},
        recordInvocationEnd() { assert.fail('Should not reach end when end clock throws'); },
        recordObservationError() { throw new Error('END_REPORT_BOOM'); },
      },
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () => { runs2 += 1; throw primarySentinel; },
      nowUtc: () => '2026-12-21T10:45:00.000Z',
      nowMonotonicMs: () => {
        clockReads += 1;
        if (clockReads === 2) throw new Error('CLOCK_2_BOOM');
        return 100;
      },
    });
    assert.fail('Expected primarySentinel');
  } catch (caught) {
    assert.equal(caught, primarySentinel);
  } finally {
    cleanup2 = true;
  }
  assert.equal(runs2, 1);
  assert.equal(cleanup2, true);

  // 3. Thrown falsy values (null, 0, '') are preserved by identity, not mistaken for success
  for (const falsyVal of [null, 0, '']) {
    let cleanupFalsy = false;
    try {
      runObservedCommand({
        observer: { recordInvocationStart() {}, recordInvocationEnd() {}, recordObservationError() {} },
        namespaceLabel: STAGE5_NAMESPACES.HTTP,
        executeCommand: () => { throw falsyVal; },
        nowUtc: () => '2026-12-21T10:45:00.000Z',
        nowMonotonicMs: () => 100,
      });
      assert.fail('Expected falsy throw');
    } catch (caught) {
      assert.strictEqual(caught, falsyVal);
    } finally {
      cleanupFalsy = true;
    }
    assert.equal(cleanupFalsy, true);
  }

  // 4. Primary success with failed start observation recorded in tracker -> non-PASS (INCOMPLETE)
  const root = makeTempRoot();
  try {
    const tracker = createStage5ObservationTracker({ runRoot: root, runId: 'run-rtf02-obs' });
    const failingStartObserver = {
      recordInvocationStart() { throw new EvidenceValidationError('INVALID_TIMESTAMP', 'bad start'); },
      recordInvocationEnd: tracker.recordInvocationEnd,
      recordObservationError: tracker.recordObservationError,
    };
    let runs4 = 0;
    runObservedCommand({
      observer: failingStartObserver,
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () => { runs4 += 1; },
      nowUtc: () => '2026-12-21T10:45:00.000Z',
      nowMonotonicMs: () => 100,
    });
    assert.equal(runs4, 1);
    const out = tracker.finalizeAfterCleanup({ cleanupResult: { ok: true }, finalizedAtUtc: '2026-12-21T10:45:05.000Z' });
    assert.equal(out.finalized, false);
    assert.equal(
      resolveIntegratedOverallStatus({
        baseStatus: 'PASS',
        stage5InScope: true,
        observability: out,
        expectedInvocationIds: ['run-rtf02-obs-http-stage5'],
      }),
      'INCOMPLETE',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
