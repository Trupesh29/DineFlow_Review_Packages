import { existsSync } from 'node:fs';
import {
  assertSafeInvocationArtifactPath,
  buildArtifactIndex,
  EVIDENCE_SCHEMA_VERSION,
  EvidenceValidationError,
  publishInvocationEvidence,
  readAndVerifyFinalizedPackage,
  validateIdentifier,
  validateUtcTimestamp,
} from './evidence-metadata.mjs';
import {
  emitStandardTimingReport,
  getTimingReportRelativePath,
  readAndVerifyStandardTimingReport,
} from './runtime-evidence.mjs';

export const OBSERVABILITY_ADAPTER_VERSION = '1.2.0';

export const STAGE5_NAMESPACES = Object.freeze({
  HTTP: 'http-stage5',
  HTTPS: 'https-stage6',
});

/**
 * Maps a harness cleanup result object or outcome string to a fail-closed CLEANUP_OUTCOME.
 * Never defaults unknown/missing cleanup to PASS.
 */
export function mapCleanupResultToOutcome(cleanupResult) {
  if (typeof cleanupResult === 'string') {
    if (cleanupResult === 'PASS' || cleanupResult === 'FAIL' || cleanupResult === 'NOT_RUN' || cleanupResult === 'UNKNOWN') {
      return cleanupResult;
    }
    return 'UNKNOWN';
  }
  if (cleanupResult && typeof cleanupResult === 'object') {
    if (cleanupResult.ok === true) return 'PASS';
    if (cleanupResult.ok === false) return 'FAIL';
  }
  return 'UNKNOWN';
}

/**
 * Pure fail-closed outcome integration helper (INT-F01 / WP05).
 * Preserves primary error and cleanup failures, never masks them, and blocks PASS
 * whenever in-scope required observability is missing, incomplete, restricted, or failed.
 */
export function resolveIntegratedOverallStatus({
  baseStatus,
  stage5InScope = false,
  observability = null,
  observabilityError = null,
  expectedInvocationIds = null,
}) {
  if (baseStatus !== 'PASS') {
    return baseStatus;
  }
  if (!stage5InScope) {
    return baseStatus;
  }
  if (observabilityError !== null && observabilityError !== undefined) {
    return 'FAIL';
  }
  if (
    !observability ||
    observability.finalized !== true ||
    !Array.isArray(observability.results) ||
    observability.results.length === 0
  ) {
    return 'INCOMPLETE';
  }
  if (Array.isArray(observability.observationErrors) && observability.observationErrors.length > 0) {
    return 'INCOMPLETE';
  }

  if (Array.isArray(expectedInvocationIds) && expectedInvocationIds.length > 0) {
    if (observability.results.length !== expectedInvocationIds.length) {
      return 'INCOMPLETE';
    }
    const seen = new Set();
    for (const res of observability.results) {
      if (!res || typeof res.invocationId !== 'string' || seen.has(res.invocationId)) {
        return 'INCOMPLETE';
      }
      seen.add(res.invocationId);
      if (!expectedInvocationIds.includes(res.invocationId) || res.executed !== true) {
        return 'INCOMPLETE';
      }
    }
    for (const expectedId of expectedInvocationIds) {
      if (!seen.has(expectedId)) {
        return 'INCOMPLETE';
      }
    }
  }

  for (const res of observability.results) {
    if (!res || res.overallStatus === 'FAIL') {
      return 'FAIL';
    }
    if (res.blocking === true || res.overallStatus !== 'PASS') {
      return 'INCOMPLETE';
    }
  }
  return 'PASS';
}

/**
 * Guards against unauthorized detailed diagnostic collection (D02 / IC15 / WP06).
 * Returns a RESTRICTED artifact descriptor without attempting collection, or throws if strict.
 */
export function evaluateDetailedCollectionRequest({
  invocationId,
  artifactId = 'art-detailed-trace',
  artifactType = 'TRACE',
  authorized = false,
  strict = false,
}) {
  const safeInvId = validateIdentifier(invocationId, 'invocationId');
  const safeArtId = validateIdentifier(artifactId, 'artifactId');
  if (!authorized) {
    if (strict) {
      throw new EvidenceValidationError(
        'UNAUTHORIZED_COLLECTION',
        'Detailed diagnostic collection is not authorized',
        { field: 'detailedCollectionAuthorized' },
      );
    }
    return Object.freeze({
      artifactId: safeArtId,
      invocationId: safeInvId,
      artifactType,
      status: 'RESTRICTED',
      relativePath: null,
      completeness: 'UNKNOWN',
      captureSource: 'HARNESS',
    });
  }
  return null;
}

