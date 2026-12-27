import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from './harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_int_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2F_ALT_ORDER', RUN_ID);

const FILES_IN_ORDER = [
  'src/realtime/tests/realtime-auth-revocation.int.test.ts',
  'src/modules/billing/tests/m2f.int.test.ts',
  'src/modules/billing/tests/m2e.int.test.ts',
  'src/modules/kitchen/tests/m2d.int.test.ts',
  'src/modules/orders/tests/m2c.int.test.ts',
  'src/modules/sessions/tests/m2b.int.test.ts',
  'src/modules/restaurant/tests/m2a.int.test.ts',
  'src/modules/auth/tests/auth.int.test.ts',
  'src/modules/health/tests/health.int.test.ts',
];

function run(command, env) {
  execSync(command, { cwd: ROOT, env, stdio: 'inherit' });
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const registry = new ResourceRegistry(RUN_ID);
  let stageError = null;

  try {
    const proof = provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });

    const baseEnv = {
      ...process.env,
      DATABASE_URL: DB_URL,
      TEST_DATABASE_URL: DB_URL,
      DINEFLOW_VERIFY_RUN_ID: RUN_ID,
      DINEFLOW_VERIFY_OWNED_DB: DB_NAME,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
      DINEFLOW_DATASET: 'ramanam',
    };

    run('pnpm --filter @dineflow/api prisma:migrate:deploy', baseEnv);
    verifyDbOwnershipMarker({
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
    });

    for (const file of FILES_IN_ORDER) {
      console.log(`[alt-order] Executing ${file}...`);
      run(`pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${file}`, baseEnv);
    }
  } catch (err) {
    stageError = err;
    console.error(`[alt-order] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    const cleanup = await registry.cleanupAll();
    const finalStatus = evaluateOverallStatus({ stageError, cleanupResult: cleanup });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'manifest.json'),
      JSON.stringify({ runId: RUN_ID, database: DB_NAME, suiteOrder: FILES_IN_ORDER, cleanup, finalStatus }, null, 2),
      'utf8',
    );
    console.log(`[alt-order] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`);
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

main();
