import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import test from 'node:test';
import {
  assertDisposableDatabaseTarget,
  assertSafeEvidenceDir,
  buildRunId,
  createDbOwnershipProof,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from './harness-lib.mjs';

const REPO_ROOT = path.resolve('F:/DineFlow');

test('1. rejects persistent development database before mutation', () => {
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow:pw@127.0.0.1:5434/dineflow_dev', {
        expectedDbName: 'dineflow_dev',
        expectedPort: '5435',
      }),
    /port|persistent/i,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow_test:pw@127.0.0.1:5435/dineflow_dev', {
        expectedDbName: 'dineflow_dev',
        expectedPort: '5435',
      }),
    /Refusing to mutate persistent/,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow_test:pw@127.0.0.1:5435/dineflow_ramanam', {
        expectedDbName: 'dineflow_ramanam',
        expectedPort: '5435',
      }),
    /Refusing to mutate persistent/,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow_test:pw@127.0.0.1:5435/dineflow_test', {
        expectedDbName: 'dineflow_test',
        expectedPort: '5435',
      }),
    /Refusing to mutate persistent/,
  );
});

test('2. rejects unauthorized, remote, or mismatched database targets', () => {
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://u:p@db.example.com:5435/dineflow_verify_abc123', {
        expectedDbName: 'dineflow_verify_abc123',
        expectedPort: '5435',
      }),
    /non-local verification database host/,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://u:p@127.0.0.1:5435/unapproved_db', {
        expectedDbName: 'unapproved_db',
        expectedPort: '5435',
      }),
    /non-disposable database name/,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://u:p@127.0.0.1:5435/dineflow_verify_other123', {
        expectedDbName: 'dineflow_verify_mine123',
        expectedPort: '5435',
      }),
    /does not match run-owned target/,
  );
});

test('3. accepts uniquely owned disposable databases on authorized local ports', () => {
  const runId = buildRunId(new Date('2026-12-13T06:00:00Z'), 'ab12cd34');
  const dbName = `dineflow_verify_${toDbSuffix(runId)}`;
  const res = assertDisposableDatabaseTarget(`postgresql://dineflow_test:pw@127.0.0.1:5435/${dbName}`, {
    expectedDbName: dbName,
    expectedPort: '5435',
  });
  assert.equal(res.dbName, dbName);
  assert.equal(res.port, '5435');

  const m1aDb = `dineflow_verify_m1a_${toDbSuffix(runId)}`;
  const m1aRes = assertDisposableDatabaseTarget(`postgresql://dineflow_spike:pw@127.0.0.1:5433/${m1aDb}`, {
    expectedDbName: m1aDb,
    expectedPort: '5433',
  });
  assert.equal(m1aRes.dbName, m1aDb);
  assert.equal(m1aRes.port, '5433');
});

test('4. rejects historical evidence directories as writable destinations', () => {
  assert.throws(
    () => assertSafeEvidenceDir(path.join(REPO_ROOT, 'docs/milestones/M1D/screenshots'), REPO_ROOT),
    /historical directory/,
  );
  assert.throws(
    () => assertSafeEvidenceDir(path.join(REPO_ROOT, 'docs/milestones/M1_FINAL_CLOSURE/evidence'), REPO_ROOT),
    /historical directory/,
  );
  assert.throws(
    () => assertSafeEvidenceDir(path.join(REPO_ROOT, 'engineering/spikes/m1a/docs/screenshots'), REPO_ROOT),
    /historical directory/,
  );
});

test('5. separate verification runs produce distinct non-overlapping run directories', () => {
  const r1 = buildRunId(new Date('2026-12-13T06:00:00Z'));
  const r2 = buildRunId(new Date('2026-12-13T06:00:00Z'));
  assert.notEqual(r1, r2);
  const d1 = assertSafeEvidenceDir(path.join(REPO_ROOT, 'docs/evidence/verification-runs/M1', r1), REPO_ROOT);
  const d2 = assertSafeEvidenceDir(path.join(REPO_ROOT, 'docs/evidence/verification-runs/M1', r2), REPO_ROOT);
  assert.notEqual(d1, d2);
});

