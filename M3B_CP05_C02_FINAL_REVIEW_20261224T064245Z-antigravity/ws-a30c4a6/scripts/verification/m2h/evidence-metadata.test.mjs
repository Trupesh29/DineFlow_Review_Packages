import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  assertSafeContainedPath,
  assertSafeInvocationArtifactPath,
  assertSafeRelativePath,
  buildArtifactIndex,
  buildSanitizedSummary,
  EVIDENCE_SCHEMA_VERSION,
  evaluateOverallVerificationState,
  EvidenceValidationError,
  publishInvocationEvidence,
  readAndVerifyFinalizedPackage,
  validateEvidenceMetadata,
  verifyArtifactIndex,
  writeJsonAtomicNoOverwrite,
} from './evidence-metadata.mjs';

function makeTempRoot(prefix = 'dineflow-o08-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeValidMetadata(overrides = {}) {
  return {
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    runId: 'run-synth-001',
    invocationId: 'inv-synth-http-01',
    namespaceLabel: 'http-synthetic',
    evidencePolicy: 'REQUIRE_INDEX',
    recordedAtUtc: '2026-12-21T09:40:00.000Z',
    startedAtUtc: '2026-12-21T09:39:50.000Z',
    endedAtUtc: '2026-12-21T09:40:00.000Z',
    stageDurationMs: 10000,
    testDurationMs: 8500,
    actionDurationMs: 1200,
    primaryOutcome: 'PASS',
    evidenceOutcome: 'COMPLETE',
    cleanupOutcome: 'PASS',
    completeness: 'COMPLETE',
    events: [
      {
        eventId: 'evt-01',
        timestampUtc: '2026-12-21T09:39:51.000Z',
        elapsedMs: 1000,
        eventKind: 'TEST',
        outcome: 'PASS',
        completeness: 'COMPLETE',
        label: 'synthetic-step-1',
      },
    ],
    noteCode: 'SYNTHETIC_COMPLETE',
    ...overrides,
  };
}

function writePresentArtifactAndBuildIndex(root, runId, invocationId, filename = 'synthetic-report.txt', content = 'synthetic-timing-ok\n') {
  const artifactRel = `diagnostics/${invocationId}/${filename}`;
  mkdirSync(path.join(root, 'diagnostics', invocationId), { recursive: true });
  writeFileSync(path.join(root, artifactRel), content, 'utf8');
  const index = buildArtifactIndex({
    rootDir: root,
    runId,
    invocationId,
    generatedAtUtc: '2026-12-21T09:40:01.000Z',
    artifacts: [
      {
        artifactId: 'art-timing-01',
        invocationId,
        artifactType: 'TIMING_REPORT',
        status: 'PRESENT',
        relativePath: artifactRel,
        completeness: 'COMPLETE',
        captureSource: 'SYNTHETIC',
      },
    ],
  });
  return { artifactRel, index };
}

