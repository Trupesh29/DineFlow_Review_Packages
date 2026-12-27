import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from './harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const TEST_DB_BASE = 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435';

function run(cmd, env = {}) {
  execSync(cmd, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
}

function verifyDbOwnershipMarkerInPg(dbName, runId, secret) {
  if (!/^[a-f0-9]{64}$/i.test(secret || '')) {
    throw new Error('Invalid DINEFLOW_VERIFY_OWNERSHIP_SECRET');
  }
  const expectedHash = createHash('sha256').update(secret).digest('hex');
  const out = execFileSync(
    'docker',
    [
      'exec',
      'dineflow-postgres-test',
      'psql',
      '-U',
      'dineflow_test',
      '-d',
      dbName,
      '-t',
      '-A',
      '-c',
      `SELECT run_id || '|' || db_name || '|' || proof_hash FROM "_dineflow_verify"."_dineflow_verify_ownership" WHERE run_id = '${runId}' LIMIT 1;`,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  if (out !== `${runId}|${dbName}|${expectedHash}`) {
    throw new Error(`Refusing direct integration run: database "${dbName}" failed genuine ownership marker verification for run "${runId}"`);
  }
}

async function main() {
  // Direct mode (invoked by verify-m1.mjs Stage 3): requires genuine DB-resident ownership marker matching secret.
  if (
    process.env.DINEFLOW_VERIFY_RUN_ID ||
    process.env.DINEFLOW_VERIFY_OWNED_DB ||
    process.env.DINEFLOW_VERIFY_OWNERSHIP_SECRET
  ) {
    const runId = process.env.DINEFLOW_VERIFY_RUN_ID;
    const ownedDb = process.env.DINEFLOW_VERIFY_OWNED_DB;
    const secret = process.env.DINEFLOW_VERIFY_OWNERSHIP_SECRET;
    const testUrl = process.env.TEST_DATABASE_URL;
    if (!runId || !ownedDb || !secret || !testUrl) {
      throw new Error('Incomplete verification ownership context for direct integration test execution');
    }
    assertDisposableDatabaseTarget(testUrl, { expectedDbName: ownedDb, expectedPort: '5435' });
    verifyDbOwnershipMarkerInPg(ownedDb, runId, secret);
    run('pnpm --filter @dineflow/api test:int:raw', {
      DINEFLOW_DATASET: process.env.DINEFLOW_DATASET || 'ramanam',
    });
    return;
  }

  // Standalone execution: provision our own run-owned disposable DB on 5435, migrate, write ownership marker, run, and clean up.
  const runId = buildRunId();
  const dbName = `dineflow_verify_int_${toDbSuffix(runId)}`.slice(0, 58);
  const dbUrl = `${TEST_DB_BASE}/${dbName}?schema=public`;
  assertDisposableDatabaseTarget(dbUrl, { expectedDbName: dbName, expectedPort: '5435' });

  const registry = new ResourceRegistry(runId);
  let testFailed = false;
  let cleanupFailed = false;
  try {
    const proof = provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
    });

    const env = {
      DATABASE_URL: dbUrl,
      TEST_DATABASE_URL: dbUrl,
      DINEFLOW_VERIFY_RUN_ID: runId,
      DINEFLOW_VERIFY_OWNED_DB: dbName,
      DINEFLOW_DATASET: 'ramanam',
    };

    run('pnpm --filter @dineflow/api prisma:migrate:deploy', env);

    run('pnpm --filter @dineflow/api test:int:raw', {
      ...env,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    });
  } catch (err) {
    testFailed = true;
    throw err;
  } finally {
    const cleanupResult = await registry.cleanupAll();
    if (!cleanupResult.ok) {
      cleanupFailed = true;
      console.error('[run-int-tests] Cleanup failed:', cleanupResult.errors);
    }
    if (!testFailed && cleanupFailed) {
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error('[run-int-tests] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
