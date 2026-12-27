import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  fsyncSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import path from 'node:path';

export const EVIDENCE_SCHEMA_VERSION = '2.0.0';

export const EVENT_KINDS = Object.freeze(['STAGE', 'TEST', 'ACTION', 'DIAGNOSTIC', 'CLEANUP']);
export const OUTCOMES = Object.freeze(['PASS', 'FAIL', 'TIMEOUT', 'ERROR', 'INCOMPLETE', 'UNKNOWN']);
export const PRIMARY_OUTCOMES = Object.freeze(['PASS', 'FAIL', 'TIMEOUT', 'ERROR', 'INCOMPLETE']);
export const EVIDENCE_OUTCOMES = Object.freeze(['COMPLETE', 'PARTIAL', 'MISSING', 'RESTRICTED', 'FAILED']);
export const CLEANUP_OUTCOMES = Object.freeze(['PASS', 'FAIL', 'NOT_RUN', 'UNKNOWN']);
export const COMPLETENESS_STATES = Object.freeze(['COMPLETE', 'INCOMPLETE', 'UNKNOWN']);
export const ARTIFACT_STATUSES = Object.freeze(['PRESENT', 'MISSING', 'NOT_COLLECTED', 'RESTRICTED']);
export const ARTIFACT_TYPES = Object.freeze([
  'TRACE',
  'TIMING_REPORT',
  'FAILURE_CONTEXT',
  'SERVICE_DIAGNOSTICS',
  'SUMMARY',
  'SCREENSHOT',
  'OTHER',
]);
export const CAPTURE_SOURCES = Object.freeze(['REVIEWER', 'HARNESS', 'SYNTHETIC', 'UNKNOWN']);
export const EVIDENCE_POLICIES = Object.freeze(['REQUIRE_INDEX', 'OPTIONAL_EMPTY']);
export const SAFE_NOTE_CODES = Object.freeze([
  'NONE',
  'SYNTHETIC_COMPLETE',
  'TIMEOUT_ACTION_UNKNOWN',
  'PARTIAL_EVIDENCE',
  'CLEANUP_BLOCKING',
  'RESTRICTED_ARTIFACT_PRESENT',
]);

const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const UTC_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const WINDOWS_DEVICE_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/i;

const RESERVED_CONSTITUENT_NAMES = new Set([
  'metadata.json',
  'artifact-index.json',
  'sanitized-summary.json',
  'finalization.json',
]);

const DISALLOWED_SENSITIVE_FIELDS = new Set([
  'password',
  'pass',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'cookie',
  'cookies',
  'authorization',
  'authHeader',
  'headers',
  'rawHeaders',
  'qrId',
  'qrCode',
  'rawUrl',
  'queryString',
  'requestBody',
  'responseBody',
  'connectionString',
  'databaseUrl',
  'env',
  'environment',
  'privateKey',
  'tlsKey',
  'payload',
  'rawPayload',
  'domSnapshot',
  'note',
]);

const SECRET_SENTINEL_PATTERNS = [
  /SECRET_SENTINEL_[A-Za-z0-9_-]*/i,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{6,}/i,
  /postgres(?:ql)?:\/\/[^\s]+/i,
  /-----BEGIN\s+[A-Z ]*PRIVATE KEY-----/i,
  /\b(?:password|passwd|token|secret|cookie|authorization)\s*[:=]\s*\S+/i,
];

const ALLOWED_METADATA_FIELDS = new Set([
  'schemaVersion',
  'runId',
  'invocationId',
  'namespaceLabel',
  'evidencePolicy',
  'recordedAtUtc',
  'startedAtUtc',
  'endedAtUtc',
  'stageDurationMs',
  'testDurationMs',
  'actionDurationMs',
  'primaryOutcome',
  'evidenceOutcome',
  'cleanupOutcome',
  'completeness',
  'events',
  'noteCode',
]);

const ALLOWED_EVENT_FIELDS = new Set([
  'eventId',
  'timestampUtc',
  'elapsedMs',
  'eventKind',
  'outcome',
  'completeness',
  'label',
]);

const ALLOWED_SUMMARY_FIELDS = new Set([
  'schemaVersion',
  'runId',
  'invocationId',
  'namespaceLabel',
  'evidencePolicy',
  'recordedAtUtc',
  'primaryOutcome',
  'evidenceOutcome',
  'cleanupOutcome',
  'completeness',
  'integrityVerified',
  'blocking',
  'overallStatus',
  'artifactCounts',
  'noteCode',
]);

const ALLOWED_INDEX_FIELDS = new Set([
  'schemaVersion',
  'runId',
  'invocationId',
  'generatedAtUtc',
  'artifacts',
]);

const ALLOWED_ARTIFACT_FIELDS = new Set([
  'artifactId',
  'invocationId',
  'artifactType',
  'status',
  'relativePath',
  'byteCount',
  'sha256',
  'completeness',
  'captureSource',
]);

const ALLOWED_FINALIZATION_FIELDS = new Set([
  'schemaVersion',
  'runId',
  'invocationId',
  'finalizedAtUtc',
  'constituents',
]);

export class EvidenceValidationError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {Record<string, string>} [details]
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'EvidenceValidationError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertAllowedKeys(obj, allowedSet, contextLabel) {
  if (!isPlainObject(obj)) {
    throw new EvidenceValidationError('INVALID_OBJECT', `${contextLabel} must be a plain object`, {
      context: contextLabel,
    });
  }
  for (const key of Object.keys(obj)) {
    if (DISALLOWED_SENSITIVE_FIELDS.has(key)) {
      throw new EvidenceValidationError(
        'SENSITIVE_FIELD_REJECTED',
        `Disallowed sensitive field rejected in ${contextLabel}`,
        { context: contextLabel },
      );
    }
    if (!allowedSet.has(key)) {
      throw new EvidenceValidationError(
        'UNKNOWN_FIELD',
        `Unknown field rejected in ${contextLabel}`,
        { context: contextLabel },
      );
    }
  }
}

function assertNoSecretSentinelInString(value, fieldName) {
  if (typeof value !== 'string') return;
  for (const pattern of SECRET_SENTINEL_PATTERNS) {
    if (pattern.test(value)) {
      throw new EvidenceValidationError(
        'SECRET_SENTINEL_DETECTED',
        `Sensitive pattern rejected in ${fieldName}`,
        { field: fieldName },
      );
    }
  }
}

