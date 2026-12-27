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

// ---------------------------------------------------------------------------
// Containerised M2G API topology guards (M2H T2 host-gateway correction).
// ---------------------------------------------------------------------------
import {
  apiRuntimeVolumeName,
  assertOwnedResourceName,
  assertRunSubnet,
  containerApiEnvironment,
  deriveContainerDatabaseUrl,
  prepareApiRuntime,
} from './api-runtime.mjs';
import { assertDisposableDatabaseTarget } from '../harness-lib.mjs';
import { runScenarioCli } from './verify-m2g-scenario.mjs';

test('4. container DATABASE_URL is derived only from a validated run-owned 5435 target', () => {
  const runId = buildRunId();
  const dbName = `dineflow_verify_m2g_${toDbSuffix(runId)}`.slice(0, 48);
  const derived = new URL(deriveContainerDatabaseUrl(`${TEST_DB_BASE}/${dbName}?schema=public`, {
    expectedDbName: dbName, assertHostTarget: assertDisposableDatabaseTarget,
  }));
  assert.equal(derived.hostname, 'dineflow-postgres-test');
  assert.equal(derived.port, '5432');
  assert.equal(derived.pathname, `/${dbName}`);
  assert.equal(derived.username, TEST_DB_USER);
  assert.equal(derived.searchParams.get('schema'), 'public');

  const reject = (url, expectedDbName = dbName) => assert.throws(
    () => deriveContainerDatabaseUrl(url, { expectedDbName, assertHostTarget: assertDisposableDatabaseTarget }),
    /protected|persistent|disposable|port|host|match/i,
  );
  for (const protectedDb of ['dineflow_test', 'dineflow_dev', 'dineflow_ramanam', 'postgres']) {
    reject(`${TEST_DB_BASE}/${protectedDb}`, protectedDb);
  }
  reject(`postgresql://dineflow:dineflow@127.0.0.1:5434/${dbName}`);
  reject(`postgresql://dineflow_test:x@dineflow-postgres-test:5432/${dbName}`);
  reject(`${TEST_DB_BASE}/dineflow_verify_m2g_other_db`);
  assert.throws(() => deriveContainerDatabaseUrl(`${TEST_DB_BASE}/${dbName}`, { expectedDbName: dbName }), /assertHostTarget/);
});

test('5. API trusted-proxy range must be one private run-network CIDR (/16../30)', () => {
  assert.equal(assertRunSubnet('172.19.0.0/16'), '172.19.0.0/16');
  assert.equal(assertRunSubnet('10.1.2.0/24'), '10.1.2.0/24');
  assert.equal(assertRunSubnet(' 192.168.99.0/24 '), '192.168.99.0/24');
  for (const bad of ['', '0.0.0.0/0', '172.19.0.0/8', '8.8.8.0/24', '172.19.0.0/16172.20.0.0/16',
    '172.19.0.0/31', 'fd00::/64', 'true', '256.1.1.0/24', '172.32.0.0/16']) {
    assert.throws(() => assertRunSubnet(bad), /subnet/i, bad);
  }
});

test('6. only run-owned verification resource names are accepted; protected names are refused', () => {
  const runId = buildRunId();
  assert.match(apiRuntimeVolumeName(runId), /^dineflow-m2g-apirt-/);
  assert.equal(assertOwnedResourceName('dineflow-m2g-api-x1'), 'dineflow-m2g-api-x1');
  for (const bad of ['dineflow-postgres-test', 'dineflow-postgres-dev', 'dineflow-m1a-postgres',
    'dineflow-platform_default', 'dineflow_pgdata_test', 'bridge', 'dineflow-m2g-', '']) {
    assert.throws(() => assertOwnedResourceName(bad), /run-owned/, bad);
  }
});

