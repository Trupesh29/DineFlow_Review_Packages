import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EvidenceValidationError } from './evidence-metadata.mjs';
import {
  emitStandardTimingReport,
  getTimingReportRelativePath,
  readAndVerifyStandardTimingReport,
  TIMING_REPORT_SCHEMA_VERSION,
  validateStandardTimingReport,
} from './runtime-evidence.mjs';

function makeTempRoot(prefix = 'dineflow-rt04-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeValidTimingReport(overrides = {}) {
  return {
    schemaVersion: TIMING_REPORT_SCHEMA_VERSION,
    runId: 'run-rt-01',
    invocationId: 'run-rt-01-http-stage5',
    namespaceLabel: 'http-stage5',
    captureSource: 'SYNTHETIC',
    executed: true,
    startedAtUtc: '2026-12-21T10:30:00.000Z',
    endedAtUtc: '2026-12-21T10:30:05.000Z',
    commandDurationMs: 5000,
    testDurationMs: null,
    actionDurationMs: null,
    primaryOutcome: 'PASS',
    completeness: 'COMPLETE',
    ...overrides,
  };
}

test('RR05 & RR09 & RR10: genuine command boundary observations yield validated timing-report.json with null test/action', () => {
  const root = makeTempRoot();
  try {
    const report = makeValidTimingReport();
    const emitted = emitStandardTimingReport({ rootDir: root, report });
    assert.equal(emitted.relativePath, 'diagnostics/run-rt-01-http-stage5/permitted-artifacts/timing-report.json');
    assert.equal(emitted.artifactDescriptor.status, 'PRESENT');

    const verified = readAndVerifyStandardTimingReport({
      rootDir: root,
      invocationId: 'run-rt-01-http-stage5',
      expectedRunId: 'run-rt-01',
    });
    assert.equal(verified.commandDurationMs, 5000);
    assert.equal(verified.testDurationMs, null);
    assert.equal(verified.actionDurationMs, null);
    assert.equal(verified.primaryOutcome, 'PASS');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RR06 & RR07: missing, empty, or arbitrary hashed timing-report.json is rejected semantically', () => {
  const root = makeTempRoot();
  try {
    const invId = 'run-rt-07-http-stage5';
    // Missing file
    assert.throws(
      () => readAndVerifyStandardTimingReport({ rootDir: root, invocationId: invId, expectedRunId: 'run-rt-07' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'ARTIFACT_MISSING',
    );

    // Empty file
    const rel = getTimingReportRelativePath(invId);
    mkdirSync(path.join(root, path.dirname(rel)), { recursive: true });
    writeFileSync(path.join(root, rel), '', 'utf8');
    assert.throws(
      () => readAndVerifyStandardTimingReport({ rootDir: root, invocationId: invId, expectedRunId: 'run-rt-07' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TIMING_REPORT',
    );

    // Arbitrary non-schema JSON
    writeFileSync(path.join(root, rel), '{"arbitrary":true}\n', 'utf8');
    assert.throws(
      () => readAndVerifyStandardTimingReport({ rootDir: root, invocationId: invId, expectedRunId: 'run-rt-07' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'UNKNOWN_FIELD',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RR08: disallowed fields and secret sentinels are rejected without echoing', () => {
  const sentinel = 'SECRET_SENTINEL_RT_999';
  for (const bad of [
    makeValidTimingReport({ command: 'pnpm exec playwright' }),
    makeValidTimingReport({ args: ['--workers=1'] }),
    makeValidTimingReport({ errorMessage: sentinel }),
    makeValidTimingReport({ runId: sentinel }),
  ]) {
    try {
      validateStandardTimingReport(bad);
      assert.fail('Expected EvidenceValidationError');
    } catch (err) {
      assert.ok(err instanceof EvidenceValidationError);
      assert.equal(err.message.includes(sentinel), false);
      assert.equal(JSON.stringify(err.details).includes(sentinel), false);
    }
  }
});

test('RR11: invalid UTC calendar dates, negative/nonfinite durations, and contradictory hierarchy rejected', () => {
  assert.throws(
    () => validateStandardTimingReport(makeValidTimingReport({ startedAtUtc: '2026-02-31T00:00:00.000Z' })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TIMESTAMP',
  );
  for (const badDur of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => validateStandardTimingReport(makeValidTimingReport({ commandDurationMs: badDur })),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_DURATION',
    );
  }
  assert.throws(
    () =>
      validateStandardTimingReport(
        makeValidTimingReport({
          startedAtUtc: '2026-12-21T10:30:10.000Z',
          endedAtUtc: '2026-12-21T10:30:05.000Z',
        }),
      ),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  assert.throws(
    () => validateStandardTimingReport(makeValidTimingReport({ commandDurationMs: 100, testDurationMs: 200 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
  assert.throws(
    () => validateStandardTimingReport(makeValidTimingReport({ commandDurationMs: 100, actionDurationMs: 200 })),
    (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_TIMING',
  );
});

test('RR12: unexecuted invocation cannot contain fabricated timings or emit PRESENT timing-report.json', () => {
  const root = makeTempRoot();
  try {
    const validUnexec = validateStandardTimingReport({
      schemaVersion: TIMING_REPORT_SCHEMA_VERSION,
      runId: 'run-rt-12',
      invocationId: 'run-rt-12-https-stage6',
      namespaceLabel: 'https-stage6',
      captureSource: 'SYNTHETIC',
      executed: false,
      startedAtUtc: null,
      endedAtUtc: null,
      commandDurationMs: null,
      testDurationMs: null,
      actionDurationMs: null,
      primaryOutcome: 'INCOMPLETE',
      completeness: 'INCOMPLETE',
    });
    assert.equal(validUnexec.executed, false);
    assert.equal(validUnexec.commandDurationMs, null);

    assert.throws(
      () => emitStandardTimingReport({ rootDir: root, report: validUnexec }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TRANSITION',
    );

    assert.throws(
      () =>
        validateStandardTimingReport({
          ...validUnexec,
          commandDurationMs: 10,
        }),
      (err) => err instanceof EvidenceValidationError && err.code === 'INCONSISTENT_OUTCOME',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('RT-F01: terminal completed outcomes require valid endedAtUtc across validator, emitter, and reader', () => {
  const root = makeTempRoot();
  try {
    // 1. Executed PASS/COMPLETE with endedAtUtc: null rejected
    assert.throws(
      () => validateStandardTimingReport(makeValidTimingReport({ endedAtUtc: null })),
      (err) => err instanceof EvidenceValidationError && err.code === 'MISSING_REQUIRED_FIELD',
    );

    // 2. Missing endedAtUtc or invalid endedAtUtc rejected for PASS, FAIL, ERROR
    for (const outcome of ['PASS', 'FAIL', 'ERROR']) {
      assert.throws(
        () =>
          validateStandardTimingReport(
            makeValidTimingReport({
              primaryOutcome: outcome,
              completeness: outcome === 'PASS' ? 'COMPLETE' : 'INCOMPLETE',
              endedAtUtc: null,
            }),
          ),
        (err) => err instanceof EvidenceValidationError && err.code === 'MISSING_REQUIRED_FIELD',
      );
      assert.throws(
        () =>
          emitStandardTimingReport({
            rootDir: root,
            report: makeValidTimingReport({
              invocationId: `run-rt-f01-${outcome.toLowerCase()}`,
              primaryOutcome: outcome,
              completeness: outcome === 'PASS' ? 'COMPLETE' : 'INCOMPLETE',
              endedAtUtc: '2026-02-31T00:00:00.000Z',
            }),
          }),
        (err) => err instanceof EvidenceValidationError && err.code === 'INVALID_TIMESTAMP',
      );
    }

    // 3. Valid completed FAIL with real endedAtUtc remains representable (never becomes PASS)
    const validFail = emitStandardTimingReport({
      rootDir: root,
      report: makeValidTimingReport({
        invocationId: 'run-rt-f01-valid-fail',
        primaryOutcome: 'FAIL',
        completeness: 'COMPLETE',
      }),
    });
    assert.equal(validFail.report.primaryOutcome, 'FAIL');

    // 4. Legitimate partial TIMEOUT/INCOMPLETE preserves null endedAtUtc and null test/action
    const validTimeout = validateStandardTimingReport(
      makeValidTimingReport({
        invocationId: 'run-rt-f01-timeout',
        primaryOutcome: 'TIMEOUT',
        completeness: 'INCOMPLETE',
        endedAtUtc: null,
        commandDurationMs: 60000,
      }),
    );
    assert.equal(validTimeout.endedAtUtc, null);

    // 5. Semantic reader rejects tampered timing-report.json with endedAtUtc: null for PASS
    const invId = 'run-rt-f01-tamper';
    const rel = getTimingReportRelativePath(invId);
    mkdirSync(path.join(root, path.dirname(rel)), { recursive: true });
    writeFileSync(
      path.join(root, rel),
      JSON.stringify(makeValidTimingReport({ invocationId: invId, endedAtUtc: null })),
      'utf8',
    );
    assert.throws(
      () => readAndVerifyStandardTimingReport({ rootDir: root, invocationId: invId, expectedRunId: 'run-rt-01' }),
      (err) => err instanceof EvidenceValidationError && err.code === 'MISSING_REQUIRED_FIELD',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