export function validateIdentifier(value, fieldName) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new EvidenceValidationError(
      'MISSING_REQUIRED_FIELD',
      `Missing or empty identifier for ${fieldName}`,
      { field: fieldName },
    );
  }
  assertNoSecretSentinelInString(value, fieldName);
  if (!IDENTIFIER_RE.test(value) || value.includes('..')) {
    throw new EvidenceValidationError(
      'INVALID_IDENTIFIER',
      `Invalid identifier format for ${fieldName}`,
      { field: fieldName },
    );
  }
  return value;
}

/**
 * Validates strict UTC ISO-8601 timestamps and real calendar dates (no rollover like Feb 31).
 */
export function validateUtcTimestamp(value, fieldName, { nullable = false } = {}) {
  if (value === null || value === undefined) {
    if (nullable && value === null) return null;
    throw new EvidenceValidationError(
      'MISSING_REQUIRED_FIELD',
      `Missing required timestamp for ${fieldName}`,
      { field: fieldName },
    );
  }
  if (typeof value !== 'string') {
    throw new EvidenceValidationError(
      'INVALID_TIMESTAMP',
      `Invalid UTC timestamp type for ${fieldName}`,
      { field: fieldName },
    );
  }
  assertNoSecretSentinelInString(value, fieldName);
  const match = UTC_ISO_RE.exec(value);
  if (!match) {
    throw new EvidenceValidationError(
      'INVALID_TIMESTAMP',
      `Invalid UTC ISO-8601 timestamp for ${fieldName}`,
      { field: fieldName },
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const ms = match[7] ? Number(match[7].padEnd(3, '0')) : 0;

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const d = new Date(utcMs);
  if (
    !Number.isFinite(utcMs) ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day ||
    d.getUTCHours() !== hour ||
    d.getUTCMinutes() !== minute ||
    d.getUTCSeconds() !== second ||
    d.getUTCMilliseconds() !== ms
  ) {
    throw new EvidenceValidationError(
      'INVALID_TIMESTAMP',
      `Non-existent calendar date or time for ${fieldName}`,
      { field: fieldName },
    );
  }
  return value;
}

export function validateDurationMs(value, fieldName, { nullable = true } = {}) {
  if (value === null) {
    if (nullable) return null;
    throw new EvidenceValidationError(
      'MISSING_REQUIRED_FIELD',
      `Duration ${fieldName} cannot be null`,
      { field: fieldName },
    );
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new EvidenceValidationError(
      'INVALID_DURATION',
      `Duration ${fieldName} must be a finite nonnegative number or null`,
      { field: fieldName },
    );
  }
  return value;
}

function validateEnum(value, allowed, fieldName) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new EvidenceValidationError(
      'INVALID_ENUM',
      `Invalid enum value for ${fieldName}`,
      { field: fieldName },
    );
  }
  return value;
}

function validateControlledLabel(value, fieldName) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new EvidenceValidationError(
      'INVALID_TYPE',
      `Controlled label ${fieldName} must be a string or null`,
      { field: fieldName },
    );
  }
  assertNoSecretSentinelInString(value, fieldName);
  if (!LABEL_RE.test(value) || value.includes('..')) {
    throw new EvidenceValidationError(
      'INVALID_LABEL',
      `Controlled label ${fieldName} must match safe identifier format`,
      { field: fieldName },
    );
  }
  return value;
}

export function validateEventRecord(event, index = 0) {
  const ctx = `events[${index}]`;
  assertAllowedKeys(event, ALLOWED_EVENT_FIELDS, ctx);

  return Object.freeze({
    eventId: validateIdentifier(event.eventId, `${ctx}.eventId`),
    timestampUtc: validateUtcTimestamp(event.timestampUtc, `${ctx}.timestampUtc`, { nullable: true }),
    elapsedMs: validateDurationMs(event.elapsedMs ?? null, `${ctx}.elapsedMs`, { nullable: true }),
    eventKind: validateEnum(event.eventKind, EVENT_KINDS, `${ctx}.eventKind`),
    outcome: validateEnum(event.outcome, OUTCOMES, `${ctx}.outcome`),
    completeness: validateEnum(event.completeness, COMPLETENESS_STATES, `${ctx}.completeness`),
    label: validateControlledLabel(event.label, `${ctx}.label`),
  });
}

