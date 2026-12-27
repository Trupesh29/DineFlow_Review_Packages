import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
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

export const DIAGNOSTIC_SELECTORS = Object.freeze({
  'm2a-seed': Object.freeze({
    file: 'src/modules/restaurant/tests/m2a.int.test.ts',
    scope: 'DIAGNOSTIC_ONLY',
    acceptanceEligible: false,
  }),
});

export function parseRunnerArgs(argv = []) {
  if (!Array.isArray(argv)) {
    throw new Error('Invalid runner arguments');
  }
  if (argv.length === 0) {
    return {
      mode: 'FULL_DEFAULT',
      selector: null,
      selectedFile: null,
      command: 'pnpm --filter @dineflow/api test:int:raw',
      scope: 'FULL_INTEGRATION',
      acceptanceEligible: true,
    };
  }
  if (argv.length !== 1 || typeof argv[0] !== 'string' || !argv[0].startsWith('--diagnostic=')) {
    throw new Error('Unsupported or ambiguous runner arguments. Only zero args or a single --diagnostic=<selector> flag is permitted.');
  }
  const selector = argv[0].slice('--diagnostic='.length);
  if (!selector || !/^[a-z0-9-]+$/.test(selector) || !Object.hasOwn(DIAGNOSTIC_SELECTORS, selector)) {
    throw new Error('Unsupported diagnostic selector. Allowed values: m2a-seed');
  }
  const spec = DIAGNOSTIC_SELECTORS[selector];
  return {
    mode: 'DIAGNOSTIC_ONLY',
    selector,
    selectedFile: spec.file,
    command: `pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${spec.file}`,
    scope: spec.scope,
    acceptanceEligible: false,
  };
}

export function buildDiagnosticProvenance({
  runId,
  dbName,
  parsed,
  startedAtUtc,
  endedAtUtc,
  numericExitCode,
  cleanupOk,
  cleanupErrors = [],
}) {
  if (!parsed || parsed.mode !== 'DIAGNOSTIC_ONLY') {
    throw new Error('buildDiagnosticProvenance requires DIAGNOSTIC_ONLY mode');
  }
  return {
    schemaVersion: 1,
    scope: 'DIAGNOSTIC_ONLY',
    acceptanceEligible: false,
    mandatoryIntegrationSatisfied: false,
    selector: parsed.selector,
    selectedFile: parsed.selectedFile,
    command: parsed.command,
    runId,
    ownedDb: dbName,
    startedAtUtc,
    endedAtUtc,
    numericExitCode,
    cleanupOk: Boolean(cleanupOk),
    cleanupErrors: Array.isArray(cleanupErrors) ? cleanupErrors.map((e) => String(e)) : [],
  };
}

export function writeDiagnosticManifest(rootDir, runId, provenance) {
  const safeRunId = String(runId || '');
  if (!/^[A-Za-z0-9._-]+$/.test(safeRunId)) {
    throw new Error('Invalid diagnostic runId for manifest path');
  }
  const outDir = path.join(rootDir, 'docs', 'evidence', 'diagnostic-runs', 'M2A', safeRunId);
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'diagnostic-manifest.json');
  writeFileSync(outFile, `${JSON.stringify(provenance, null, 2)}\n`, { flag: 'wx' });
  return outFile;
}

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

