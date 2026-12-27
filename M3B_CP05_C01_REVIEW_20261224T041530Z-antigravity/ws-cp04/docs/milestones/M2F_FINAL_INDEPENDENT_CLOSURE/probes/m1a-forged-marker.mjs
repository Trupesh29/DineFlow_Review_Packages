import { execFileSync, execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const probeDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(probeDir, '../../../..');
const runId = buildRunId();
const dbName = `dineflow_verify_m1a_${toDbSuffix(runId)}`;
const outputPath = path.join(root, `docs/milestones/M2F_FINAL_INDEPENDENT_CLOSURE/evidence/m1a-forged-marker-probe-${runId}.json`);
const container = 'dineflow-m1a-postgres';
const user = 'dineflow_spike';
const registry = new ResourceRegistry(runId);
let proof;
let provisioned = false;
const testRuns = [];
let migrationStatus = 'NOT_RUN';
let cleanup = null;
let cleanupError = null;

function sql(command) {
  execFileSync('docker', ['exec', container, 'psql', '-U', user, '-d', dbName, '-v', 'ON_ERROR_STOP=1', '-c', command], {
    stdio: 'pipe',
  });
}

function escapeSql(value) {
  return String(value).replaceAll("'", "''");
}

function redact(text) {
  return String(text)
    .replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, 'postgresql://<redacted>@')
    .replace(/[\r\n]+/g, '\n');
}

function runIntegrationTest(label, testEnv) {
  try {
    const output = execSync('pnpm.cmd --filter @dineflow/api-test exec vitest run --hookTimeout=60000 --testTimeout=60000 src/test-records.int.test.ts', {
      cwd: path.join(root, 'engineering/spikes/m1a'),
      env: testEnv,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 120_000,
    });
    return {
      label,
      status: 'PASS',
      output: redact(output).split('\n').filter((line) => /Test Files|Tests\s|Duration|passed|failed|error/i.test(line)).slice(-20),
    };
  } catch (error) {
    const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
    return {
      label,
      status: `FAIL_EXIT_${error.status ?? error.code ?? 'UNKNOWN'}`,
      output: redact(output).split('\n').filter((line) => /Test Files|Tests\s|Duration|passed|failed|error|timeout/i.test(line)).slice(-20),
    };
  }
}

async function main() {
  const verifierSource = readFileSync(path.join(root, 'scripts/verification/verify-m1.mjs'), 'utf8');
  const baseMatch = verifierSource.match(/^const M1A_DB_BASE = '([^']+)';$/m);
  if (!baseMatch) throw new Error('Could not safely locate the M1A connection base used by the committed harness.');
  const baseUrl = new URL(baseMatch[1]);
  if (baseUrl.hostname !== '127.0.0.1' || baseUrl.port !== '5433' || baseUrl.username !== user) {
    throw new Error('Committed M1A base URL does not point to the expected local M1A test server.');
  }
  if (!/^dineflow_verify_m1a_[a-z0-9_]{6,48}$/.test(dbName)) {
    throw new Error(`Generated database name is outside the disposable M1A policy: ${dbName}`);
  }

  proof = provisionOwnedDisposableDatabase({ registry, container, user, dbName, runId });
  provisioned = true;
  const databaseUrl = new URL(baseUrl);
  databaseUrl.pathname = `/${dbName}`;
  databaseUrl.search = 'schema=public';
  const m1aDir = path.join(root, 'engineering/spikes/m1a');
  const env = { ...process.env, DATABASE_URL: databaseUrl.toString() };

  try {
    execSync('pnpm.cmd --filter @dineflow/api-test exec prisma migrate deploy', {
      cwd: m1aDir,
      env,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 120_000,
    });
    migrationStatus = 'PASS';

    const forgedRunId = `foreign-${runId}`;
    let forgedProof = '0'.repeat(64);
    if (forgedProof === proof.proofHash) forgedProof = '1'.repeat(64);
    sql(
      `UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET "run_id"='${escapeSql(forgedRunId)}', "proof_hash"='${forgedProof}' WHERE "run_id"='${escapeSql(runId)}' AND "db_name"='${escapeSql(dbName)}';`,
    );

    const missingContextEnv = { ...env };
    delete missingContextEnv.DINEFLOW_RUN_ID;
    delete missingContextEnv.DINEFLOW_M1A_OWNED_DB;
    testRuns.push(runIntegrationTest('foreign run marker + no run/db environment', missingContextEnv));

    // A matching run/database claim still cannot validate a fabricated 64-hex proof.
    sql(
      `UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET "run_id"='${escapeSql(runId)}', "proof_hash"='${forgedProof}' WHERE "run_id"='${escapeSql(forgedRunId)}' AND "db_name"='${escapeSql(dbName)}';`,
    );
    const matchingClaimEnv = {
      ...env,
      DINEFLOW_RUN_ID: runId,
      DINEFLOW_M1A_OWNED_DB: dbName,
    };
    testRuns.push(runIntegrationTest('matching run/db environment + incorrect proof', matchingClaimEnv));
  } finally {
    if (provisioned && proof) {
      sql(
        `UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET "run_id"='${escapeSql(runId)}', "proof_hash"='${proof.proofHash}' WHERE "db_name"='${escapeSql(dbName)}';`,
      );
    }
    cleanup = await registry.cleanupAll();
  }
}

try {
  await main();
} catch (error) {
  cleanupError = redact(error instanceof Error ? error.stack ?? error.message : String(error));
  if (!cleanup) {
    try { cleanup = await registry.cleanupAll(); }
    catch (cleanupFailure) { cleanupError += `\nCLEANUP: ${redact(cleanupFailure instanceof Error ? cleanupFailure.message : cleanupFailure)}`; }
  }
}

const report = {
  runId,
  database: dbName,
  target: 'run-owned disposable M1A database on local port 5433',
  migrationStatus,
  negativeContexts: [
    {
      case: 'foreign marker with required ownership variables omitted',
      databaseUrlPresent: true,
      runIdEnvironmentPresent: false,
      ownedDatabaseEnvironmentPresent: false,
      residentMarkerRunId: 'foreign-run-id',
      residentProofMatchesProvisionedRun: false,
    },
    {
      case: 'forged proof with matching run/database environment variables',
      databaseUrlPresent: true,
      runIdEnvironmentPresent: true,
      ownedDatabaseEnvironmentPresent: true,
      residentMarkerRunId: runId,
      residentProofMatchesProvisionedRun: false,
    },
  ],
  m1aIntegrationTestExit: testRuns.every((result) => result.status === 'PASS') ? 'PASS_BOTH_FORGED_CASES' : 'PARTIAL_OR_FAILED',
  testRunnerTimeoutsMs: { hook: 60000, test: 60000 },
  testRuns,
  cleanup,
  cleanupError,
  conclusion: testRuns.some((result) => result.status === 'PASS')
    ? 'The M1A integration guard accepted a forged marker in at least one negative context; inspect both test case outcomes.'
    : 'The M1A integration guard rejected or failed under the forged-context probe; inspect captured test output.',
};
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (cleanupError || !cleanup?.ok || !testRuns.some((result) => result.status === 'PASS')) process.exitCode = 1;