export function validateEvidenceMetadata(record) {
  assertAllowedKeys(record, ALLOWED_METADATA_FIELDS, 'metadata');

  if (record.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
    throw new EvidenceValidationError(
      'INVALID_SCHEMA_VERSION',
      `Unsupported schemaVersion; expected ${EVIDENCE_SCHEMA_VERSION}`,
      { field: 'schemaVersion' },
    );
  }

  if (!Array.isArray(record.events)) {
    throw new EvidenceValidationError('MISSING_REQUIRED_FIELD', 'events must be an array', {
      field: 'events',
    });
  }

  const seenEventIds = new Set();
  const validatedEvents = record.events.map((ev, idx) => {
    const validated = validateEventRecord(ev, idx);
    if (seenEventIds.has(validated.eventId)) {
      throw new EvidenceValidationError(
        'DUPLICATE_EVENT_ID',
        `Duplicate eventId at events[${idx}]`,
        { field: `events[${idx}].eventId` },
      );
    }
    seenEventIds.add(validated.eventId);
    return validated;
  });

  const recordedAtUtc = validateUtcTimestamp(record.recordedAtUtc, 'recordedAtUtc', { nullable: false });
  const startedAtUtc = validateUtcTimestamp(record.startedAtUtc ?? null, 'startedAtUtc', { nullable: true });
  const endedAtUtc = validateUtcTimestamp(record.endedAtUtc ?? null, 'endedAtUtc', { nullable: true });

  if (startedAtUtc !== null && endedAtUtc !== null && Date.parse(startedAtUtc) > Date.parse(endedAtUtc)) {
    throw new EvidenceValidationError(
      'INCONSISTENT_TIMING',
      'startedAtUtc cannot be later than endedAtUtc',
      { field: 'startedAtUtc' },
    );
  }

  const stageDurationMs = validateDurationMs(record.stageDurationMs ?? null, 'stageDurationMs', { nullable: true });
  const testDurationMs = validateDurationMs(record.testDurationMs ?? null, 'testDurationMs', { nullable: true });
  const actionDurationMs = validateDurationMs(record.actionDurationMs ?? null, 'actionDurationMs', { nullable: true });

  if (stageDurationMs !== null && testDurationMs !== null && testDurationMs > stageDurationMs) {
    throw new EvidenceValidationError(
      'INCONSISTENT_TIMING',
      'testDurationMs cannot exceed stageDurationMs',
      { field: 'testDurationMs' },
    );
  }
  if (testDurationMs !== null && actionDurationMs !== null && actionDurationMs > testDurationMs) {
    throw new EvidenceValidationError(
      'INCONSISTENT_TIMING',
      'actionDurationMs cannot exceed testDurationMs',
      { field: 'actionDurationMs' },
    );
  }
  if (stageDurationMs !== null && actionDurationMs !== null && actionDurationMs > stageDurationMs) {
    throw new EvidenceValidationError(
      'INCONSISTENT_TIMING',
      'actionDurationMs cannot exceed stageDurationMs',
      { field: 'actionDurationMs' },
    );
  }

  const primaryOutcome = validateEnum(record.primaryOutcome, PRIMARY_OUTCOMES, 'primaryOutcome');
  const evidenceOutcome = validateEnum(record.evidenceOutcome, EVIDENCE_OUTCOMES, 'evidenceOutcome');
  const cleanupOutcome = validateEnum(record.cleanupOutcome, CLEANUP_OUTCOMES, 'cleanupOutcome');
  const completeness = validateEnum(record.completeness, COMPLETENESS_STATES, 'completeness');
  const evidencePolicy = record.evidencePolicy === undefined
    ? 'REQUIRE_INDEX'
    : validateEnum(record.evidencePolicy, EVIDENCE_POLICIES, 'evidencePolicy');
  const namespaceLabel = validateControlledLabel(record.namespaceLabel, 'namespaceLabel');
  const noteCode = record.noteCode === undefined || record.noteCode === null
    ? null
    : validateEnum(record.noteCode, SAFE_NOTE_CODES, 'noteCode');

  if (primaryOutcome === 'PASS' && completeness !== 'COMPLETE') {
    throw new EvidenceValidationError(
      'INCONSISTENT_OUTCOME',
      'primaryOutcome PASS requires completeness COMPLETE',
      { field: 'completeness' },
    );
  }
  if ((primaryOutcome === 'TIMEOUT' || primaryOutcome === 'INCOMPLETE') && completeness === 'COMPLETE') {
    throw new EvidenceValidationError(
      'INCONSISTENT_OUTCOME',
      'TIMEOUT or INCOMPLETE primaryOutcome cannot claim completeness COMPLETE',
      { field: 'completeness' },
    );
  }
  if (completeness === 'COMPLETE') {
    for (let i = 0; i < validatedEvents.length; i += 1) {
      if (validatedEvents[i].completeness !== 'COMPLETE') {
        throw new EvidenceValidationError(
          'INCONSISTENT_OUTCOME',
          `Metadata completeness COMPLETE conflicts with incomplete events[${i}]`,
          { field: `events[${i}].completeness` },
        );
      }
      if (primaryOutcome === 'PASS' && validatedEvents[i].outcome !== 'PASS') {
        throw new EvidenceValidationError(
          'INCONSISTENT_OUTCOME',
          `Metadata PASS/COMPLETE conflicts with non-PASS events[${i}]`,
          { field: `events[${i}].outcome` },
        );
      }
    }
  }

  return Object.freeze({
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    runId: validateIdentifier(record.runId, 'runId'),
    invocationId: validateIdentifier(record.invocationId, 'invocationId'),
    namespaceLabel,
    evidencePolicy,
    recordedAtUtc,
    startedAtUtc,
    endedAtUtc,
    stageDurationMs,
    testDurationMs,
    actionDurationMs,
    primaryOutcome,
    evidenceOutcome,
    cleanupOutcome,
    completeness,
    events: Object.freeze(validatedEvents),
    noteCode,
  });
}

function assertIdentityAgreement(metadata, artifactIndex) {
  if (!artifactIndex) return;
  if (artifactIndex.runId !== metadata.runId || artifactIndex.invocationId !== metadata.invocationId) {
    throw new EvidenceValidationError(
      'IDENTITY_MISMATCH',
      'Metadata and artifactIndex runId/invocationId must match exactly',
      { field: 'invocationId' },
    );
  }
}

/**
 * Evaluates independent primary, evidence, and cleanup outcomes fail-closed.
 * Requires verified artifact integrity for any PASS verdict unless evidencePolicy is OPTIONAL_EMPTY.
 */
