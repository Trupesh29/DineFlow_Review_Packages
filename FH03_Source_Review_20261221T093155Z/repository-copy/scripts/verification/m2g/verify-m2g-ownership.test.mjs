import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  buildRunId,
  createDbOwnershipProof,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from '../harness-lib.mjs';
import { TEST_DB_BASE, TEST_DB_CONTAINER, TEST_DB_USER, validateM2gEnvContext } from './verify-m2g-env.mjs';

test('1. refuses protected persistent databases and non-5435 endpoints before any action', () => {
  const runId = buildRunId();
  for (const protectedDb of ['dineflow_ramanam', 'dineflow_dev', 'dineflow_test', 'dineflow_m1a_spike']) {
    const proof = createDbOwnershipProof(runId, 'dineflow_verify_m2g_safe01');
    assert.throws(
      () =>
        validateM2gEnvContext({
          runId,
          dbName: protectedDb,
          dbUrl: `postgresql://dineflow:dineflow@127.0.0.1:5434/${protectedDb}`,
          ownershipSecret: proof.secret,
          expectedProofHash: proof.proofHash,
          dataset: 'ramanam',
        }),
      /protected|disposable|port/i,
    );
  }
});

test('2. refuses missing, malformed, or mismatched ownership secret/proof and non-ramanam dataset', () => {
  const runId = buildRunId();
  const dbName = `dineflow_verify_m2g_${toDbSuffix(runId)}`.slice(0, 48);
  const dbUrl = `${TEST_DB_BASE}/${dbName}?schema=public`;
  const proof = createDbOwnershipProof(runId, dbName);

  assert.throws(
    () =>
      validateM2gEnvContext({
        runId,
        dbName,
        dbUrl,
        ownershipSecret: '',
        expectedProofHash: proof.proofHash,
      }),
    /ownershipSecret/i,
  );

  assert.throws(
    () =>
      validateM2gEnvContext({
        runId,
        dbName,
        dbUrl,
        ownershipSecret: proof.secret.slice(0, 62),
        expectedProofHash: proof.proofHash,
      }),
    /malformed ownershipSecret/i,
  );

  assert.throws(
    () =>
      validateM2gEnvContext({
        runId,
        dbName,
        dbUrl,
        ownershipSecret: proof.secret,
        expectedProofHash: '0'.repeat(64),
      }),
    /does not match/i,
  );

  assert.throws(
    () =>
      validateM2gEnvContext({
        runId,
        dbName,
        dbUrl,
        ownershipSecret: proof.secret,
        expectedProofHash: proof.proofHash,
        dataset: 'saffron-house',
      }),
    /ramanam/i,
  );
});

test('3. live PostgreSQL forged-marker rejection and clean cleanup on simulated failure', async () => {
  const runId = buildRunId();
  const dbName = `dineflow_verify_m2gneg_${toDbSuffix(runId)}`.slice(0, 48);
  const registry = new ResourceRegistry(runId);

  try {
    const proof = provisionOwnedDisposableDatabase({
      registry,
      container: TEST_DB_CONTAINER,
      user: TEST_DB_USER,
      dbName,
      runId,
    });

    assert.throws(
      () =>
        verifyDbOwnershipMarker({
          container: TEST_DB_CONTAINER,
          user: TEST_DB_USER,
          dbName,
          runId: `${runId}-forged`,
          ownershipSecret: proof.secret,
          expectedProofHash: proof.proofHash,
        }),
      /missing resident ownership marker|run_id/i,
    );

    const wrongProof = createDbOwnershipProof(runId, dbName);
    assert.throws(
      () =>
        verifyDbOwnershipMarker({
          container: TEST_DB_CONTAINER,
          user: TEST_DB_USER,
          dbName,
          runId,
          ownershipSecret: wrongProof.secret,
          expectedProofHash: wrongProof.proofHash,
        }),
      /cryptographic proof hash mismatch/i,
    );
  } finally {
    const cleanupResult = await registry.cleanupAll();
    assert.equal(cleanupResult.ok, true);
    const existsOut = execFileSync(
      'docker',
      [
        'exec',
        TEST_DB_CONTAINER,
        'psql',
        '-U',
        TEST_DB_USER,
        '-d',
        'postgres',
        '-t',
        '-A',
        '-c',
        `SELECT 1 FROM pg_database WHERE datname = '${dbName}';`,
      ],
      { encoding: 'utf8' },
    ).trim();
    assert.equal(existsOut, '');
  }
});