function deepFreezeClone(value) {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => deepFreezeClone(item)));
  }
  if (value && typeof value === 'object') {
    const copy = {};
    for (const [k, v] of Object.entries(value)) {
      copy[k] = deepFreezeClone(v);
    }
    return Object.freeze(copy);
  }
  return value;
}

/**
 * Thin passive lifecycle adapter (INT-D01..D08 Option C / WP01-WP06).
 * Never spawns processes, accesses network/DB, or executes cleanup.
 */
export function createStage5ObservationTracker({
  runRoot,
  runId,
  evidencePolicy = 'REQUIRE_INDEX',
  detailedCollectionAuthorized = false,
}) {
  const safeRunId = validateIdentifier(runId, 'runId');
  if (typeof runRoot !== 'string' || runRoot.length === 0 || !existsSync(runRoot)) {
    throw new EvidenceValidationError('UNSAFE_PATH', 'Caller-owned runRoot must exist', {
      field: 'runRoot',
    });
  }

  /** @type {Map<string, object>} */
  const invocations = new Map();
  /** @type {Array<{ namespaceLabel: string, phase: string, code: string }>} */
  const observationErrors = [];
  let finalized = false;

  function buildInvId(namespaceLabel) {
    const safeNs = validateIdentifier(namespaceLabel, 'namespaceLabel');
    return validateIdentifier(`${safeRunId}-${safeNs}`.slice(0, 128), 'invocationId');
  }

  function recordObservationError(namespaceLabel, phase, err) {
    const code = err instanceof EvidenceValidationError ? err.code : 'OBSERVATION_ERROR';
    observationErrors.push(
      Object.freeze({
        namespaceLabel: String(namespaceLabel),
        phase: String(phase),
        code,
      }),
    );
  }

  function recordInvocationStart(namespaceLabel, { startedAtUtc, monotonicStartMs } = {}) {
    if (finalized) {
      throw new EvidenceValidationError('ALREADY_FINALIZED', 'Tracker already finalized', {
        field: 'finalized',
      });
    }
    const safeNs = validateIdentifier(namespaceLabel, 'namespaceLabel');
    const invocationId = buildInvId(safeNs);
    if (invocations.has(invocationId)) {
      throw new EvidenceValidationError('DUPLICATE_INVOCATION', 'Invocation already recorded in tracker', {
        field: 'invocationId',
      });
    }
    const startTs = validateUtcTimestamp(startedAtUtc, 'startedAtUtc', { nullable: false });
    const startMono = typeof monotonicStartMs === 'number' && Number.isFinite(monotonicStartMs)
      ? monotonicStartMs
      : null;

    invocations.set(invocationId, {
      invocationId,
      namespaceLabel: safeNs,
      executed: true,
      startedAtUtc: startTs,
      monotonicStartMs: startMono,
      endedAtUtc: null,
      stageDurationMs: null,
      commandDurationMs: null,
      testDurationMs: null,
      actionDurationMs: null,
      primaryOutcome: 'INCOMPLETE',
      evidenceOutcome: 'MISSING',
      completeness: 'INCOMPLETE',
      noteCode: 'PARTIAL_EVIDENCE',
      events: Object.freeze([]),
      artifacts: Object.freeze([]),
      completionSnapshot: null,
      completed: false,
    });
    return invocationId;
  }

  function recordInvocationEnd(
    namespaceLabel,
    {
      primaryOutcome,
      endedAtUtc = null,
      stageDurationMs = null,
      commandDurationMs = null,
      testDurationMs = null,
      actionDurationMs = null,
      events = [],
      artifacts = [],
      emitStandardTiming = false,
      captureSource = 'HARNESS',
      detailedCollectionRequested = false,
      noteCode = null,
    },
  ) {
    if (finalized) {
      throw new EvidenceValidationError('ALREADY_FINALIZED', 'Tracker already finalized', {
        field: 'finalized',
      });
    }
    const safeNs = validateIdentifier(namespaceLabel, 'namespaceLabel');
    const invocationId = buildInvId(safeNs);
    const entry = invocations.get(invocationId);
    if (!entry) {
      throw new EvidenceValidationError('MISSING_REQUIRED_FIELD', 'Invocation start not recorded', {
        field: 'invocationId',
      });
    }
    if (!entry.executed) {
      throw new EvidenceValidationError('INVALID_TRANSITION', 'Cannot complete an unexecuted invocation', {
        field: 'invocationId',
      });
    }
    if (entry.completed) {
      throw new EvidenceValidationError('DUPLICATE_COMPLETION', 'Invocation already completed', {
        field: 'invocationId',
      });
    }

    const mappedArtifacts = artifacts.map((art) => {
      if (art && art.invocationId !== undefined && art.invocationId !== null && art.invocationId !== invocationId) {
        throw new EvidenceValidationError(
          'IDENTITY_MISMATCH',
          'Explicit artifact invocationId does not match target invocation',
          { field: 'artifact.invocationId' },
        );
      }
      if (art && art.status === 'PRESENT' && art.relativePath) {
        assertSafeInvocationArtifactPath(invocationId, art.relativePath, 'artifact.relativePath');
      }
      return {
        ...art,
        invocationId,
      };
    });

    if (emitStandardTiming) {
      const emitted = emitStandardTimingReport({
        rootDir: runRoot,
        report: {
          schemaVersion: '1.0.0',
          runId: safeRunId,
          invocationId,
          namespaceLabel: safeNs,
          captureSource,
          executed: true,
          startedAtUtc: entry.startedAtUtc,
          endedAtUtc,
          commandDurationMs,
          testDurationMs,
          actionDurationMs,
          primaryOutcome,
          completeness: primaryOutcome === 'PASS' ? 'COMPLETE' : 'INCOMPLETE',
        },
      });
      mappedArtifacts.push(emitted.artifactDescriptor);
    }

    if (detailedCollectionRequested && !detailedCollectionAuthorized) {
      mappedArtifacts.push(
        evaluateDetailedCollectionRequest({
          invocationId,
          artifactId: 'art-detailed-trace-restricted',
          artifactType: 'TRACE',
          authorized: false,
          strict: false,
        }),
      );
    }

    const snapshotTs = validateUtcTimestamp(
      endedAtUtc ?? new Date().toISOString(),
      'snapshotAtUtc',
      { nullable: false },
    );
    const builtSnapshotIndex = buildArtifactIndex({
      rootDir: runRoot,
      runId: safeRunId,
      invocationId,
      generatedAtUtc: snapshotTs,
      artifacts: mappedArtifacts,
    });

    const snapshotMap = new Map();
    for (const snapEntry of builtSnapshotIndex.artifacts) {
      snapshotMap.set(
        snapEntry.artifactId,
        Object.freeze({
          artifactId: snapEntry.artifactId,
          status: snapEntry.status,
          relativePath: snapEntry.relativePath,
          byteCount: snapEntry.byteCount,
          sha256: snapEntry.sha256,
        }),
      );
    }

    const hasRestricted = mappedArtifacts.some((a) => a.status === 'RESTRICTED');
    const hasMissingOrUncollected = mappedArtifacts.some(
      (a) => a.status === 'MISSING' || a.status === 'NOT_COLLECTED',
    );
    const hasPresent = mappedArtifacts.some((a) => a.status === 'PRESENT');

    let evidenceOutcome = 'MISSING';
    if (hasRestricted) {
      evidenceOutcome = 'RESTRICTED';
    } else if (hasMissingOrUncollected) {
      evidenceOutcome = 'PARTIAL';
    } else if (hasPresent || evidencePolicy === 'OPTIONAL_EMPTY') {
      evidenceOutcome = 'COMPLETE';
    }

    const completeness = primaryOutcome === 'PASS' ? 'COMPLETE' : 'INCOMPLETE';

    const derivedNoteCode =
      noteCode ??
      (primaryOutcome === 'TIMEOUT'
        ? 'TIMEOUT_ACTION_UNKNOWN'
        : hasRestricted
          ? 'RESTRICTED_ARTIFACT_PRESENT'
          : completeness === 'COMPLETE' && evidenceOutcome === 'COMPLETE'
            ? 'SYNTHETIC_COMPLETE'
            : 'PARTIAL_EVIDENCE');

    entry.endedAtUtc = endedAtUtc;
    entry.stageDurationMs = stageDurationMs;
    entry.commandDurationMs = commandDurationMs;
    entry.testDurationMs = testDurationMs;
    entry.actionDurationMs = actionDurationMs;
    entry.primaryOutcome = primaryOutcome;
    entry.evidenceOutcome = evidenceOutcome;
    entry.completeness = completeness;
    entry.noteCode = derivedNoteCode;
    entry.events = deepFreezeClone(events);
    entry.artifacts = deepFreezeClone(mappedArtifacts);
    entry.completionSnapshot = snapshotMap;
    entry.completed = true;
    return invocationId;
  }

  function recordUnexecutedInvocation(namespaceLabel, { reasonCode = 'PARTIAL_EVIDENCE' } = {}) {
    if (finalized) {
      throw new EvidenceValidationError('ALREADY_FINALIZED', 'Tracker already finalized', {
        field: 'finalized',
      });
    }
    const safeNs = validateIdentifier(namespaceLabel, 'namespaceLabel');
    const invocationId = buildInvId(safeNs);
    if (invocations.has(invocationId)) {
      throw new EvidenceValidationError('DUPLICATE_INVOCATION', 'Invocation already recorded in tracker', {
        field: 'invocationId',
      });
    }
    invocations.set(invocationId, {
      invocationId,
      namespaceLabel: safeNs,
      executed: false,
      startedAtUtc: null,
      monotonicStartMs: null,
      endedAtUtc: null,
      stageDurationMs: null,
      commandDurationMs: null,
      testDurationMs: null,
      actionDurationMs: null,
      primaryOutcome: 'INCOMPLETE',
      evidenceOutcome: 'MISSING',
      completeness: 'INCOMPLETE',
      noteCode: reasonCode,
      events: Object.freeze([]),
      artifacts: deepFreezeClone([
        {
          artifactId: 'art-unexecuted-placeholder',
          invocationId,
          artifactType: 'TIMING_REPORT',
          status: 'NOT_COLLECTED',
          relativePath: null,
          completeness: 'INCOMPLETE',
          captureSource: 'HARNESS',
        },
      ]),
      completionSnapshot: null,
      completed: false,
    });
    return invocationId;
  }

  function ensureExpectedInvocationsRecorded(expectedNamespaces = [STAGE5_NAMESPACES.HTTP, STAGE5_NAMESPACES.HTTPS]) {
    if (finalized) return;
    for (const ns of expectedNamespaces) {
      const safeNs = validateIdentifier(ns, 'namespaceLabel');
      const invId = buildInvId(safeNs);
      if (!invocations.has(invId)) {
        recordUnexecutedInvocation(safeNs, { reasonCode: 'PARTIAL_EVIDENCE' });
      }
    }
  }

  function finalizeAfterCleanup({ cleanupResult, finalizedAtUtc = null } = {}) {
    if (finalized) {
      throw new EvidenceValidationError('ALREADY_FINALIZED', 'Tracker already finalized', {
        field: 'finalized',
      });
    }
    finalized = true;

    const cleanupOutcome = mapCleanupResultToOutcome(cleanupResult);
    const recordedAtUtc = validateUtcTimestamp(
      finalizedAtUtc ?? new Date().toISOString(),
      'recordedAtUtc',
      { nullable: false },
    );

    const results = [];
    const evidenceErrors = [];

    for (const inv of invocations.values()) {
      try {
        const metadata = {
          schemaVersion: EVIDENCE_SCHEMA_VERSION,
          runId: safeRunId,
          invocationId: inv.invocationId,
          namespaceLabel: inv.namespaceLabel,
          evidencePolicy,
          recordedAtUtc,
          startedAtUtc: inv.startedAtUtc,
          endedAtUtc: inv.endedAtUtc,
          stageDurationMs: inv.stageDurationMs,
          testDurationMs: inv.testDurationMs,
          actionDurationMs: inv.actionDurationMs,
          primaryOutcome: inv.primaryOutcome,
          evidenceOutcome: inv.evidenceOutcome,
          cleanupOutcome,
          completeness: inv.completeness,
          events: inv.events,
          noteCode: cleanupOutcome === 'FAIL' ? 'CLEANUP_BLOCKING' : inv.noteCode,
        };

        const index = buildArtifactIndex({
          rootDir: runRoot,
          runId: safeRunId,
          invocationId: inv.invocationId,
          generatedAtUtc: recordedAtUtc,
          artifacts: inv.artifacts,
        });

        // Verify standard timing-report.json semantic content if present (WP01 / RR07)
        const expectedTimingRel = getTimingReportRelativePath(inv.invocationId);
        for (const art of index.artifacts) {
          if (art.status === 'PRESENT' && art.relativePath === expectedTimingRel) {
            readAndVerifyStandardTimingReport({
              rootDir: runRoot,
              invocationId: inv.invocationId,
              expectedRunId: safeRunId,
            });
          }
        }

        if (inv.completionSnapshot) {
          for (const freshArt of index.artifacts) {
            const snap = inv.completionSnapshot.get(freshArt.artifactId);
            if (!snap) {
              throw new EvidenceValidationError(
                'ARTIFACT_CHANGED_AFTER_COMPLETION',
                'Artifact set changed between completion and finalization',
                { field: 'artifacts' },
              );
            }
            if (
              freshArt.status === 'PRESENT' &&
              (freshArt.relativePath !== snap.relativePath ||
                freshArt.byteCount !== snap.byteCount ||
                freshArt.sha256 !== snap.sha256)
            ) {
              throw new EvidenceValidationError(
                'ARTIFACT_CHANGED_AFTER_COMPLETION',
                'Artifact bytes or size changed between completion and finalization',
                { field: 'artifacts' },
              );
            }
          }
        }

        publishInvocationEvidence({
          rootDir: runRoot,
          metadata,
          artifactIndex: index,
          finalizedAtUtc: recordedAtUtc,
        });

        const verifiedPkg = readAndVerifyFinalizedPackage({
          rootDir: runRoot,
          invocationId: inv.invocationId,
        });

        results.push({
          invocationId: inv.invocationId,
          namespaceLabel: inv.namespaceLabel,
          executed: inv.executed,
          overallStatus: verifiedPkg.recomputedState.overallStatus,
          blocking: verifiedPkg.recomputedState.blocking,
          cleanupOutcome,
        });
      } catch (err) {
        const code = err instanceof EvidenceValidationError ? err.code : 'EVIDENCE_PUBLICATION_FAILED';
        evidenceErrors.push({
          invocationId: inv.invocationId,
          code,
        });
        results.push({
          invocationId: inv.invocationId,
          namespaceLabel: inv.namespaceLabel,
          executed: inv.executed,
          overallStatus: inv.primaryOutcome === 'PASS' ? 'INCOMPLETE' : 'FAIL',
          blocking: true,
          cleanupOutcome,
          evidenceErrorCode: code,
        });
      }
    }

    return Object.freeze({
      runId: safeRunId,
      cleanupOutcome,
      finalized: evidenceErrors.length === 0 && observationErrors.length === 0,
      results: Object.freeze(results),
      evidenceErrors: Object.freeze(evidenceErrors),
      observationErrors: Object.freeze([...observationErrors]),
    });
  }

  return Object.freeze({
    runId: safeRunId,
    recordObservationError,
    recordInvocationStart,
    recordInvocationEnd,
    recordUnexecutedInvocation,
    ensureExpectedInvocationsRecorded,
    finalizeAfterCleanup,
  });
}