test('6 & 7. controlled stage failure invokes cleanup only for registered run-owned resources', async () => {
  const calls = [];
  const proof = createDbOwnershipProof('run-1', 'dineflow_verify_run1abc');
  const registry = new ResourceRegistry('run-1', {
    execFile: (file, args) => calls.push([file, ...args]),
    execQuery: (_file, args) => {
      const sql = args[args.length - 1];
      if (sql.includes('pg_database')) return '1\n';
      return `dineflow_verify_run1abc|run-1|dineflow_verify_run1abc|${proof.proofHash}\n`;
    },
    stopProc: async (child) => calls.push(['stopProc', child.label]),
  });

  registry.registerProcess('api-1', { label: 'api-1' });
  registry.registerContainer('dineflow-nginx-http-run1');
  registry.registerNetwork('dineflow-verify-net-run1');
  registry.registerDatabase({
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: 'dineflow_verify_run1abc',
    ownershipSecret: proof.secret,
    expectedProofHash: proof.proofHash,
  });

  let stageError = null;
  try {
    throw new Error('simulated stage failure');
  } catch (err) {
    stageError = err;
  } finally {
    const cleanupResult = await registry.cleanupAll();
    assert.equal(cleanupResult.ok, true);
    assert.equal(evaluateOverallStatus({ stageError, cleanupResult }), 'FAIL');
  }

  assert.deepEqual(calls, [
    ['stopProc', 'api-1'],
    ['docker', 'rm', '-f', 'dineflow-nginx-http-run1'],
    ['docker', 'network', 'rm', 'dineflow-verify-net-run1'],
    [
      'docker',
      'exec',
      'dineflow-postgres-test',
      'psql',
      '-U',
      'dineflow_test',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      'DROP DATABASE IF EXISTS "dineflow_verify_run1abc" WITH (FORCE);',
    ],
  ]);
});

test('8 & 9. mandatory test failure or cleanup failure cannot produce overall PASS', async () => {
  assert.equal(evaluateOverallStatus({ stageError: new Error('test failed'), cleanupResult: { ok: true, errors: [] } }), 'FAIL');

  const failingRegistry = new ResourceRegistry('run-2', {
    execFile: () => {
      throw new Error('docker rm failed');
    },
    stopProc: async () => {},
  });
  failingRegistry.registerContainer('dineflow-nginx-http-run2');
  const cleanupResult = await failingRegistry.cleanupAll();
  assert.equal(cleanupResult.ok, false);
  assert.equal(evaluateOverallStatus({ stageError: null, cleanupResult }), 'FAIL');
});

test('10. database ownership proofs are unique 64-hex secrets bound to run and db', () => {
  const p1 = createDbOwnershipProof('run-a', 'dineflow_verify_int_10');
  const p2 = createDbOwnershipProof('run-a', 'dineflow_verify_int_10');
  assert.match(p1.secret, /^[a-f0-9]{64}$/);
  assert.match(p1.proofHash, /^[a-f0-9]{64}$/);
  assert.notEqual(p1.secret, p2.secret);
  assert.notEqual(p1.proofHash, p2.proofHash);
});

test('11. rejects missing ownership metadata and mismatched proof at registration and cleanup', async () => {
  const p = createDbOwnershipProof('run-x', 'dineflow_verify_meta_1');
  const reg = new ResourceRegistry('run-x');
  assert.throws(
    () => reg.registerDatabase({ container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: 'dineflow_verify_meta_1' }),
    /without a valid 64-hex ownershipSecret/,
  );
  assert.throws(
    () =>
      reg.registerDatabase({
        container: 'dineflow-postgres-test',
        user: 'dineflow_test',
        dbName: 'dineflow_verify_meta_1',
        ownershipSecret: p.secret,
        expectedProofHash: '0'.repeat(64),
      }),
    /mismatched expectedProofHash/,
  );

  for (const [label, markerOut, expectedErr] of [
    ['missing marker row', 'dineflow_verify_meta_1|MISSING_MARKER', /missing resident ownership marker/],
    ['mismatched proof hash', `dineflow_verify_meta_1|run-x|dineflow_verify_meta_1|${'f'.repeat(64)}`, /proof hash mismatch/],
    ['incorrect run_id', `dineflow_verify_meta_1|other-run|dineflow_verify_meta_1|${p.proofHash}`, /marker run_id/],
    ['incorrect marker db_name', `dineflow_verify_meta_1|run-x|dineflow_verify_other|${p.proofHash}`, /marker db_name/],
    ['current_database mismatch', `dineflow_ramanam|run-x|dineflow_verify_meta_1|${p.proofHash}`, /connected database mismatch/],
  ]) {
    let dropped = false;
    const r = new ResourceRegistry('run-x', {
      execFile: () => {
        dropped = true;
      },
      execQuery: (_file, args) => (args[args.length - 1].includes('pg_database') ? '1\n' : `${markerOut}\n`),
    });
    r.registerDatabase({
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: 'dineflow_verify_meta_1',
      ownershipSecret: p.secret,
      expectedProofHash: p.proofHash,
    });
    const res = await r.cleanupAll();
    assert.equal(dropped, false, `${label} must not execute DROP DATABASE`);
    assert.equal(res.ok, false, `${label} must fail cleanup`);
    assert.match(res.errors[0] ?? '', expectedErr);
    assert.equal(evaluateOverallStatus({ stageError: null, cleanupResult: res }), 'FAIL');
  }
});