export async function runIntegration(argv = process.argv.slice(2), deps = {}) {
  const parsed = parseRunnerArgs(argv);
  const envIn = deps.env || process.env;
  const execRun = deps.run || run;
  const provision = deps.provisionOwnedDisposableDatabase || provisionOwnedDisposableDatabase;
  const verifyMarker = deps.verifyDbOwnershipMarkerInPg || verifyDbOwnershipMarkerInPg;
  const RegistryClass = deps.ResourceRegistry || ResourceRegistry;
  const writeManifest = deps.writeDiagnosticManifest || writeDiagnosticManifest;
  const rootDir = deps.rootDir || ROOT;
  const hasDirectCtx = Boolean(
    envIn.DINEFLOW_VERIFY_RUN_ID ||
    envIn.DINEFLOW_VERIFY_OWNED_DB ||
    envIn.DINEFLOW_VERIFY_OWNERSHIP_SECRET,
  );

  // Diagnostic mode is strictly standalone-owned and may never hijack or satisfy a full-gate direct run.
  if (parsed.mode === 'DIAGNOSTIC_ONLY' && hasDirectCtx) {
    throw new Error('Diagnostic selector cannot be combined with direct full-gate verification ownership context');
  }

  // Direct mode (invoked by verify-m1.mjs Stage 3): requires genuine DB-resident ownership marker matching secret.
  if (hasDirectCtx) {
    const runId = envIn.DINEFLOW_VERIFY_RUN_ID;
    const ownedDb = envIn.DINEFLOW_VERIFY_OWNED_DB;
    const secret = envIn.DINEFLOW_VERIFY_OWNERSHIP_SECRET;
    const testUrl = envIn.TEST_DATABASE_URL;
    if (!runId || !ownedDb || !secret || !testUrl) {
      throw new Error('Incomplete verification ownership context for direct integration test execution');
    }
    assertDisposableDatabaseTarget(testUrl, { expectedDbName: ownedDb, expectedPort: '5435' });
    verifyMarker(ownedDb, runId, secret);
    execRun(parsed.command, {
      DINEFLOW_DATASET: envIn.DINEFLOW_DATASET || 'ramanam',
      DINEFLOW_DIAGNOSTIC_TIMING: '',
      DINEFLOW_DIAGNOSTIC_SELECTOR: '',
    });
    return { mode: parsed.mode, runId, dbName: ownedDb, numericExitCode: 0, cleanupOk: true };
  }

  // Standalone execution: provision our own run-owned disposable DB on 5435, migrate, write ownership marker, run, and clean up.
  const runId = buildRunId();
  const dbPrefix = parsed.mode === 'DIAGNOSTIC_ONLY' ? 'dineflow_verify_diag_' : 'dineflow_verify_int_';
  const dbName = `${dbPrefix}${toDbSuffix(runId)}`.slice(0, 58);
  const dbUrl = `${TEST_DB_BASE}/${dbName}?schema=public`;
  assertDisposableDatabaseTarget(dbUrl, { expectedDbName: dbName, expectedPort: '5435' });

  const registry = new RegistryClass(runId);
  const startedAtUtc = new Date().toISOString();
  let testFailed = false;
  let primaryError = null;
  let numericExitCode = 0;
  let cleanupResult = { ok: false, errors: ['cleanup_not_run'] };
  let manifestError = null;

  try {
    const proof = provision({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
    });

    const baseEnv = {
      DATABASE_URL: dbUrl,
      TEST_DATABASE_URL: dbUrl,
      DINEFLOW_VERIFY_RUN_ID: runId,
      DINEFLOW_VERIFY_OWNED_DB: dbName,
      DINEFLOW_DATASET: 'ramanam',
      DINEFLOW_DIAGNOSTIC_TIMING: parsed.mode === 'DIAGNOSTIC_ONLY' ? '1' : '',
      DINEFLOW_DIAGNOSTIC_SELECTOR: parsed.mode === 'DIAGNOSTIC_ONLY' ? parsed.selector : '',
    };

    execRun('pnpm --filter @dineflow/api prisma:migrate:deploy', baseEnv);

    execRun(parsed.command, {
      ...baseEnv,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    });
  } catch (err) {
    testFailed = true;
    primaryError = err;
    numericExitCode = typeof err?.status === 'number' && err.status !== 0 ? err.status : 1;
  } finally {
    cleanupResult = await registry.cleanupAll();
    if (!cleanupResult.ok) {
      console.error('[run-int-tests] Cleanup failed:', cleanupResult.errors);
    }
    if (parsed.mode === 'DIAGNOSTIC_ONLY') {
      try {
        const provenance = buildDiagnosticProvenance({
          runId,
          dbName,
          parsed,
          startedAtUtc,
          endedAtUtc: new Date().toISOString(),
          numericExitCode: !testFailed && !cleanupResult.ok ? 1 : numericExitCode,
          cleanupOk: cleanupResult.ok,
          cleanupErrors: cleanupResult.errors || [],
        });
        const manifestPath = writeManifest(rootDir, runId, provenance);
        console.log(`[run-int-tests] DIAGNOSTIC_ONLY manifest written: ${manifestPath}`);
      } catch (err) {
        manifestError = err;
        console.error('[run-int-tests] Diagnostic manifest write failed:', err instanceof Error ? err.message : err);
      }
    }
    if (!testFailed && (!cleanupResult.ok || manifestError)) {
      if (!deps.skipProcessExitCode) process.exitCode = 1;
      numericExitCode = 1;
    }
  }

  if (testFailed) throw primaryError;
  if (!cleanupResult.ok) throw new Error('Owned disposable database cleanup failed');
  if (manifestError) throw manifestError;
  return { mode: parsed.mode, runId, dbName, numericExitCode, cleanupOk: cleanupResult.ok };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  runIntegration().catch((err) => {
    console.error('[run-int-tests] FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
