import { existsSync, lstatSync, readFileSync, statSync } from 'node:fs';
import {
  assertSafeContainedPath,
  assertSafeInvocationArtifactPath,
  EvidenceValidationError,
  validateDurationMs,
  validateIdentifier,
  validateUtcTimestamp,
  writeJsonAtomicNoOverwrite,
} from './evidence-metadata.mjs';

export const TIMING_REPORT_SCHEMA_VERSION = '1.0.0';
export const TIMING_REPORT_FILENAME = 'timing-report.json';

export const TIMING_CAPTURE_SOURCES = Object.freeze(['HARNESS', 'SYNTHETIC']);
export const TIMING_PRIMARY_OUTCOMES = Object.freeze(['PASS', 'FAIL', 'TIMEOUT', 'ERROR', 'INCOMPLETE']);
export const TIMING_COMPLETENESS_STATES = Object.freeze(['COMPLETE', 'INCOMPLETE']);

const ALLOWED_TIMING_REPORT_FIELDS = new Set([
  'schemaVersion',
  'runId',
  'invocationId',
  'namespaceLabel',
  'captureSource',
  'executed',
  'startedAtUtc',
  'endedAtUtc',
  'commandDurationMs',
  'testDurationMs',
  'actionDurationMs',
  'primaryOutcome',
  'completeness',
]);

const DISALLOWED_FIELDS = new Set([
  'command',
  'args',
  'env',
  'environment',
  'errorMessage',
  'rawError',
  'stack',
  'url',
  'rawUrl',
  'password',
  'token',
  'secret',
  'cookie',
  'cookies',
  'authorization',
  'qrId',
  'qrCode',
  'payload',
]);

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getTimingReportRelativePath(invocationId) {
  const safeId = validateIdentifier(invocationId, 'invocationId');
  const rel = `diagnostics/${safeId}/permitted-artifacts/${TIMING_REPORT_FILENAME}`;
  return assertSafeInvocationArtifactPath(safeId, rel, 'timingReportPath');
}

/**
 * Validates semantic content of a Level 1 standard timing report.
 * Rejects unknown/sensitive fields, invalid calendar dates, negative/nonfinite durations,
 * contradictory timing hierarchies, and fabricated timings on unexecuted invocations.
 */
