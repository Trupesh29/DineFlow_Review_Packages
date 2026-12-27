import { execSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from './harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_order_${toDbSuffix(RUN_ID)}`.slice(0, 58);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs/milestones/R03_INTEGRATED_REVIEW/evidence');
const LOG_PATH = path.join(EVIDENCE_DIR, `R03_order_probe_${RUN_ID}.log`);
const MANIFEST_PATH = path.join(EVIDENCE_DIR, `R03_order_probe_${RUN_ID}.json`);
const registry = new ResourceRegistry(RUN_ID);
let stageError = null;
let cleanupResult = { ok: false, errors: ['cleanup not attempted'] };

function run(command, env) {
  try {
    const output = execSync(command, {
      cwd: ROOT,
      env: { ...process.env, ...env },
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    process.stdout.write(output);
    appendFileSync(LOG_PATH, output, 'utf8');
  } catch (error) {
    const output = [error?.stdout, error?.stderr].filter(Boolean).join('\n');
    if (output) {
      process.stdout.write(output);
      appendFileSync(LOG_PATH, output, 'utf8');
    }
    throw error;
  }
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  writeFileSync(LOG_PATH, `[R03 order probe] runId=${RUN_ID}; database=${DB_NAME}; order=M2D then M2C\n`, 'utf8');
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  console.log(`[R03 order probe] runId=${RUN_ID}; database=${DB_NAME}; order=M2D then M2C`);

  try {
    const proof = provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });
    const env = {
      NODE_ENV: 'test',
      DATABASE_URL: DB_URL,
      TEST_DATABASE_URL: DB_URL,
      DINEFLOW_VERIFY_RUN_ID: RUN_ID,
      DINEFLOW_VERIFY_OWNED_DB: DB_NAME,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
      DINEFLOW_DATASET: 'ramanam',
    };
    run('pnpm --filter @dineflow/api prisma:migrate:deploy', env);
    run(
      'pnpm --filter @dineflow/api exec vitest run --no-file-parallelism src/modules/kitchen/tests/m2d.int.test.ts src/modules/orders/tests/m2c.int.test.ts',
      env,
    );
    console.log('[R03 order probe] expected file order: m2d.int.test.ts, then m2c.int.test.ts');
  } catch (error) {
    stageError = error;
    console.error('[R03 order probe] failed:', error instanceof Error ? error.message : String(error));
  } finally {
    cleanupResult = await registry.cleanupAll();
    if (!cleanupResult.ok) console.error('[R03 order probe] cleanup failed:', cleanupResult.errors);
    const status = evaluateOverallStatus({ stageError, cleanupResult });
    const record = {
      runId: RUN_ID,
      database: DB_NAME,
      order: ['m2d.int.test.ts', 'm2c.int.test.ts'],
      stageExit: stageError ? 1 : 0,
      cleanup: cleanupResult,
      finalStatus: status,
    };
    writeFileSync(MANIFEST_PATH, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
    appendFileSync(LOG_PATH, `[R03 order probe] cleanup=${JSON.stringify(cleanupResult)}; Final Status: ${status}\n`, 'utf8');
    console.log(`[R03 order probe] Evidence: ${path.relative(ROOT, LOG_PATH)}; Final Status: ${status}`);
    if (status !== 'PASS') process.exitCode = 1;
  }
}

await main();
