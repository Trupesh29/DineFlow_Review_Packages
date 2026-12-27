import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const runId = buildRunId();
const dbName = `dineflow_verify_int_altorder_${toDbSuffix(runId)}`.slice(0, 58);
const dbUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
const evidenceDir = path.join(root, 'docs', 'milestones', 'M2F_INDEPENDENT_ACCEPTANCE', 'evidence', `ALT-ORDER-${runId}`);
const files = [
  'src/modules/billing/tests/m2f.int.test.ts',
  'src/modules/billing/tests/m2e.int.test.ts',
  'src/modules/kitchen/tests/m2d.int.test.ts',
  'src/modules/orders/tests/m2c.int.test.ts',
  'src/modules/sessions/tests/m2b.int.test.ts',
  'src/modules/restaurant/tests/m2a.int.test.ts',
  'src/modules/auth/tests/auth.int.test.ts',
  'src/modules/health/tests/health.int.test.ts',
];

function run(command, env = process.env) {
  execSync(command, { cwd: root, env, stdio: 'inherit' });
}

async function main() {
  mkdirSync(evidenceDir, { recursive: true });
  const registry = new ResourceRegistry(runId);
  let stageError = null;
  let proof = null;
  try {
    proof = provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
    });
    const baseEnv = {
      ...process.env,
      DATABASE_URL: dbUrl,
      TEST_DATABASE_URL: dbUrl,
      DINEFLOW_VERIFY_RUN_ID: runId,
      DINEFLOW_VERIFY_OWNED_DB: dbName,
      DINEFLOW_DATASET: 'ramanam',
    };
    run('pnpm --filter @dineflow/api prisma:migrate:deploy', baseEnv);
    verifyDbOwnershipMarker({
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
    });
    run(`pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${files.join(' ')}`, {
      ...baseEnv,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    });
  } catch (error) {
    stageError = error;
  } finally {
    const cleanup = await registry.cleanupAll();
    const finalStatus = !stageError && cleanup.ok ? 'PASS' : 'FAIL';
    const evidence = {
      runId,
      database: dbName,
      suiteOrder: files,
      expectedTests: 44,
      cleanup,
      finalStatus,
      error: stageError instanceof Error ? stageError.message : null,
    };
    writeFileSync(path.join(evidenceDir, 'manifest.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify(evidence, null, 2));
    if (stageError || !cleanup.ok) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