export function validateStandardTimingReport(report) {
  if (!isPlainObject(report)) {
    throw new EvidenceValidationError('INVALID_OBJECT', 'Timing report must be a plain object', {
      field: 'timingReport',
    });
  }

  for (const key of Object.keys(report)) {
    if (DISALLOWED_FIELDS.has(key)) {
      throw new EvidenceValidationError('SENSITIVE_FIELD_REJECTED', 'Disallowed field in timing report', {
        field: 'timingReport',
      });
    }
    if (!ALLOWED_TIMING_REPORT_FIELDS.has(key)) {
      throw new EvidenceValidationError('UNKNOWN_FIELD', 'Unknown field in timing report', {
        field: 'timingReport',
      });
    }
  }

  if (report.schemaVersion !== TIMING_REPORT_SCHEMA_VERSION) {
    throw new EvidenceValidationError(
      'INVALID_SCHEMA_VERSION',
      `Unsupported timing report schemaVersion; expected ${TIMING_REPORT_SCHEMA_VERSION}`,
      { field: 'schemaVersion' },
    );
  }

  const runId = validateIdentifier(report.runId, 'runId');
  const invocationId = validateIdentifier(report.invocationId, 'invocationId');
  const namespaceLabel = validateIdentifier(report.namespaceLabel, 'namespaceLabel');

  if (typeof report.captureSource !== 'string' || !TIMING_CAPTURE_SOURCES.includes(report.captureSource)) {
    throw new EvidenceValidationError('INVALID_ENUM', 'Invalid captureSource in timing report', {
      field: 'captureSource',
    });
  }
  if (typeof report.executed !== 'boolean') {
    throw new EvidenceValidationError('INVALID_TYPE', 'executed must be a boolean', {
      field: 'executed',
    });
  }
  if (typeof report.primaryOutcome !== 'string' || !TIMING_PRIMARY_OUTCOMES.includes(report.primaryOutcome)) {
    throw new EvidenceValidationError('INVALID_ENUM', 'Invalid primaryOutcome in timing report', {
      field: 'primaryOutcome',
    });
  }
  if (typeof report.completeness !== 'string' || !TIMING_COMPLETENESS_STATES.includes(report.completeness)) {
    throw new EvidenceValidationError('INVALID_ENUM', 'Invalid completeness in timing report', {
      field: 'completeness',
    });
  }

  const startedAtUtc = validateUtcTimestamp(report.startedAtUtc ?? null, 'startedAtUtc', { nullable: true });
  const endedAtUtc = validateUtcTimestamp(report.endedAtUtc ?? null, 'endedAtUtc', { nullable: true });
  const commandDurationMs = validateDurationMs(report.commandDurationMs ?? null, 'commandDurationMs', {
    nullable: true,
  });
  const testDurationMs = validateDurationMs(report.testDurationMs ?? null, 'testDurationMs', {
    nullable: true,
  });
  const actionDurationMs = validateDurationMs(report.actionDurationMs ?? null, 'actionDurationMs', {
    nullable: true,
  });

  if (!report.executed) {
    if (
      startedAtUtc !== null ||
      endedAtUtc !== null ||
      commandDurationMs !== null ||
      testDurationMs !== null ||
      actionDurationMs !== null ||
      report.primaryOutcome !== 'INCOMPLETE' ||
      report.completeness !== 'INCOMPLETE'
    ) {
      throw new EvidenceValidationError(
        'INCONSISTENT_OUTCOME',
        'Unexecuted timing report cannot contain fabricated timings or PASS/COMPLETE status',
        { field: 'executed' },
      );
    }
  } else {
    if (startedAtUtc === null) {
      throw new EvidenceValidationError(
        'MISSING_REQUIRED_FIELD',
        'Executed timing report requires startedAtUtc',
        { field: 'startedAtUtc' },
      );
    }
    if (commandDurationMs === null) {
      throw new EvidenceValidationError(
        'MISSING_REQUIRED_FIELD',
        'Executed timing report requires finite nonnegative commandDurationMs',
        { field: 'commandDurationMs' },
      );
    }
    if (
      (report.primaryOutcome === 'PASS' ||
        report.primaryOutcome === 'FAIL' ||
        report.primaryOutcome === 'ERROR') &&
      endedAtUtc === null
    ) {
      throw new EvidenceValidationError(
        'MISSING_REQUIRED_FIELD',
        'Terminal completed timing report (PASS/FAIL/ERROR) requires endedAtUtc',
        { field: 'endedAtUtc' },
      );
    }
    if (report.completeness === 'COMPLETE' && endedAtUtc === null) {
      throw new EvidenceValidationError(
        'MISSING_REQUIRED_FIELD',
        'COMPLETE timing report requires endedAtUtc',
        { field: 'endedAtUtc' },
      );
    }
    if (endedAtUtc !== null && Date.parse(startedAtUtc) > Date.parse(endedAtUtc)) {
      throw new EvidenceValidationError(
        'INCONSISTENT_TIMING',
        'startedAtUtc cannot be later than endedAtUtc',
        { field: 'startedAtUtc' },
      );
    }
    if (testDurationMs !== null && testDurationMs > commandDurationMs) {
      throw new EvidenceValidationError(
        'INCONSISTENT_TIMING',
        'testDurationMs cannot exceed commandDurationMs',
        { field: 'testDurationMs' },
      );
    }
    if (actionDurationMs !== null && actionDurationMs > commandDurationMs) {
      throw new EvidenceValidationError(
        'INCONSISTENT_TIMING',
        'actionDurationMs cannot exceed commandDurationMs',
        { field: 'actionDurationMs' },
      );
    }
    if (actionDurationMs !== null && testDurationMs !== null && actionDurationMs > testDurationMs) {
      throw new EvidenceValidationError(
        'INCONSISTENT_TIMING',
        'actionDurationMs cannot exceed testDurationMs',
        { field: 'actionDurationMs' },
      );
    }
    if (report.primaryOutcome === 'PASS' && report.completeness !== 'COMPLETE') {
      throw new EvidenceValidationError(
        'INCONSISTENT_OUTCOME',
        'PASS timing report requires completeness COMPLETE',
        { field: 'completeness' },
      );
    }
    if (
      (report.primaryOutcome === 'TIMEOUT' || report.primaryOutcome === 'INCOMPLETE') &&
      report.completeness === 'COMPLETE'
    ) {
      throw new EvidenceValidationError(
        'INCONSISTENT_OUTCOME',
        'TIMEOUT or INCOMPLETE timing report cannot claim completeness COMPLETE',
        { field: 'completeness' },
      );
    }
  }

  return Object.freeze({
    schemaVersion: TIMING_REPORT_SCHEMA_VERSION,
    runId,
    invocationId,
    namespaceLabel,
    captureSource: report.captureSource,
    executed: report.executed,
    startedAtUtc,
    endedAtUtc,
    commandDurationMs,
    testDurationMs,
    actionDurationMs,
    primaryOutcome: report.primaryOutcome,
    completeness: report.completeness,
  });
}

