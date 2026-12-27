// R04-H DIAGNOSTIC-ONLY targeted integration runner (not acceptance-eligible).
// Reuses the official harness provisioning: a new run-owned dineflow_verify_r04h_* DB on the test
// cluster with a DB-resident ownership marker, verified before drop. Never touches pre-existing DBs.
// Usage: node run-int-file.mjs <label> <vitest file relative to apps/api> [...more files]
import { execSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'F:/DineFlow';
const PKG = 'F:/DineFlow-Review-Packages/R04_H_20261222T142458Z-r04h-claude';
const { buildRunId, provisionOwnedDisposableDatabase, ResourceRegistry, toDbSuffix, assertDisposableDatabaseTarget } = await import(
  pathToFileURL(`${REPO}/scripts/verification/harness-lib.mjs`).href
);

const [label, ...files] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(label ?? '') || files.length === 0) throw new Error('usage: <label> <files...>');

const runId = buildRunId();
const dbName = `dineflow_verify_r04h_${toDbSuffix(runId)}`.slice(0, 58);
const dbUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
assertDisposableDatabaseTarget(dbUrl, { expectedDbName: dbName, expectedPort: '5435' });
const ledger = path.join(PKG, 'evidence', 'int-runs', 'ledger.jsonl');
mkdirSync(path.dirname(ledger), { recursive: true });

const registry = new ResourceRegistry(runId);
const started = new Date();
let exit = 0;
let err = null;
try {
  const proof = provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName, runId });
  const env = {
    ...process.env,
    DATABASE_URL: dbUrl,
    TEST_DATABASE_URL: dbUrl,
    DINEFLOW_VERIFY_RUN_ID: runId,
    DINEFLOW_VERIFY_OWNED_DB: dbName,
    DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    DINEFLOW_DATASET: 'ramanam',
  };
  execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: REPO, env, stdio: 'inherit' });
  execSync(`pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${files.join(' ')}`, { cwd: REPO, env, stdio: 'inherit' });
} catch (e) {
  err = e;
  exit = typeof e?.status === 'number' && e.status !== 0 ? e.status : 1;
} finally {
  const cleanup = await registry.cleanupAll();
  const rec = {
    label,
    scope: 'DIAGNOSTIC_ONLY',
    acceptanceEligible: false,
    runId,
    ownedDb: dbName,
    files,
    startedAtUtc: started.toISOString(),
    endedAtUtc: new Date().toISOString(),
    durationSec: Math.round((Date.now() - started.getTime()) / 1000),
    exitCode: exit || (cleanup.ok ? 0 : 1),
    cleanupOk: cleanup.ok,
    cleanupErrors: cleanup.errors ?? [],
  };
  appendFileSync(ledger, `${JSON.stringify(rec)}\n`);
  console.log(`[r04h-int] ${JSON.stringify(rec)}`);
  if (err || !cleanup.ok) process.exit(rec.exitCode || 1);
}