function safeReportObservationError(observer, namespaceLabel, phase, err) {
  try {
    observer?.recordObservationError?.(namespaceLabel, phase, err);
  } catch {
    // Observation reporting failures must never mask primary command errors or prevent execution.
  }
}

/**
 * Passive command-boundary observation wrapper (WP04 / RT-F02).
 * Separates command execution from all fallible observation operations (clocks, start, end, reporting)
 * so observation exceptions never skip executeCommand, replace primary errors/values, or block cleanup.
 */
export function runObservedCommand({
  observer,
  namespaceLabel,
  executeCommand,
  nowUtc = () => new Date().toISOString(),
  nowMonotonicMs = () => performance.now(),
  captureSource = 'HARNESS',
  detailedCollectionRequested = false,
}) {
  let startMono = null;
  let startRecorded = false;
  try {
    const rawStartMono = nowMonotonicMs();
    if (typeof rawStartMono === 'number' && Number.isFinite(rawStartMono)) {
      startMono = rawStartMono;
    }
    observer?.recordInvocationStart(namespaceLabel, {
      startedAtUtc: nowUtc(),
      monotonicStartMs: startMono,
    });
    startRecorded = true;
  } catch (obsStartErr) {
    safeReportObservationError(observer, namespaceLabel, 'start', obsStartErr);
  }

  let primaryOutcome = 'FAIL';
  let primaryThrew = false;
  let primaryThrown = undefined;
  try {
    executeCommand();
    primaryOutcome = 'PASS';
  } catch (cmdErr) {
    primaryThrew = true;
    primaryThrown = cmdErr;
    primaryOutcome = 'FAIL';
  }

  if (startRecorded) {
    try {
      let commandDurationMs = null;
      if (startMono !== null) {
        const endMono = nowMonotonicMs();
        if (typeof endMono === 'number' && Number.isFinite(endMono) && endMono >= startMono) {
          commandDurationMs = Math.round(endMono - startMono);
        }
      }
      observer?.recordInvocationEnd(namespaceLabel, {
        primaryOutcome,
        endedAtUtc: nowUtc(),
        commandDurationMs,
        testDurationMs: null,
        actionDurationMs: null,
        emitStandardTiming: true,
        captureSource,
        detailedCollectionRequested,
      });
    } catch (obsEndErr) {
      safeReportObservationError(observer, namespaceLabel, 'end', obsEndErr);
    }
  }

  if (primaryThrew) {
    throw primaryThrown;
  }
}