test('12. already-absent disposable database is reported safely without dropping another target', async () => {
  const p = createDbOwnershipProof('run-absent', 'dineflow_verify_absent_1');
  let dropped = false;
  const reg = new ResourceRegistry('run-absent', {
    execFile: () => {
      dropped = true;
    },
    execQuery: () => '',
  });
  reg.registerDatabase({
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: 'dineflow_verify_absent_1',
    ownershipSecret: p.secret,
    expectedProofHash: p.proofHash,
  });
  const res = await reg.cleanupAll();
  assert.equal(dropped, false);
  assert.equal(res.ok, true);
  assert.deepEqual(res.cleaned.absentDatabases, ['dineflow_verify_absent_1']);
  assert.deepEqual(res.cleaned.databases, []);
});

test('13. live PostgreSQL forged-context rejection probe and duplicate-adopt prevention', async () => {
  const runId = buildRunId();
  const dbName = `dineflow_verify_probe_${toDbSuffix(runId)}`.slice(0, 48);
  const genuineRegistry = new ResourceRegistry(runId);

  const proof = provisionOwnedDisposableDatabase({
    registry: genuineRegistry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName,
    runId,
  });

  // Cannot silently adopt an already-existing database
  assert.throws(() => {
    provisionOwnedDisposableDatabase({
      registry: new ResourceRegistry(buildRunId()),
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId: 'other-run',
    });
  });

  // Forged context with different runId + forged secret must fail closed and leave DB intact
  const forgedSecret = 'a'.repeat(64);
  const forgedHash = createHash('sha256').update(forgedSecret).digest('hex');
  const forgedRegistry = new ResourceRegistry('forged-run-id');
  forgedRegistry.registerDatabase({
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName,
    ownershipSecret: forgedSecret,
    expectedProofHash: forgedHash,
  });

  const forgedCleanup = await forgedRegistry.cleanupAll();
  assert.equal(forgedCleanup.ok, false);
  assert.equal(evaluateOverallStatus({ stageError: null, cleanupResult: forgedCleanup }), 'FAIL');
  assert.doesNotMatch(forgedCleanup.errors.join(' '), new RegExp(proof.secret));

  const stillExists = execFileSync(
    'docker',
    ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', 'postgres', '-t', '-A', '-c', `SELECT 1 FROM pg_database WHERE datname='${dbName}';`],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(stillExists, '1');

  // Verify genuine marker still matches before authorized cleanup
  const verified = verifyDbOwnershipMarker({
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName,
    runId,
    ownershipSecret: proof.secret,
    expectedProofHash: proof.proofHash,
  });
  assert.equal(verified.exists, true);
  assert.equal(verified.verified, true);

  // Authorized cleanup removes the probe DB cleanly
  const genuineCleanup = await genuineRegistry.cleanupAll();
  assert.equal(genuineCleanup.ok, true);
  assert.deepEqual(genuineCleanup.cleaned.databases, [dbName]);

  const afterCleanup = execFileSync(
    'docker',
    ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', 'postgres', '-t', '-A', '-c', `SELECT 1 FROM pg_database WHERE datname='${dbName}';`],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(afterCleanup, '');
});

test('14. M1A Stage 7 rejects missing/persistent/foreign URLs and cleans only owned disposable DB after failure', async () => {
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('', {
        expectedDbName: 'dineflow_verify_m1a_probe',
        expectedPort: '5433',
      }),
    /missing/i,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow_spike:pw@127.0.0.1:5433/dineflow_m1a_spike', {
        expectedDbName: 'dineflow_m1a_spike',
        expectedPort: '5433',
      }),
    /Refusing to mutate persistent/,
  );
  assert.throws(
    () =>
      assertDisposableDatabaseTarget('postgresql://dineflow_spike:pw@127.0.0.1:5433/dineflow_verify_m1a_other_run', {
        expectedDbName: 'dineflow_verify_m1a_this_run',
        expectedPort: '5433',
      }),
    /does not match run-owned target/,
  );

  const runId = buildRunId();
  const dbName = `dineflow_verify_m1a_${toDbSuffix(runId)}`.slice(0, 58);
  const registry = new ResourceRegistry(runId);

  const provisioned = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-m1a-postgres',
    user: 'dineflow_spike',
    dbName,
    runId,
  });

  const url = `postgresql://dineflow_spike:pw@127.0.0.1:5433/${dbName}?schema=public`;
  const validated = assertDisposableDatabaseTarget(url, { expectedDbName: dbName, expectedPort: '5433' });
  assert.equal(validated.dbName, dbName);

  // Wrong run ID fails ownership verification
  assert.throws(
    () =>
      verifyDbOwnershipMarker({
        container: 'dineflow-m1a-postgres',
        user: 'dineflow_spike',
        dbName,
        runId: '20261216T000000Z-wrong000',
        ownershipSecret: provisioned.secret,
        expectedProofHash: provisioned.proofHash,
      }),
    /missing resident ownership marker|mismatch/i,
  );

  // Simulate integration/browser failure -> cleanup removes owned DB and preserves dineflow_m1a_spike
  const cleanup = await registry.cleanupAll();
  assert.equal(cleanup.ok, true);
  assert.deepEqual(cleanup.cleaned.databases, [dbName]);

  const persistentExists = execFileSync(
    'docker',
    ['exec', 'dineflow-m1a-postgres', 'psql', '-U', 'dineflow_spike', '-d', 'postgres', '-t', '-A', '-c', "SELECT 1 FROM pg_database WHERE datname='dineflow_m1a_spike';"],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(persistentExists, '1');
});