test('7. container API environment is an explicit allow-list and never inherits arbitrary host variables', () => {
  const env = containerApiEnvironment({
    databaseUrl: 'postgresql://u:p@dineflow-postgres-test:5432/dineflow_verify_m2g_x',
    corsOrigin: 'http://127.0.0.1:8080',
    trustProxy: '172.19.0.0/16',
    runId: 'r1',
    demoPassword: 'demo',
    source: { LOGIN_IP_RATE_LIMIT_MAX: '7', DATABASE_URL: 'postgresql://evil@127.0.0.1:5434/dineflow_dev', AWS_SECRET: 'x', PATH: '/bin' },
  });
  assert.equal(env.DATABASE_URL, 'postgresql://u:p@dineflow-postgres-test:5432/dineflow_verify_m2g_x');
  assert.equal(env.TRUST_PROXY, '172.19.0.0/16');
  assert.equal(env.LOGIN_IP_RATE_LIMIT_MAX, '7');
  assert.equal(env.DINEFLOW_VERIFY_LIFECYCLE, '1');
  assert.equal(env.PORT, '3000');
  assert.equal(env.AWS_SECRET, undefined);
  assert.equal(env.PATH, undefined);
});

test('8. registry removes containers before volumes before networks and reports volume failures', async () => {
  const calls = [];
  const registry = new ResourceRegistry('run-x', {
    execFile: (file, args) => {
      calls.push(args.slice(0, 2).join(' ') + ' ' + args.at(-1));
      if (args[0] === 'volume' && args.at(-1) === 'dineflow-m2g-apirt-bad') throw new Error('in use');
    },
  });
  registry.registerNetwork('dineflow-m2g-net-a');
  registry.registerVolume('dineflow-m2g-apirt-a');
  registry.registerVolume('dineflow-m2g-apirt-bad');
  registry.registerContainer('dineflow-m2g-api-a');
  const result = await registry.cleanupAll();
  assert.deepEqual(calls, [
    'rm -f dineflow-m2g-api-a',
    'volume rm dineflow-m2g-apirt-a',
    'volume rm dineflow-m2g-apirt-bad',
    'network rm dineflow-m2g-net-a',
  ]);
  assert.equal(result.ok, false);
  assert.deepEqual(result.cleaned.volumes, ['dineflow-m2g-apirt-a']);
  assert.match(result.errors.join(';'), /Volume cleanup failed \(dineflow-m2g-apirt-bad\)/);
});

test('9. API runtime volume is registered for cleanup before any build step can fail', () => {
  const registry = new ResourceRegistry('run-y', { execFile: () => {} });
  const exec = (file, args) => {
    if (file === 'git' && args[0] === 'rev-parse') return 'a'.repeat(40) + '\n';
    if (file === 'git' && args[0] === 'ls-files') return 'apps/api/package.json\npackages/contracts/package.json\n';
    if (file === 'git') return Buffer.from('');
    if (args[0] === 'volume') return '';
    throw new Error('simulated build failure');
  };
  assert.throws(() => prepareApiRuntime({ runId: '20261222T000000Z-abcdef01', registry, root: process.cwd(), exec, log: () => {} }), /simulated/);
  assert.deepEqual([...registry.volumes], ['dineflow-m2g-apirt-20261222t000000z_abcdef01']);
});

test('10. scenario CLI always removes the shared runtime and fails closed on runtime cleanup failure', async () => {
  const runtimeVolumes = [];
  const prepareRuntime = ({ registry }) => {
    registry.registerVolume('dineflow-m2g-apirt-t');
    registry.execFile = (file, args) => { runtimeVolumes.push(args.join(' ')); };
    return { volume: 'dineflow-m2g-apirt-t' };
  };
  await assert.rejects(
    runScenarioCli(['T2'], { prepareRuntime, run: async () => { throw new Error('scenario failed'); } }),
    /scenario failed/,
  );
  assert.deepEqual(runtimeVolumes, ['volume rm dineflow-m2g-apirt-t']);

  const failingPrepare = ({ registry }) => {
    registry.registerVolume('dineflow-m2g-apirt-u');
    registry.execFile = () => { throw new Error('busy'); };
    return { volume: 'dineflow-m2g-apirt-u' };
  };
  let received = null;
  await assert.rejects(
    runScenarioCli(['T1'], { prepareRuntime: failingPrepare, run: async (_list, opts) => { received = opts.apiRuntime; } }),
    /Shared API runtime cleanup failed/,
  );
  assert.equal(received.volume, 'dineflow-m2g-apirt-u');
});