export function evaluateOverallVerificationState(metadata, artifactIndex = null, options = {}) {
  const validatedMeta = validateEvidenceMetadata(metadata);
  const counts = { PRESENT: 0, MISSING: 0, NOT_COLLECTED: 0, RESTRICTED: 0 };
  let integrityVerified = false;
  let integrityFailed = false;

  if (artifactIndex !== null) {
    assertAllowedKeys(artifactIndex, ALLOWED_INDEX_FIELDS, 'artifactIndex');
    if (artifactIndex.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
      throw new EvidenceValidationError(
        'INVALID_SCHEMA_VERSION',
        `Unsupported artifactIndex schemaVersion; expected ${EVIDENCE_SCHEMA_VERSION}`,
        { field: 'schemaVersion' },
      );
    }
    validateIdentifier(artifactIndex.runId, 'artifactIndex.runId');
    validateIdentifier(artifactIndex.invocationId, 'artifactIndex.invocationId');
    validateUtcTimestamp(artifactIndex.generatedAtUtc, 'artifactIndex.generatedAtUtc', { nullable: false });
    if (!Array.isArray(artifactIndex.artifacts)) {
      throw new EvidenceValidationError('INVALID_INDEX_ENTRY', 'artifactIndex.artifacts must be an array', {
        field: 'artifacts',
      });
    }
    assertIdentityAgreement(validatedMeta, artifactIndex);

    for (let i = 0; i < artifactIndex.artifacts.length; i += 1) {
      const entry = validateArtifactEntry(artifactIndex.artifacts[i], validatedMeta.invocationId, i);
      counts[entry.status] += 1;
    }

    let check = null;
    if (options.rootDir) {
      check = verifyArtifactIndex({ rootDir: options.rootDir, index: artifactIndex });
    }

    if (check) {
      const hasCorruptOrMissingPresent = check.issues.some(
        (iss) =>
          iss.code === 'ARTIFACT_MISSING' ||
          iss.code === 'ARTIFACT_SIZE_MISMATCH' ||
          iss.code === 'ARTIFACT_HASH_MISMATCH' ||
          iss.code === 'ARTIFACT_INCOMPLETE',
      );
      if (hasCorruptOrMissingPresent) {
        integrityFailed = true;
      } else if (
        validatedMeta.evidencePolicy === 'OPTIONAL_EMPTY' ||
        artifactIndex.artifacts.length > 0
      ) {
        integrityVerified = check.valid;
      }
    }
  } else if (validatedMeta.evidencePolicy === 'OPTIONAL_EMPTY') {
    integrityVerified = true;
  }

  const primaryFailed =
    validatedMeta.primaryOutcome === 'FAIL' ||
    validatedMeta.primaryOutcome === 'TIMEOUT' ||
    validatedMeta.primaryOutcome === 'ERROR';
  const primaryIncomplete = validatedMeta.primaryOutcome === 'INCOMPLETE';
  const cleanupFailed = validatedMeta.cleanupOutcome === 'FAIL';
  const cleanupNotVerified = validatedMeta.cleanupOutcome !== 'PASS';

  const requiredEvidenceMissing =
    validatedMeta.evidencePolicy === 'REQUIRE_INDEX' &&
    (artifactIndex === null || artifactIndex.artifacts.length === 0);

  const evidenceGap =
    integrityFailed ||
    !integrityVerified ||
    requiredEvidenceMissing ||
    validatedMeta.evidenceOutcome !== 'COMPLETE' ||
    validatedMeta.completeness !== 'COMPLETE' ||
    counts.MISSING > 0 ||
    counts.NOT_COLLECTED > 0 ||
    counts.RESTRICTED > 0;

  let overallStatus = 'PASS';
  if (primaryFailed || cleanupFailed || integrityFailed || validatedMeta.evidenceOutcome === 'FAILED') {
    overallStatus = 'FAIL';
  } else if (primaryIncomplete || cleanupNotVerified || evidenceGap) {
    overallStatus = 'INCOMPLETE';
  }

  return Object.freeze({
    overallStatus,
    integrityVerified: integrityVerified && !integrityFailed,
    blocking: overallStatus !== 'PASS',
    primaryOutcome: validatedMeta.primaryOutcome,
    evidenceOutcome: validatedMeta.evidenceOutcome,
    cleanupOutcome: validatedMeta.cleanupOutcome,
    completeness: validatedMeta.completeness,
    artifactCounts: Object.freeze(counts),
  });
}

export function buildSanitizedSummary(metadata, artifactIndex = null, options = {}) {
  const validated = validateEvidenceMetadata(metadata);
  const state = evaluateOverallVerificationState(validated, artifactIndex, options);

  const summary = {
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    runId: validated.runId,
    invocationId: validated.invocationId,
    namespaceLabel: validated.namespaceLabel,
    evidencePolicy: validated.evidencePolicy,
    recordedAtUtc: validated.recordedAtUtc,
    primaryOutcome: state.primaryOutcome,
    evidenceOutcome: state.evidenceOutcome,
    cleanupOutcome: state.cleanupOutcome,
    completeness: state.completeness,
    integrityVerified: state.integrityVerified,
    blocking: state.blocking,
    overallStatus: state.overallStatus,
    artifactCounts: state.artifactCounts,
    noteCode: validated.noteCode,
  };

  assertAllowedKeys(summary, ALLOWED_SUMMARY_FIELDS, 'sanitizedSummary');
  return Object.freeze(summary);
}

/**
 * Validates a relative path without filesystem access.
 * Rejects traversal, absolute paths, drive letters, backslashes, control chars, and Windows unsafe segments.
 */
export function assertSafeRelativePath(relPath, fieldName = 'relativePath') {
  if (typeof relPath !== 'string' || relPath.length === 0) {
    throw new EvidenceValidationError('UNSAFE_PATH', `Empty or invalid path in ${fieldName}`, {
      field: fieldName,
    });
  }
  assertNoSecretSentinelInString(relPath, fieldName);
  if (
    /[\x00-\x1f\x7f]/.test(relPath) ||
    relPath.includes('\\') ||
    relPath.startsWith('/') ||
    /^[A-Za-z]:/.test(relPath) ||
    relPath.includes(':') ||
    path.isAbsolute(relPath)
  ) {
    throw new EvidenceValidationError('UNSAFE_PATH', `Unsafe or absolute path rejected in ${fieldName}`, {
      field: fieldName,
    });
  }
  const segments = relPath.split('/');
  for (const seg of segments) {
    if (
      !seg ||
      seg === '.' ||
      seg === '..' ||
      seg.endsWith('.') ||
      seg.endsWith(' ') ||
      WINDOWS_DEVICE_RE.test(seg)
    ) {
      throw new EvidenceValidationError('UNSAFE_PATH', `Unsafe path segment rejected in ${fieldName}`, {
        field: fieldName,
      });
    }
  }
  return relPath;
}

/**
 * Binds an input artifact path strictly to diagnostics/<invocationId>/ and rejects reserved constituent files.
 */
export function assertSafeInvocationArtifactPath(invocationId, relPath, fieldName = 'relativePath') {
  const safeId = validateIdentifier(invocationId, 'invocationId');
  const safeRel = assertSafeRelativePath(relPath, fieldName);
  const requiredPrefix = `diagnostics/${safeId}/`;
  if (!safeRel.startsWith(requiredPrefix)) {
    throw new EvidenceValidationError(
      'INVOCATION_ISOLATION_VIOLATION',
      `Artifact path must reside under diagnostics/<invocationId>/`,
      { field: fieldName },
    );
  }
  const remainder = safeRel.slice(requiredPrefix.length);
  if (RESERVED_CONSTITUENT_NAMES.has(remainder.toLowerCase())) {
    throw new EvidenceValidationError(
      'RESERVED_ARTIFACT_NAME',
      `Artifact path cannot reference reserved constituent file`,
      { field: fieldName },
    );
  }
  return safeRel;
}

/**
 * Checks that rootDir is a real non-symlink directory and that every existing
 * segment along relPath is contained inside rootDir without symlinks/reparse points.
 * Limitation: user-space lstat checks reduce but cannot eliminate kernel-level TOCTOU races.
 */