/**
 * Publishes a validated standard timing report atomically (no-overwrite) for an executed invocation.
 */
export function emitStandardTimingReport({ rootDir, report }) {
  const validated = validateStandardTimingReport(report);
  if (!validated.executed) {
    throw new EvidenceValidationError(
      'INVALID_TRANSITION',
      'Cannot emit PRESENT timing-report.json for unexecuted invocation',
      { field: 'executed' },
    );
  }
  const relativePath = getTimingReportRelativePath(validated.invocationId);
  const fullPath = writeJsonAtomicNoOverwrite(rootDir, relativePath, validated);

  return Object.freeze({
    relativePath,
    fullPath,
    report: validated,
    artifactDescriptor: Object.freeze({
      artifactId: 'art-standard-timing-report',
      invocationId: validated.invocationId,
      artifactType: 'TIMING_REPORT',
      status: 'PRESENT',
      relativePath,
      completeness: 'COMPLETE',
      captureSource: validated.captureSource,
    }),
  });
}

/**
 * Reads and semantically validates a standard timing report from disk.
 * Ensures arbitrary or empty files with valid SHA-256 cannot satisfy standard evidence.
 */
export function readAndVerifyStandardTimingReport({ rootDir, invocationId, expectedRunId = null }) {
  const safeInvId = validateIdentifier(invocationId, 'invocationId');
  const relativePath = getTimingReportRelativePath(safeInvId);
  const fullPath = assertSafeContainedPath(rootDir, relativePath);

  if (!existsSync(fullPath)) {
    throw new EvidenceValidationError('ARTIFACT_MISSING', 'Standard timing report file is missing', {
      field: 'timingReport',
    });
  }
  const lst = lstatSync(fullPath);
  if (lst.isSymbolicLink() || !statSync(fullPath).isFile()) {
    throw new EvidenceValidationError('UNSAFE_PATH', 'Standard timing report must be a regular file', {
      field: 'timingReport',
    });
  }

  let parsed;
  try {
    parsed = JSON.parse(readFileSync(fullPath, 'utf8'));
  } catch {
    throw new EvidenceValidationError('INVALID_TIMING_REPORT', 'Malformed standard timing report JSON', {
      field: 'timingReport',
    });
  }

  const validated = validateStandardTimingReport(parsed);
  if (validated.invocationId !== safeInvId) {
    throw new EvidenceValidationError('IDENTITY_MISMATCH', 'Timing report invocationId mismatch', {
      field: 'invocationId',
    });
  }
  if (expectedRunId !== null && validated.runId !== expectedRunId) {
    throw new EvidenceValidationError('IDENTITY_MISMATCH', 'Timing report runId mismatch', {
      field: 'runId',
    });
  }

  return validated;
}