test('O01-O08: valid complete synthetic record, finalization, and deterministic index verification', () => {
  const root = makeTempRoot();
  try {
    const metadata = makeValidMetadata();
    const { index } = writePresentArtifactAndBuildIndex(root, metadata.runId, metadata.invocationId);

    const verified = verifyArtifactIndex({ rootDir: root, index });
    assert.equal(verified.valid, true);
    assert.equal(verified.verifiedPresentCount, 1);
    assert.equal(verified.issues.length, 0);

    const published = publishInvocationEvidence({ rootDir: root, metadata, artifactIndex: index });
    assert.equal(published.summary.overallStatus, 'PASS');
    assert.equal(published.summary.integrityVerified, true);
    assert.equal(published.summary.blocking, false);
    assert.ok(readFileSync(published.finalizationPath, 'utf8').includes('"constituents"'));

    const loaded = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: metadata.invocationId });
    assert.equal(loaded.recomputedState.overallStatus, 'PASS');
    assert.equal(loaded.recomputedState.integrityVerified, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('O02: legitimate partial timeout record preserves unknown action timing without inventing cause', () => {
  const timeoutRecord = validateEvidenceMetadata(
    makeValidMetadata({
      invocationId: 'inv-synth-timeout-01',
      endedAtUtc: null,
      stageDurationMs: 60500,
      testDurationMs: 60000,
      actionDurationMs: null,
      primaryOutcome: 'TIMEOUT',
      evidenceOutcome: 'PARTIAL',
      completeness: 'INCOMPLETE',
      events: [
        {
          eventId: 'evt-timeout-01',
          timestampUtc: null,
          elapsedMs: null,
          eventKind: 'ACTION',
          outcome: 'UNKNOWN',
          completeness: 'INCOMPLETE',
          label: 'unattributed-pending-action',
        },
      ],
      noteCode: 'TIMEOUT_ACTION_UNKNOWN',
    }),
  );

  assert.equal(timeoutRecord.actionDurationMs, null);
  assert.equal(timeoutRecord.endedAtUtc, null);
  assert.equal(timeoutRecord.events[0].elapsedMs, null);
  const state = evaluateOverallVerificationState(timeoutRecord);
  assert.equal(state.overallStatus, 'FAIL');
  assert.equal(state.blocking, true);
});

test('OBS-F01: integrity failure, same-size tamper, incomplete PRESENT, and absent/empty index cannot yield PASS', () => {
  const root = makeTempRoot();
  try {
    const metadata = makeValidMetadata({ invocationId: 'inv-f01' });
    const { artifactRel, index } = writePresentArtifactAndBuildIndex(root, metadata.runId, metadata.invocationId, 'rep.txt', 'original-1234');

    // Same-size changed bytes
    writeFileSync(path.join(root, artifactRel), 'tampered-1234', 'utf8');
    assert.throws(
      () => publishInvocationEvidence({ rootDir: root, metadata, artifactIndex: index }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INTEGRITY_CHECK_FAILED',
    );
    const stateTampered = evaluateOverallVerificationState(metadata, index, { rootDir: root });
    assert.equal(stateTampered.overallStatus, 'FAIL');
    assert.equal(stateTampered.integrityVerified, false);

    // Restore original bytes, test PRESENT with INCOMPLETE completeness
    writeFileSync(path.join(root, artifactRel), 'original-1234', 'utf8');
    const incompletePresentIndex = {
      ...index,
      artifacts: [{ ...index.artifacts[0], completeness: 'INCOMPLETE' }],
    };
    const checkInc = verifyArtifactIndex({ rootDir: root, index: incompletePresentIndex });
    assert.equal(checkInc.valid, false);
    assert.equal(checkInc.issues[0].code, 'ARTIFACT_INCOMPLETE');
    assert.equal(evaluateOverallVerificationState(metadata, incompletePresentIndex, { rootDir: root }).overallStatus, 'FAIL');

    // Empty or absent index when REQUIRE_INDEX is active cannot yield PASS
    assert.equal(evaluateOverallVerificationState(metadata, null).overallStatus, 'INCOMPLETE');
    const emptyIndex = buildArtifactIndex({
      rootDir: root,
      runId: metadata.runId,
      invocationId: metadata.invocationId,
      generatedAtUtc: '2026-12-21T09:40:01.000Z',
      artifacts: [],
    });
    assert.equal(evaluateOverallVerificationState(metadata, emptyIndex, { rootDir: root }).overallStatus, 'INCOMPLETE');

    // Explicit OPTIONAL_EMPTY allows PASS when no artifacts are required
    const optMeta = makeValidMetadata({ invocationId: 'inv-f01-opt', evidencePolicy: 'OPTIONAL_EMPTY' });
    assert.equal(evaluateOverallVerificationState(optMeta, null).overallStatus, 'PASS');

    // Malformed direct evaluator input rejected
    assert.throws(
      () => evaluateOverallVerificationState(metadata, { ...index, artifacts: [{ status: 'BOGUS' }] }),
      (err) => err instanceof EvidenceValidationError,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-F02: identity mismatch between metadata, artifactIndex, and entries is rejected', () => {
  const root = makeTempRoot();
  try {
    const metadata = makeValidMetadata({ runId: 'run-A', invocationId: 'inv-A' });
    const { index } = writePresentArtifactAndBuildIndex(root, 'run-B', 'inv-A');

    assert.throws(
      () => evaluateOverallVerificationState(metadata, index, { rootDir: root }),
      (err) => err instanceof EvidenceValidationError && err.code === 'IDENTITY_MISMATCH',
    );
    assert.throws(
      () => publishInvocationEvidence({ rootDir: root, metadata, artifactIndex: index }),
      (err) => err instanceof EvidenceValidationError && err.code === 'IDENTITY_MISMATCH',
    );

    const invMismatchIndex = { ...index, runId: 'run-A', invocationId: 'inv-B' };
    assert.throws(
      () => publishInvocationEvidence({ rootDir: root, metadata, artifactIndex: invMismatchIndex }),
      (err) => err instanceof EvidenceValidationError && err.code === 'IDENTITY_MISMATCH',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-F03: cleanup fail-closed matrix across all primary and cleanup outcomes', () => {
  const root = makeTempRoot();
  try {
    const { index } = writePresentArtifactAndBuildIndex(root, 'run-m', 'inv-m');
    const matrixCases = [
      { primary: 'PASS', completeness: 'COMPLETE', cleanup: 'PASS', expected: 'PASS' },
      { primary: 'PASS', completeness: 'COMPLETE', cleanup: 'FAIL', expected: 'FAIL' },
      { primary: 'PASS', completeness: 'COMPLETE', cleanup: 'UNKNOWN', expected: 'INCOMPLETE' },
      { primary: 'PASS', completeness: 'COMPLETE', cleanup: 'NOT_RUN', expected: 'INCOMPLETE' },
      { primary: 'FAIL', completeness: 'COMPLETE', cleanup: 'PASS', expected: 'FAIL' },
      { primary: 'FAIL', completeness: 'COMPLETE', cleanup: 'UNKNOWN', expected: 'FAIL' },
      { primary: 'TIMEOUT', completeness: 'INCOMPLETE', cleanup: 'PASS', expected: 'FAIL' },
      { primary: 'ERROR', completeness: 'INCOMPLETE', cleanup: 'PASS', expected: 'FAIL' },
      { primary: 'INCOMPLETE', completeness: 'INCOMPLETE', cleanup: 'PASS', expected: 'INCOMPLETE' },
      { primary: 'INCOMPLETE', completeness: 'INCOMPLETE', cleanup: 'FAIL', expected: 'FAIL' },
    ];

    for (const tc of matrixCases) {
      const meta = makeValidMetadata({
        runId: 'run-m',
        invocationId: 'inv-m',
        primaryOutcome: tc.primary,
        completeness: tc.completeness,
        cleanupOutcome: tc.cleanup,
        evidenceOutcome: 'COMPLETE',
        events: tc.primary === 'PASS' ? makeValidMetadata().events : [],
      });
      const state = evaluateOverallVerificationState(meta, index, { rootDir: root });
      assert.equal(state.overallStatus, tc.expected, `${tc.primary}+${tc.cleanup} -> ${tc.expected}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-F04: finalization contract, fault injection at boundaries, and collision preservation', () => {
  for (const stage of ['beforeMetadata', 'beforeArtifactIndex', 'beforeSanitizedSummary', 'beforeFinalization', 'beforeTempCleanup']) {
    const root = makeTempRoot();
    try {
      const metadata = makeValidMetadata({ invocationId: `inv-fault-${stage}` });
      const { index } = writePresentArtifactAndBuildIndex(root, metadata.runId, metadata.invocationId);

      assert.throws(
        () =>
          publishInvocationEvidence({
            rootDir: root,
            metadata,
            artifactIndex: index,
            faultInjector: (s) => {
              if (s === stage) throw new Error(`Injected fault at ${stage}`);
            },
          }),
      );

      // Authoritative reader must reject unfinalized package even if summary was written before finalization fault
      assert.throws(
        () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: metadata.invocationId }),
        (err) => err instanceof EvidenceValidationError && err.code === 'UNFINALIZED_PACKAGE',
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  // Standalone summary without finalization is rejected; collision with only finalization/index preserves bytes
  const root2 = makeTempRoot();
  try {
    const metadata = makeValidMetadata({ invocationId: 'inv-collision', evidencePolicy: 'OPTIONAL_EMPTY' });
    const pub = publishInvocationEvidence({ rootDir: root2, metadata });
    const origFin = readFileSync(pub.finalizationPath, 'utf8');

    assert.throws(
      () => publishInvocationEvidence({ rootDir: root2, metadata }),
      (err) => err instanceof EvidenceValidationError && err.code === 'DUPLICATE_INVOCATION',
    );
    assert.equal(readFileSync(pub.finalizationPath, 'utf8'), origFin);

    // Tamper summary after finalization -> reader detects hash mismatch
    rmSync(pub.summaryPath);
    writeFileSync(pub.summaryPath, '{"tampered":true}\n', 'utf8');
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root2, invocationId: metadata.invocationId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'FINALIZATION_HASH_MISMATCH',
    );
  } finally {
    rmSync(root2, { recursive: true, force: true });
  }
});

test('OBS-F05: invocation isolation, Windows unsafe segments, and symlink/junction rejection', (t) => {
  const root = makeTempRoot();
  const outside = makeTempRoot('dineflow-outside-');
  try {
    for (const unsafe of ['../escape.json', 'a/../b.json', '/abs/path.json', 'C:\\win\\path.json', 'a\\b.json', 'a/CON', 'a/file:stream', 'a/trailing.', 'a/trailing ', 'a/\x07bad']) {
      assert.throws(
        () => assertSafeRelativePath(unsafe),
        (err) => err instanceof EvidenceValidationError && err.code === 'UNSAFE_PATH',
      );
    }

    // Sibling invocation path rejected
    assert.throws(
      () => assertSafeInvocationArtifactPath('inv-1', 'diagnostics/inv-2/report.txt'),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVOCATION_ISOLATION_VIOLATION',
    );
    // Prefix collision rejected
    assert.throws(
      () => assertSafeInvocationArtifactPath('inv-1', 'diagnostics/inv-1-other/report.txt'),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVOCATION_ISOLATION_VIOLATION',
    );
    // Reserved constituent names rejected
    for (const reserved of ['metadata.json', 'artifact-index.json', 'sanitized-summary.json', 'finalization.json']) {
      assert.throws(
        () => assertSafeInvocationArtifactPath('inv-1', `diagnostics/inv-1/${reserved}`),
        (err) => err instanceof EvidenceValidationError && err.code === 'RESERVED_ARTIFACT_NAME',
      );
    }

    const linkPath = path.join(root, 'linked-dir');
    try {
      symlinkSync(outside, linkPath, process.platform === 'win32' ? 'junction' : 'dir');
    } catch (err) {
      t.diagnostic(`NOT TESTED: Symlink/junction creation unavailable (${err.code})`);
      return;
    }

    assert.throws(
      () => assertSafeContainedPath(root, 'linked-dir/payload.json'),
      (err) => err instanceof EvidenceValidationError && err.code === 'SYMLINK_REJECTED',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('OBS-F06: privacy contract rejects freeform note/label and secret sentinels without echoing', () => {
  const sentinelValue = 'SECRET_SENTINEL_DO_NOT_ECHO_9911';

  for (const badPayload of [
    makeValidMetadata({ token: sentinelValue }),
    makeValidMetadata({ note: 'freeform text' }),
    makeValidMetadata({ noteCode: sentinelValue }),
    makeValidMetadata({ invocationId: sentinelValue }),
    makeValidMetadata({
      events: [{ ...makeValidMetadata().events[0], label: `bad ${sentinelValue}` }],
    }),
  ]) {
    try {
      validateEvidenceMetadata(badPayload);
      assert.fail('Expected EvidenceValidationError');
    } catch (err) {
      assert.ok(err instanceof EvidenceValidationError);
      assert.equal(err.message.includes(sentinelValue), false);
      assert.equal(JSON.stringify(err.details).includes(sentinelValue), false);
    }
  }
});

test('OBS-F07: timing, real calendar dates, duration hierarchy, and outcome consistency', () => {
  // Rollover calendar date rejected
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ recordedAtUtc: '2026-02-31T00:00:00.000Z' })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TIMESTAMP',
  );
  // Inverted start/end rejected
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ startedAtUtc: '2026-12-21T10:00:00.000Z', endedAtUtc: '2026-12-21T09:00:00.000Z' })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  // testDurationMs > stageDurationMs rejected
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 100, testDurationMs: 200 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  // Contradictory PASS + INCOMPLETE rejected
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ primaryOutcome: 'PASS', completeness: 'INCOMPLETE' })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_OUTCOME',
  );
  // Non-PRESENT artifact with prohibited relativePath/byteCount/sha256 rejected
  const root = makeTempRoot();
  try {
    assert.throws(
      () =>
        verifyArtifactIndex({
          rootDir: root,
          index: {
            schemaVersion: EVIDENCE_SCHEMA_VERSION,
            runId: 'run-1',
            invocationId: 'inv-1',
            generatedAtUtc: '2026-12-21T09:40:00.000Z',
            artifacts: [
              {
                artifactId: 'art-nonpresent',
                invocationId: 'inv-1',
                artifactType: 'TRACE',
                status: 'RESTRICTED',
                relativePath: 'diagnostics/inv-1/secret.zip',
                byteCount: null,
                sha256: null,
                completeness: 'UNKNOWN',
                captureSource: 'REVIEWER',
              },
            ],
          },
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_INDEX_ENTRY',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('O04: separate invented HTTP/HTTPS labels maintain independent namespaces without network activity', () => {
  const root = makeTempRoot();
  try {
    const mHttp = makeValidMetadata({ invocationId: 'inv-http-label', namespaceLabel: 'http-synthetic', evidencePolicy: 'OPTIONAL_EMPTY' });
    const mHttps = makeValidMetadata({ invocationId: 'inv-https-label', namespaceLabel: 'https-synthetic', evidencePolicy: 'OPTIONAL_EMPTY' });
    const httpPub = publishInvocationEvidence({ rootDir: root, metadata: mHttp });
    const httpsPub = publishInvocationEvidence({ rootDir: root, metadata: mHttps });

    assert.notEqual(httpPub.finalizationPath, httpsPub.finalizationPath);
    assert.equal(httpPub.summary.namespaceLabel, 'http-synthetic');
    assert.equal(httpsPub.summary.namespaceLabel, 'https-synthetic');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('O03/O07: RESTRICTED and NOT_COLLECTED remain explicit and cannot be promoted to PASS', () => {
  const root = makeTempRoot();
  try {
    const metadata = makeValidMetadata({
      invocationId: 'inv-restricted-01',
      primaryOutcome: 'INCOMPLETE',
      evidenceOutcome: 'RESTRICTED',
      cleanupOutcome: 'PASS',
      completeness: 'INCOMPLETE',
      events: [],
      noteCode: 'RESTRICTED_ARTIFACT_PRESENT',
    });

    const index = buildArtifactIndex({
      rootDir: root,
      runId: metadata.runId,
      invocationId: metadata.invocationId,
      generatedAtUtc: '2026-12-21T09:42:00.000Z',
      artifacts: [
        {
          artifactId: 'art-restricted-trace',
          invocationId: metadata.invocationId,
          artifactType: 'TRACE',
          status: 'RESTRICTED',
          relativePath: null,
          completeness: 'UNKNOWN',
          captureSource: 'REVIEWER',
        },
        {
          artifactId: 'art-not-collected',
          invocationId: metadata.invocationId,
          artifactType: 'SERVICE_DIAGNOSTICS',
          status: 'NOT_COLLECTED',
          relativePath: null,
          completeness: 'INCOMPLETE',
          captureSource: 'HARNESS',
        },
      ],
    });

    const verifyRes = verifyArtifactIndex({ rootDir: root, index });
    assert.equal(verifyRes.valid, false);
    assert.deepEqual(
      verifyRes.issues.map((i) => i.code),
      ['ARTIFACT_RESTRICTED', 'ARTIFACT_NOT_COLLECTED'],
    );

    const state = evaluateOverallVerificationState(metadata, index, { rootDir: root });
    assert.equal(state.overallStatus, 'INCOMPLETE');
    assert.equal(state.blocking, true);
    assert.equal(state.artifactCounts.RESTRICTED, 1);
    assert.equal(state.artifactCounts.NOT_COLLECTED, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-R01: stale cached indexVerification is ignored; fresh rootDir verification or blocking INCOMPLETE required', () => {
  const root = makeTempRoot();
  try {
    const metadata = makeValidMetadata({ invocationId: 'inv-r01' });
    const { artifactRel, index } = writePresentArtifactAndBuildIndex(root, metadata.runId, metadata.invocationId, 'rep.txt', 'original-1234');
    const staleCheck = verifyArtifactIndex({ rootDir: root, index });

    // Valid fresh evidence passes
    const freshPass = evaluateOverallVerificationState(metadata, index, { rootDir: root });
    assert.equal(freshPass.overallStatus, 'PASS');
    assert.equal(freshPass.integrityVerified, true);

    // Missing verification context (no rootDir) must return blocking INCOMPLETE even with staleCheck
    const noRootState = evaluateOverallVerificationState(metadata, index, { indexVerification: staleCheck });
    assert.equal(noRootState.overallStatus, 'INCOMPLETE');
    assert.equal(noRootState.integrityVerified, false);
    assert.equal(noRootState.blocking, true);

    // Same-size tampered bytes with staleCheck + rootDir must FAIL
    writeFileSync(path.join(root, artifactRel), 'tampered-1234', 'utf8');
    const tamperedState = evaluateOverallVerificationState(metadata, index, { rootDir: root, indexVerification: staleCheck });
    assert.equal(tamperedState.overallStatus, 'FAIL');
    assert.equal(tamperedState.integrityVerified, false);

    // Mismatched index with same IDs (different hash) must FAIL
    writeFileSync(path.join(root, artifactRel), 'original-1234', 'utf8');
    const wrongHashSameIds = {
      ...index,
      artifacts: [{ ...index.artifacts[0], sha256: 'f'.repeat(64) }],
    };
    const mismatchState = evaluateOverallVerificationState(metadata, wrongHashSameIds, { rootDir: root, indexVerification: staleCheck });
    assert.equal(mismatchState.overallStatus, 'FAIL');
    assert.equal(mismatchState.integrityVerified, false);

    // Malformed supplied indexVerification cannot promote PASS without rootDir
    const malformedState = evaluateOverallVerificationState(metadata, index, { indexVerification: { valid: true } });
    assert.equal(malformedState.overallStatus, 'INCOMPLETE');
    assert.equal(malformedState.blocking, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-R02: authoritative reader rejects artifact tamper/deletion and contradictory summary, preserves valid FAIL/INCOMPLETE', () => {
  const root = makeTempRoot();
  try {
    // 1. Valid PASS package
    const passMeta = makeValidMetadata({ invocationId: 'inv-r02-pass' });
    const { artifactRel, index } = writePresentArtifactAndBuildIndex(root, passMeta.runId, passMeta.invocationId, 'rep.txt', 'original-1234');
    publishInvocationEvidence({ rootDir: root, metadata: passMeta, artifactIndex: index });
    const loadedPass = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: passMeta.invocationId });
    assert.equal(loadedPass.recomputedState.overallStatus, 'PASS');

    // Artifact modification after finalization -> PACKAGE_CONSISTENCY_MISMATCH
    writeFileSync(path.join(root, artifactRel), 'tampered-1234', 'utf8');
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: passMeta.invocationId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'PACKAGE_CONSISTENCY_MISMATCH',
    );

    // Artifact deletion after finalization -> PACKAGE_CONSISTENCY_MISMATCH
    rmSync(path.join(root, artifactRel));
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: passMeta.invocationId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'PACKAGE_CONSISTENCY_MISMATCH',
    );

    // 2. Valid finalized non-PASS (FAIL) package remains readable and consistent
    const failMeta = makeValidMetadata({
      invocationId: 'inv-r02-fail',
      primaryOutcome: 'FAIL',
      completeness: 'COMPLETE',
      events: [{ ...makeValidMetadata().events[0], outcome: 'FAIL' }],
    });
    const { index: failIndex } = writePresentArtifactAndBuildIndex(root, failMeta.runId, failMeta.invocationId);
    publishInvocationEvidence({ rootDir: root, metadata: failMeta, artifactIndex: failIndex });
    const loadedFail = readAndVerifyFinalizedPackage({ rootDir: root, invocationId: failMeta.invocationId });
    assert.equal(loadedFail.summary.overallStatus, 'FAIL');
    assert.equal(loadedFail.recomputedState.overallStatus, 'FAIL');

    // 3. Contradictory summary with matching constituent hashes in finalization.json -> rejected
    const badMeta = makeValidMetadata({ invocationId: 'inv-r02-contra', evidencePolicy: 'OPTIONAL_EMPTY' });
    const badSummary = {
      ...buildSanitizedSummary(badMeta),
      overallStatus: 'INCOMPLETE',
      blocking: true,
    };
    mkdirSync(path.join(root, 'diagnostics', badMeta.invocationId), { recursive: true });
    const metaRel = `diagnostics/${badMeta.invocationId}/metadata.json`;
    const sumRel = `diagnostics/${badMeta.invocationId}/sanitized-summary.json`;
    writeJsonAtomicNoOverwrite(root, metaRel, badMeta);
    writeJsonAtomicNoOverwrite(root, sumRel, badSummary);
    const hashFile = (rel) => {
      const buf = readFileSync(path.join(root, rel));
      return { relativePath: rel, byteCount: buf.byteLength, sha256: createHash('sha256').update(buf).digest('hex') };
    };
    writeJsonAtomicNoOverwrite(root, `diagnostics/${badMeta.invocationId}/finalization.json`, {
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      runId: badMeta.runId,
      invocationId: badMeta.invocationId,
      finalizedAtUtc: badMeta.recordedAtUtc,
      constituents: {
        metadata: hashFile(metaRel),
        sanitizedSummary: hashFile(sumRel),
        artifactIndex: null,
      },
    });
    assert.throws(
      () => readAndVerifyFinalizedPackage({ rootDir: root, invocationId: badMeta.invocationId }),
      (err) => err instanceof EvidenceValidationError && err.code === 'PACKAGE_CONSISTENCY_MISMATCH',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-R03: case-insensitive reserved constituent names and case-only duplicate paths are rejected', () => {
  const root = makeTempRoot();
  try {
    for (const reservedVariant of ['METADATA.JSON', 'Sanitized-Summary.json', 'Artifact-Index.JSON', 'FINALIZATION.json']) {
      assert.throws(
        () => assertSafeInvocationArtifactPath('inv-r03', `diagnostics/inv-r03/${reservedVariant}`),
        (err) => err instanceof EvidenceValidationError && err.code === 'RESERVED_ARTIFACT_NAME',
      );
    }

    // Ordinary distinct filenames succeed
    assert.equal(
      assertSafeInvocationArtifactPath('inv-r03', 'diagnostics/inv-r03/timing-a.json'),
      'diagnostics/inv-r03/timing-a.json',
    );

    // Case-only duplicate artifact paths rejected in buildArtifactIndex and verifyArtifactIndex
    const rel1 = 'diagnostics/inv-r03/Report.txt';
    const rel2 = 'diagnostics/inv-r03/report.txt';
    mkdirSync(path.join(root, 'diagnostics', 'inv-r03'), { recursive: true });
    writeFileSync(path.join(root, rel1), 'same-or-case-dup', 'utf8');
    if (rel1 !== rel2) {
      assert.throws(
        () =>
          buildArtifactIndex({
            rootDir: root,
            runId: 'run-r03',
            invocationId: 'inv-r03',
            generatedAtUtc: '2026-12-21T09:40:00.000Z',
            artifacts: [
              { artifactId: 'a1', invocationId: 'inv-r03', artifactType: 'SUMMARY', status: 'PRESENT', relativePath: rel1, completeness: 'COMPLETE', captureSource: 'SYNTHETIC' },
              { artifactId: 'a2', invocationId: 'inv-r03', artifactType: 'SUMMARY', status: 'PRESENT', relativePath: rel2, completeness: 'COMPLETE', captureSource: 'SYNTHETIC' },
            ],
          }),
        (err) => err instanceof EvidenceValidationError && err.code === 'DUPLICATE_ARTIFACT_PATH',
      );
    }

    const validSingle = buildArtifactIndex({
      rootDir: root,
      runId: 'run-r03',
      invocationId: 'inv-r03',
      generatedAtUtc: '2026-12-21T09:40:00.000Z',
      artifacts: [
        { artifactId: 'a1', invocationId: 'inv-r03', artifactType: 'SUMMARY', status: 'PRESENT', relativePath: rel1, completeness: 'COMPLETE', captureSource: 'SYNTHETIC' },
      ],
    });
    assert.throws(
      () =>
        verifyArtifactIndex({
          rootDir: root,
          index: {
            ...validSingle,
            artifacts: [
              validSingle.artifacts[0],
              { ...validSingle.artifacts[0], artifactId: 'a2', relativePath: rel2 },
            ],
          },
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'DUPLICATE_ARTIFACT_PATH',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('OBS-R04: timing hierarchy enforces all known pairs including action <= stage when test is null', () => {
  // Valid: all-null
  assert.doesNotThrow(() =>
    validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: null, testDurationMs: null, actionDurationMs: null })),
  );
  // Valid: boundary equality
  assert.doesNotThrow(() =>
    validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 100, testDurationMs: 100, actionDurationMs: 100 })),
  );
  // Valid: unknown intermediate with action <= stage
  assert.doesNotThrow(() =>
    validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 100, testDurationMs: null, actionDurationMs: 50 })),
  );
  // Invalid: stage=1, test=null, action=2
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 1, testDurationMs: null, actionDurationMs: 2 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  // Invalid: action > test
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 100, testDurationMs: 50, actionDurationMs: 60 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  // Invalid: test > stage
  assert.throws(
    () => validateEvidenceMetadata(makeValidMetadata({ stageDurationMs: 50, testDurationMs: 60, actionDurationMs: 10 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
});