export function assertSafeContainedPath(rootDir, relPath) {
  if (typeof rootDir !== 'string' || rootDir.length === 0) {
    throw new EvidenceValidationError('UNSAFE_PATH', 'Caller-owned rootDir is required', {
      field: 'rootDir',
    });
  }
  const resolvedRoot = path.resolve(rootDir);
  if (!existsSync(resolvedRoot)) {
    throw new EvidenceValidationError('UNSAFE_PATH', 'Caller-owned rootDir does not exist', {
      field: 'rootDir',
    });
  }
  const rootStat = lstatSync(resolvedRoot);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new EvidenceValidationError(
      'SYMLINK_REJECTED',
      'rootDir must be a real non-symlink directory',
      { field: 'rootDir' },
    );
  }

  const safeRel = assertSafeRelativePath(relPath);
  const resolvedTarget = path.resolve(resolvedRoot, ...safeRel.split('/'));
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new EvidenceValidationError('UNSAFE_PATH', 'Resolved path escapes rootDir', {
      field: 'relativePath',
    });
  }

  let cursor = resolvedRoot;
  for (const seg of safeRel.split('/')) {
    cursor = path.join(cursor, seg);
    if (existsSync(cursor)) {
      const st = lstatSync(cursor);
      if (st.isSymbolicLink()) {
        throw new EvidenceValidationError(
          'SYMLINK_REJECTED',
          'Symbolic link or reparse point rejected inside evidence root',
          { field: 'relativePath' },
        );
      }
    }
  }

  return resolvedTarget;
}

export function getInvocationRelativePaths(invocationId) {
  const safeId = validateIdentifier(invocationId, 'invocationId');
  const base = `diagnostics/${safeId}`;
  return Object.freeze({
    dir: base,
    metadata: `${base}/metadata.json`,
    artifactIndex: `${base}/artifact-index.json`,
    sanitizedSummary: `${base}/sanitized-summary.json`,
    finalization: `${base}/finalization.json`,
  });
}

function ensureSafeDirectoryChain(rootDir, relDir) {
  const safeRel = assertSafeRelativePath(relDir, 'directory');
  assertSafeContainedPath(rootDir, safeRel);
  const resolvedRoot = path.resolve(rootDir);
  let cursor = resolvedRoot;
  for (const seg of safeRel.split('/')) {
    cursor = path.join(cursor, seg);
    if (existsSync(cursor)) {
      const st = lstatSync(cursor);
      if (st.isSymbolicLink() || !st.isDirectory()) {
        throw new EvidenceValidationError(
          'SYMLINK_REJECTED',
          'Existing directory segment is a symlink or non-directory',
          { field: 'directory' },
        );
      }
    } else {
      mkdirSync(cursor);
    }
  }
  return cursor;
}

/**
 * Atomically publishes finalized JSON without overwriting any existing target.
 * Verifies complete write before fsync and surfaces owned temp cleanup failures.
 */