test('15. F05: real M1A integration entry point rejects forged/missing ownership with zero writes and passes valid control', async () => {
  const m1aDir = path.join(REPO_ROOT, 'engineering', 'spikes', 'm1a');
  const runId = buildRunId();
  const dbName = `dineflow_verify_m1a_${toDbSuffix(runId)}`.slice(0, 58);
  const registry = new ResourceRegistry(runId);

  const provisioned = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-m1a-postgres',
    user: 'dineflow_spike',
    dbName,
    runId,
  });
  const m1aUrl = `postgresql://dineflow_spike:dineflow_spike_local_only@127.0.0.1:5433/${dbName}?schema=public`;

  const runM1aInt = (extraEnv) => {
    const cleanEnv = { ...process.env };
    delete cleanEnv.DATABASE_URL;
    delete cleanEnv.DINEFLOW_RUN_ID;
    delete cleanEnv.DINEFLOW_M1A_OWNED_DB;
    delete cleanEnv.DINEFLOW_M1A_OWNERSHIP_PROOF;
    try {
      const stdout = execFileSync(
        'pnpm',
        ['--filter', '@dineflow/api-test', 'test:int'],
        {
          cwd: m1aDir,
          env: { ...cleanEnv, ...extraEnv },
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          shell: process.platform === 'win32',
        },
      );
      return { exitCode: 0, output: stdout };
    } catch (err) {
      return {
        exitCode: err.status ?? 1,
        output: `${err.stdout ?? ''}\n${err.stderr ?? ''}`,
      };
    }
  };

  try {
    execFileSync(
      'pnpm',
      ['--filter', '@dineflow/api-test', 'exec', 'prisma', 'migrate', 'deploy'],
      {
        cwd: m1aDir,
        env: { ...process.env, DATABASE_URL: m1aUrl },
        stdio: 'pipe',
        shell: process.platform === 'win32',
      },
    );

    // Install write-observer trigger on test_records to detect even transient insert+delete
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-m1a-postgres',
        'psql',
        '-U',
        'dineflow_spike',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        'CREATE TABLE _write_observer (id SERIAL PRIMARY KEY, op TEXT); ' +
          'CREATE OR REPLACE FUNCTION _observe_test_records_write() RETURNS TRIGGER AS $$ ' +
          'BEGIN INSERT INTO _write_observer(op) VALUES (TG_OP); RETURN NEW; END; $$ LANGUAGE plpgsql; ' +
          'CREATE TRIGGER _trg_observe_writes BEFORE INSERT OR UPDATE OR DELETE ON test_records ' +
          'FOR EACH STATEMENT EXECUTE FUNCTION _observe_test_records_write();',
      ],
      { stdio: 'pipe' },
    );

    const getObservedWrites = () =>
      Number(
        execFileSync(
          'docker',
          ['exec', 'dineflow-m1a-postgres', 'psql', '-U', 'dineflow_spike', '-d', dbName, '-t', '-A', '-c', 'SELECT count(*)::int FROM _write_observer;'],
          { encoding: 'utf8' },
        ).trim(),
      );

    // Protected URL rejected without connecting
    const resProtected = runM1aInt({
      DATABASE_URL: 'postgresql://dineflow_spike:dineflow_spike_local_only@127.0.0.1:5433/dineflow_m1a_spike',
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: 'dineflow_m1a_spike',
      DINEFLOW_M1A_OWNERSHIP_PROOF: provisioned.proofHash,
    });
    assert.notEqual(resProtected.exitCode, 0);
    assert.match(resProtected.output, /Refusing persistent or non-disposable M1A database/i);

    // Missing proof
    const resMissingProof = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: dbName,
    });
    assert.notEqual(resMissingProof.exitCode, 0);
    assert.match(resMissingProof.output, /DINEFLOW_M1A_OWNERSHIP_PROOF/i);
    assert.equal(getObservedWrites(), 0);

    // Wrong database claim
    const resWrongDb = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: 'dineflow_verify_m1a_other_db',
      DINEFLOW_M1A_OWNERSHIP_PROOF: provisioned.proofHash,
    });
    assert.notEqual(resWrongDb.exitCode, 0);
    assert.match(resWrongDb.output, /DINEFLOW_M1A_OWNED_DB/i);
    assert.equal(getObservedWrites(), 0);

    // Wrong run claim
    const resWrongRun = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: '20261216T000000Z-wrongrun',
      DINEFLOW_M1A_OWNED_DB: dbName,
      DINEFLOW_M1A_OWNERSHIP_PROOF: provisioned.proofHash,
    });
    assert.notEqual(resWrongRun.exitCode, 0);
    assert.match(resWrongRun.output, /run\/database mismatch/i);
    assert.equal(getObservedWrites(), 0);

    // Original defect case 2: matching run/db claims, well-formed but incorrect proof
    const fakeProof = 'a'.repeat(64);
    const resFakeProof = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: dbName,
      DINEFLOW_M1A_OWNERSHIP_PROOF: fakeProof,
    });
    assert.notEqual(resFakeProof.exitCode, 0);
    assert.match(resFakeProof.output, /Ownership proof mismatch/i);
    assert.equal(getObservedWrites(), 0);

    // Original defect case 1: foreign marker + missing run/db/proof env vars
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-m1a-postgres',
        'psql',
        '-U',
        'dineflow_spike',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        `UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET run_id = 'foreign-run', proof_hash = '${'b'.repeat(64)}';`,
      ],
      { stdio: 'pipe' },
    );
    const resForeignNoClaims = runM1aInt({ DATABASE_URL: m1aUrl });
    assert.notEqual(resForeignNoClaims.exitCode, 0);
    assert.match(resForeignNoClaims.output, /DINEFLOW_M1A_OWNED_DB/i);
    assert.equal(getObservedWrites(), 0);

    // Missing marker row
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-m1a-postgres',
        'psql',
        '-U',
        'dineflow_spike',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        'DELETE FROM "_dineflow_verify"."_dineflow_verify_ownership";',
      ],
      { stdio: 'pipe' },
    );
    const resMissingMarker = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: dbName,
      DINEFLOW_M1A_OWNERSHIP_PROOF: provisioned.proofHash,
    });
    assert.notEqual(resMissingMarker.exitCode, 0);
    assert.match(resMissingMarker.output, /Missing or ambiguous _dineflow_verify_ownership marker/i);
    assert.equal(getObservedWrites(), 0);

    // Restore valid marker and run positive control
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-m1a-postgres',
        'psql',
        '-U',
        'dineflow_spike',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        `INSERT INTO "_dineflow_verify"."_dineflow_verify_ownership" (run_id, db_name, proof_hash) VALUES ('${runId}', '${dbName}', '${provisioned.proofHash}');`,
      ],
      { stdio: 'pipe' },
    );
    const resValid = runM1aInt({
      DATABASE_URL: m1aUrl,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: dbName,
      DINEFLOW_M1A_OWNERSHIP_PROOF: provisioned.proofHash,
    });
    assert.equal(resValid.exitCode, 0, resValid.output);
    assert.ok(getObservedWrites() > 0, 'Expected positive control to record writes in _write_observer');
  } finally {
    const cleanup = await registry.cleanupAll();
    assert.equal(cleanup.ok, true);
  }
});