export function writeJsonAtomicNoOverwrite(rootDir, relPath, data, { onBeforeTempCleanup = null } = {}) {
  const targetPath = assertSafeContainedPath(rootDir, relPath);
  if (existsSync(targetPath)) {
    throw new EvidenceValidationError(
      'OVERWRITE_FORBIDDEN',
      `Target evidence file already exists`,
      { field: 'relativePath' },
    );
  }

  const parentRel = relPath.split('/').slice(0, -1).join('/');
  if (parentRel) {
    ensureSafeDirectoryChain(rootDir, parentRel);
  }

  const tmpRel = `${relPath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const tmpPath = assertSafeContainedPath(rootDir, tmpRel);
  const buf = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, 'utf8');

  let fd = null;
  let createdTmp = false;
  let publishErr = null;

  try {
    fd = openSync(tmpPath, 'wx', 0o600);
    createdTmp = true;
    let offset = 0;
    while (offset < buf.byteLength) {
      const written = writeSync(fd, buf, offset, buf.byteLength - offset);
      if (written <= 0) {
        throw new EvidenceValidationError('INCOMPLETE_WRITE', 'Incomplete write to staging file', {
          field: 'relativePath',
        });
      }
      offset += written;
    }
    fsyncSync(fd);
    closeSync(fd);
    fd = null;

    linkSync(tmpPath, targetPath);
  } catch (err) {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        // Ignore close error when already handling failure.
      }
    }
    if (err && (err.code === 'EEXIST' || err.code === 'ERR_FS_EEXIST')) {
      publishErr = new EvidenceValidationError(
        'OVERWRITE_FORBIDDEN',
        `Atomic no-overwrite check detected existing target`,
        { field: 'relativePath' },
      );
    } else if (err instanceof EvidenceValidationError) {
      publishErr = err;
    } else {
      publishErr = new EvidenceValidationError(
        'ATOMIC_PUBLISH_FAILED',
        `Failed atomic no-overwrite publication`,
        { field: 'relativePath' },
      );
    }
  }

  let cleanupErr = null;
  if (createdTmp && existsSync(tmpPath)) {
    try {
      if (onBeforeTempCleanup) onBeforeTempCleanup(tmpPath);
      unlinkSync(tmpPath);
    } catch {
      cleanupErr = new EvidenceValidationError(
        'TEMP_CLEANUP_FAILED',
        `Failed to remove owned temporary staging file`,
        { field: 'relativePath' },
      );
    }
  }

  if (publishErr) throw publishErr;
  if (cleanupErr) throw cleanupErr;
  return targetPath;
}

function assertRegularFileAndHash(rootDir, relPath) {
  const targetPath = assertSafeContainedPath(rootDir, relPath);
  if (!existsSync(targetPath)) {
    return { exists: false, isRegular: false, byteCount: null, sha256: null };
  }
  const lstat = lstatSync(targetPath);
  if (lstat.isSymbolicLink()) {
    throw new EvidenceValidationError('SYMLINK_REJECTED', 'Symbolic link rejected', {
      field: 'relativePath',
    });
  }
  const st = statSync(targetPath);
  if (!st.isFile()) {
    return { exists: true, isRegular: false, byteCount: null, sha256: null };
  }
  const buf = readFileSync(targetPath);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  return { exists: true, isRegular: true, byteCount: buf.byteLength, sha256 };
}

export function validateArtifactEntry(entry, expectedInvocationId, index = 0) {
  const ctx = `artifacts[${index}]`;
  assertAllowedKeys(entry, ALLOWED_ARTIFACT_FIELDS, ctx);

  const artifactId = validateIdentifier(entry.artifactId, `${ctx}.artifactId`);
  const invocationId = validateIdentifier(entry.invocationId, `${ctx}.invocationId`);
  if (expectedInvocationId && invocationId !== expectedInvocationId) {
    throw new EvidenceValidationError(
      'IDENTITY_MISMATCH',
      `Artifact invocationId does not match index invocationId at ${ctx}`,
      { field: `${ctx}.invocationId` },
    );
  }

  const artifactType = validateEnum(entry.artifactType, ARTIFACT_TYPES, `${ctx}.artifactType`);
  const status = validateEnum(entry.status, ARTIFACT_STATUSES, `${ctx}.status`);
  const completeness = validateEnum(entry.completeness, COMPLETENESS_STATES, `${ctx}.completeness`);
  const captureSource = validateEnum(entry.captureSource, CAPTURE_SOURCES, `${ctx}.captureSource`);

  let relativePath = null;
  let byteCount = null;
  let sha256 = null;

  if (status === 'PRESENT') {
    relativePath = assertSafeInvocationArtifactPath(invocationId, entry.relativePath, `${ctx}.relativePath`);
    if (typeof entry.byteCount !== 'number' || !Number.isInteger(entry.byteCount) || entry.byteCount < 0) {
      throw new EvidenceValidationError(
        'INVALID_DURATION',
        `PRESENT artifact requires nonnegative integer byteCount at ${ctx}`,
        { field: `${ctx}.byteCount` },
      );
    }
    if (typeof entry.sha256 !== 'string' || !SHA256_RE.test(entry.sha256)) {
      throw new EvidenceValidationError(
        'INVALID_HASH',
        `PRESENT artifact requires 64-char lowercase hex sha256 at ${ctx}`,
        { field: `${ctx}.sha256` },
      );
    }
    byteCount = entry.byteCount;
    sha256 = entry.sha256;
  } else {
    if (entry.relativePath !== null && entry.relativePath !== undefined) {
      throw new EvidenceValidationError(
        'INVALID_INDEX_ENTRY',
        `Non-PRESENT artifact must have null relativePath at ${ctx}`,
        { field: `${ctx}.relativePath` },
      );
    }
    if (entry.byteCount !== null && entry.byteCount !== undefined) {
      throw new EvidenceValidationError(
        'INVALID_INDEX_ENTRY',
        `Non-PRESENT artifact must have null byteCount at ${ctx}`,
        { field: `${ctx}.byteCount` },
      );
    }
    if (entry.sha256 !== null && entry.sha256 !== undefined) {
      throw new EvidenceValidationError(
        'INVALID_INDEX_ENTRY',
        `Non-PRESENT artifact must have null sha256 at ${ctx}`,
        { field: `${ctx}.sha256` },
      );
    }
  }

  return Object.freeze({
    artifactId,
    invocationId,
    artifactType,
    status,
    relativePath,
    byteCount,
    sha256,
    completeness,
    captureSource,
  });
}

export function buildArtifactIndex({ rootDir, runId, invocationId, generatedAtUtc, artifacts }) {
  const safeRunId = validateIdentifier(runId, 'runId');
  const safeInvocationId = validateIdentifier(invocationId, 'invocationId');
  const safeTimestamp = validateUtcTimestamp(generatedAtUtc, 'generatedAtUtc', { nullable: false });

  if (!Array.isArray(artifacts)) {
    throw new EvidenceValidationError('MISSING_REQUIRED_FIELD', 'artifacts must be an array', {
      field: 'artifacts',
    });
  }

  const seenIds = new Set();
  const seenPaths = new Set();
  const entries = artifacts.map((item, idx) => {
    assertAllowedKeys(item, ALLOWED_ARTIFACT_FIELDS, `artifacts[${idx}]`);
    const artifactId = validateIdentifier(item.artifactId, `artifacts[${idx}].artifactId`);
    if (seenIds.has(artifactId)) {
      throw new EvidenceValidationError(
        'DUPLICATE_ARTIFACT_ID',
        `Duplicate artifactId at artifacts[${idx}]`,
        { field: `artifacts[${idx}].artifactId` },
      );
    }
    seenIds.add(artifactId);

    const status = validateEnum(item.status, ARTIFACT_STATUSES, `artifacts[${idx}].status`);
    if (status === 'PRESENT') {
      const safeRel = assertSafeInvocationArtifactPath(
        safeInvocationId,
        item.relativePath,
        `artifacts[${idx}].relativePath`,
      );
      const safeRelKey = safeRel.toLowerCase();
      if (seenPaths.has(safeRelKey)) {
        throw new EvidenceValidationError(
          'DUPLICATE_ARTIFACT_PATH',
          `Duplicate artifact relativePath at artifacts[${idx}]`,
          { field: `artifacts[${idx}].relativePath` },
        );
      }
      seenPaths.add(safeRelKey);

      const actual = assertRegularFileAndHash(rootDir, safeRel);
      if (!actual.exists || !actual.isRegular) {
        throw new EvidenceValidationError(
          'ARTIFACT_MISSING',
          `Referenced PRESENT artifact missing or not a regular file at artifacts[${idx}]`,
          { field: `artifacts[${idx}].relativePath` },
        );
      }
      return validateArtifactEntry(
        {
          ...item,
          invocationId: item.invocationId ?? safeInvocationId,
          relativePath: safeRel,
          byteCount: actual.byteCount,
          sha256: actual.sha256,
        },
        safeInvocationId,
        idx,
      );
    }

    return validateArtifactEntry(
      {
        ...item,
        invocationId: item.invocationId ?? safeInvocationId,
        relativePath: null,
        byteCount: null,
        sha256: null,
      },
      safeInvocationId,
      idx,
    );
  });

  return Object.freeze({
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    runId: safeRunId,
    invocationId: safeInvocationId,
    generatedAtUtc: safeTimestamp,
    artifacts: Object.freeze(entries),
  });
}

export function verifyArtifactIndex({ rootDir, index }) {
  assertAllowedKeys(index, ALLOWED_INDEX_FIELDS, 'artifactIndex');
  if (index.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
    throw new EvidenceValidationError(
      'INVALID_SCHEMA_VERSION',
      `Unsupported schemaVersion; expected ${EVIDENCE_SCHEMA_VERSION}`,
      { field: 'schemaVersion' },
    );
  }
  const safeRunId = validateIdentifier(index.runId, 'runId');
  const safeInvocationId = validateIdentifier(index.invocationId, 'invocationId');
  validateUtcTimestamp(index.generatedAtUtc, 'generatedAtUtc', { nullable: false });

  if (!Array.isArray(index.artifacts)) {
    throw new EvidenceValidationError('MISSING_REQUIRED_FIELD', 'artifacts must be an array', {
      field: 'artifacts',
    });
  }

  const seenIds = new Set();
  const seenPaths = new Set();
  const issues = [];
  let verifiedPresentCount = 0;

  index.artifacts.forEach((rawEntry, idx) => {
    const entry = validateArtifactEntry(rawEntry, safeInvocationId, idx);
    if (seenIds.has(entry.artifactId)) {
      throw new EvidenceValidationError(
        'DUPLICATE_ARTIFACT_ID',
        `Duplicate artifactId at artifacts[${idx}]`,
        { field: `artifacts[${idx}].artifactId` },
      );
    }
    seenIds.add(entry.artifactId);

    if (entry.status === 'PRESENT') {
      const relKey = entry.relativePath.toLowerCase();
      if (seenPaths.has(relKey)) {
        throw new EvidenceValidationError(
          'DUPLICATE_ARTIFACT_PATH',
          `Duplicate artifact relativePath at artifacts[${idx}]`,
          { field: `artifacts[${idx}].relativePath` },
        );
      }
      seenPaths.add(relKey);

      const actual = assertRegularFileAndHash(rootDir, entry.relativePath);
      if (!actual.exists || !actual.isRegular) {
        issues.push({ artifactId: entry.artifactId, code: 'ARTIFACT_MISSING' });
        return;
      }
      if (actual.byteCount !== entry.byteCount) {
        issues.push({ artifactId: entry.artifactId, code: 'ARTIFACT_SIZE_MISMATCH' });
        return;
      }
      if (actual.sha256 !== entry.sha256) {
        issues.push({ artifactId: entry.artifactId, code: 'ARTIFACT_HASH_MISMATCH' });
        return;
      }
      if (entry.completeness !== 'COMPLETE') {
        issues.push({ artifactId: entry.artifactId, code: 'ARTIFACT_INCOMPLETE' });
        return;
      }
      verifiedPresentCount += 1;
    } else {
      issues.push({ artifactId: entry.artifactId, code: `ARTIFACT_${entry.status}` });
    }
  });

  return Object.freeze({
    runId: safeRunId,
    invocationId: safeInvocationId,
    valid: issues.length === 0,
    verifiedPresentCount,
    totalArtifacts: index.artifacts.length,
    issues: Object.freeze(issues),
  });
}

/**
 * Publishes an invocation evidence package with a finalization record written LAST.
 * Fails closed on corrupt PRESENT artifacts, identity mismatches, or any constituent collision.
 */
export function publishInvocationEvidence({
  rootDir,
  metadata,
  artifactIndex = null,
  finalizedAtUtc = null,
  faultInjector = null,
}) {
  const validatedMeta = validateEvidenceMetadata(metadata);
  const paths = getInvocationRelativePaths(validatedMeta.invocationId);

  for (const constituentRel of [paths.metadata, paths.artifactIndex, paths.sanitizedSummary, paths.finalization]) {
    if (existsSync(assertSafeContainedPath(rootDir, constituentRel))) {
      throw new EvidenceValidationError(
        'DUPLICATE_INVOCATION',
        `Invocation constituent already exists`,
        { field: 'invocationId' },
      );
    }
  }

  let indexCheck = null;
  if (artifactIndex !== null) {
    indexCheck = verifyArtifactIndex({ rootDir, index: artifactIndex });
    assertIdentityAgreement(validatedMeta, artifactIndex);

    const corrupt = indexCheck.issues.find(
      (iss) =>
        iss.code === 'ARTIFACT_MISSING' ||
        iss.code === 'ARTIFACT_SIZE_MISMATCH' ||
        iss.code === 'ARTIFACT_HASH_MISMATCH' ||
        iss.code === 'ARTIFACT_INCOMPLETE',
    );
    if (corrupt) {
      throw new EvidenceValidationError(
        'INTEGRITY_CHECK_FAILED',
        `Artifact integrity check failed (${corrupt.code})`,
        { field: 'artifactIndex' },
      );
    }
  }

  const summary = buildSanitizedSummary(validatedMeta, artifactIndex, {
    rootDir,
  });

  const finalTimestamp = validateUtcTimestamp(
    finalizedAtUtc ?? validatedMeta.recordedAtUtc,
    'finalizedAtUtc',
    { nullable: false },
  );

  if (faultInjector) faultInjector('beforeMetadata');
  const metadataPath = writeJsonAtomicNoOverwrite(rootDir, paths.metadata, validatedMeta, {
    onBeforeTempCleanup: faultInjector ? () => faultInjector('beforeTempCleanup') : null,
  });

  let indexPath = null;
  if (artifactIndex !== null) {
    if (faultInjector) faultInjector('beforeArtifactIndex');
    indexPath = writeJsonAtomicNoOverwrite(rootDir, paths.artifactIndex, artifactIndex);
  }

  if (faultInjector) faultInjector('beforeSanitizedSummary');
  const summaryPath = writeJsonAtomicNoOverwrite(rootDir, paths.sanitizedSummary, summary);

  const metaActual = assertRegularFileAndHash(rootDir, paths.metadata);
  const summaryActual = assertRegularFileAndHash(rootDir, paths.sanitizedSummary);
  const indexActual = artifactIndex !== null ? assertRegularFileAndHash(rootDir, paths.artifactIndex) : null;

  const finalization = {
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    runId: validatedMeta.runId,
    invocationId: validatedMeta.invocationId,
    finalizedAtUtc: finalTimestamp,
    constituents: {
      metadata: {
        relativePath: paths.metadata,
        byteCount: metaActual.byteCount,
        sha256: metaActual.sha256,
      },
      sanitizedSummary: {
        relativePath: paths.sanitizedSummary,
        byteCount: summaryActual.byteCount,
        sha256: summaryActual.sha256,
      },
      artifactIndex: indexActual
        ? {
            relativePath: paths.artifactIndex,
            byteCount: indexActual.byteCount,
            sha256: indexActual.sha256,
          }
        : null,
    },
  };

  if (faultInjector) faultInjector('beforeFinalization');
  const finalizationPath = writeJsonAtomicNoOverwrite(rootDir, paths.finalization, finalization);

  return Object.freeze({
    invocationId: validatedMeta.invocationId,
    metadataPath,
    summaryPath,
    indexPath,
    finalizationPath,
    summary,
    finalization: Object.freeze(finalization),
  });
}

/**
 * Authoritative reader/validator: rejects any package missing a valid finalization.json
 * or whose constituents fail SHA-256, byteSize, or identity verification.
 */
export function readAndVerifyFinalizedPackage({ rootDir, invocationId }) {
  const safeId = validateIdentifier(invocationId, 'invocationId');
  const paths = getInvocationRelativePaths(safeId);

  const finCheck = assertRegularFileAndHash(rootDir, paths.finalization);
  if (!finCheck.exists || !finCheck.isRegular) {
    throw new EvidenceValidationError(
      'UNFINALIZED_PACKAGE',
      'Missing authoritative finalization record',
      { field: 'finalization' },
    );
  }

  let finalization;
  try {
    finalization = JSON.parse(readFileSync(assertSafeContainedPath(rootDir, paths.finalization), 'utf8'));
  } catch {
    throw new EvidenceValidationError('INVALID_FINALIZATION', 'Malformed finalization JSON', {
      field: 'finalization',
    });
  }

  assertAllowedKeys(finalization, ALLOWED_FINALIZATION_FIELDS, 'finalization');
  if (finalization.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
    throw new EvidenceValidationError('INVALID_SCHEMA_VERSION', 'Unsupported finalization schemaVersion', {
      field: 'schemaVersion',
    });
  }
  const runId = validateIdentifier(finalization.runId, 'finalization.runId');
  const finInvId = validateIdentifier(finalization.invocationId, 'finalization.invocationId');
  if (finInvId !== safeId) {
    throw new EvidenceValidationError('IDENTITY_MISMATCH', 'Finalization invocationId mismatch', {
      field: 'invocationId',
    });
  }
  validateUtcTimestamp(finalization.finalizedAtUtc, 'finalization.finalizedAtUtc', { nullable: false });

  if (!isPlainObject(finalization.constituents)) {
    throw new EvidenceValidationError('INVALID_FINALIZATION', 'Missing constituents map', {
      field: 'constituents',
    });
  }

  const verifyConstituent = (spec, expectedRel) => {
    if (!isPlainObject(spec) || spec.relativePath !== expectedRel) {
      throw new EvidenceValidationError('INVALID_FINALIZATION', 'Invalid constituent spec', {
        field: 'constituents',
      });
    }
    const actual = assertRegularFileAndHash(rootDir, expectedRel);
    if (!actual.exists || !actual.isRegular || actual.byteCount !== spec.byteCount || actual.sha256 !== spec.sha256) {
      throw new EvidenceValidationError(
        'FINALIZATION_HASH_MISMATCH',
        'Constituent file missing or hash/size mismatch against finalization record',
        { field: 'constituents' },
      );
    }
    return JSON.parse(readFileSync(assertSafeContainedPath(rootDir, expectedRel), 'utf8'));
  };

  const metadata = validateEvidenceMetadata(verifyConstituent(finalization.constituents.metadata, paths.metadata));
  const summaryRaw = verifyConstituent(finalization.constituents.sanitizedSummary, paths.sanitizedSummary);
  assertAllowedKeys(summaryRaw, ALLOWED_SUMMARY_FIELDS, 'sanitizedSummary');

  let artifactIndex = null;
  if (finalization.constituents.artifactIndex !== null) {
    artifactIndex = verifyConstituent(finalization.constituents.artifactIndex, paths.artifactIndex);
    verifyArtifactIndex({ rootDir, index: artifactIndex });
  }

  if (metadata.runId !== runId || metadata.invocationId !== safeId) {
    throw new EvidenceValidationError('IDENTITY_MISMATCH', 'Metadata identity does not match finalization', {
      field: 'invocationId',
    });
  }
  if (summaryRaw.runId !== runId || summaryRaw.invocationId !== safeId) {
    throw new EvidenceValidationError('IDENTITY_MISMATCH', 'Summary identity does not match finalization', {
      field: 'invocationId',
    });
  }
  assertIdentityAgreement(metadata, artifactIndex);

  const freshSummary = buildSanitizedSummary(metadata, artifactIndex, { rootDir });
  const canonicalKeys = [
    'schemaVersion',
    'runId',
    'invocationId',
    'namespaceLabel',
    'evidencePolicy',
    'recordedAtUtc',
    'primaryOutcome',
    'evidenceOutcome',
    'cleanupOutcome',
    'completeness',
    'integrityVerified',
    'blocking',
    'overallStatus',
    'noteCode',
  ];
  for (const key of canonicalKeys) {
    if (summaryRaw[key] !== freshSummary[key]) {
      throw new EvidenceValidationError(
        'PACKAGE_CONSISTENCY_MISMATCH',
        'Stored summary does not match freshly verified package state',
        { field: 'sanitizedSummary' },
      );
    }
  }
  if (
    !isPlainObject(summaryRaw.artifactCounts) ||
    summaryRaw.artifactCounts.PRESENT !== freshSummary.artifactCounts.PRESENT ||
    summaryRaw.artifactCounts.MISSING !== freshSummary.artifactCounts.MISSING ||
    summaryRaw.artifactCounts.NOT_COLLECTED !== freshSummary.artifactCounts.NOT_COLLECTED ||
    summaryRaw.artifactCounts.RESTRICTED !== freshSummary.artifactCounts.RESTRICTED
  ) {
    throw new EvidenceValidationError(
      'PACKAGE_CONSISTENCY_MISMATCH',
      'Stored summary artifactCounts do not match freshly verified package state',
      { field: 'sanitizedSummary' },
    );
  }

  const recomputedState = evaluateOverallVerificationState(metadata, artifactIndex, {
    rootDir,
  });

  return Object.freeze({
    metadata,
    summary: summaryRaw,
    artifactIndex,
    finalization,
    recomputedState,
  });
}
