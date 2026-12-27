import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';

const FORBIDDEN_DB_NAMES = new Set([
  'dineflow_dev',
  'dineflow_ramanam',
  'dineflow_test',
  'dineflow_m1a',
  'dineflow_m1a_spike',
  'postgres',
  'template0',
  'template1',
]);

const DISPOSABLE_DB_RE = /^dineflow_verify_(?:m1a_)?[a-z0-9_]{6,48}$/;
const HEX64_RE = /^[a-f0-9]{64}$/;

function expectedPortForContainer(container) {
  return container === 'dineflow-m1a-postgres' ? '5433' : '5435';
}

function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function escapeSqlLiteral(value) {
  return String(value).replaceAll("'", "''");
}

export function buildRunId(now = new Date(), entropyHex = randomBytes(4).toString('hex')) {
  const iso = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return `${iso}-${entropyHex.toLowerCase()}`;
}

export function toDbSuffix(runId) {
  return runId.toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function createDbOwnershipProof(runId, dbName) {
  if (!runId || typeof runId !== 'string') {
    throw new Error('Cannot create database ownership proof without runId');
  }
  assertDisposableDatabaseTarget(`postgresql://dineflow_test@127.0.0.1:5435/${dbName}`, {
    expectedDbName: dbName,
    expectedPort: '5435',
  });
  const secret = randomBytes(32).toString('hex');
  const proofHash = sha256Hex(secret);
  return { runId, dbName, secret, proofHash };
}

export function writeDbOwnershipMarker({ container, user, dbName, runId, proofHash }) {
  const port = expectedPortForContainer(container);
  assertDisposableDatabaseTarget(`postgresql://${user}@127.0.0.1:${port}/${dbName}`, {
    expectedDbName: dbName,
    expectedPort: port,
  });
  if (!runId || typeof runId !== 'string') {
    throw new Error('Cannot write database ownership marker without runId');
  }
  if (!HEX64_RE.test(proofHash)) {
    throw new Error('Cannot write database ownership marker with invalid proofHash');
  }
  const safeRunId = escapeSqlLiteral(runId);
  const safeDbName = escapeSqlLiteral(dbName);
  const sql =
    'CREATE SCHEMA IF NOT EXISTS "_dineflow_verify"; ' +
    'CREATE TABLE IF NOT EXISTS "_dineflow_verify"."_dineflow_verify_ownership" (' +
    '"run_id" TEXT PRIMARY KEY, "db_name" TEXT NOT NULL, "proof_hash" TEXT NOT NULL, "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()' +
    '); ' +
    `INSERT INTO "_dineflow_verify"."_dineflow_verify_ownership" ("run_id", "db_name", "proof_hash") VALUES ('${safeRunId}', '${safeDbName}', '${proofHash}') ` +
    'ON CONFLICT ("run_id") DO UPDATE SET "db_name" = EXCLUDED."db_name", "proof_hash" = EXCLUDED."proof_hash";';
  execFileSync('docker', ['exec', container, 'psql', '-U', user, '-d', dbName, '-v', 'ON_ERROR_STOP=1', '-c', sql], {
    stdio: 'pipe',
  });
}

export function verifyDbOwnershipMarker({
  container,
  user,
  dbName,
  runId,
  ownershipSecret,
  expectedProofHash,
  execQuery = (file, args) => execFileSync(file, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
}) {
  const port = expectedPortForContainer(container);
  assertDisposableDatabaseTarget(`postgresql://${user}@127.0.0.1:${port}/${dbName}`, {
    expectedDbName: dbName,
    expectedPort: port,
  });
  if (!runId || typeof runId !== 'string') {
    throw new Error(`Ownership verification failed for "${dbName}": missing runId`);
  }
  if (!ownershipSecret || typeof ownershipSecret !== 'string' || !HEX64_RE.test(ownershipSecret)) {
    throw new Error(`Ownership verification failed for "${dbName}": missing or invalid ownership secret`);
  }
  const computedHash = sha256Hex(ownershipSecret);
  if (!expectedProofHash || expectedProofHash !== computedHash) {
    throw new Error(`Ownership verification failed for "${dbName}": ownership secret does not match expected proof hash`);
  }

  const safeDbName = escapeSqlLiteral(dbName);
  const existsOut = execQuery('docker', [
    'exec',
    container,
    'psql',
    '-U',
    user,
    '-d',
    'postgres',
    '-t',
    '-A',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    `SELECT 1 FROM pg_database WHERE datname = '${safeDbName}';`,
  ]).trim();

  if (existsOut !== '1') {
    return { exists: false, verified: false };
  }

  const safeRunId = escapeSqlLiteral(runId);
  let markerRaw;
  try {
    markerRaw = execQuery('docker', [
      'exec',
      container,
      'psql',
      '-U',
      user,
      '-d',
      dbName,
      '-t',
      '-A',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      `SELECT current_database() || '|' || COALESCE((SELECT run_id || '|' || db_name || '|' || proof_hash FROM "_dineflow_verify"."_dineflow_verify_ownership" WHERE run_id = '${safeRunId}' LIMIT 1), 'MISSING_MARKER');`,
    ]).trim();
  } catch {
    throw new Error(`Ownership verification failed for "${dbName}": missing or unreadable _dineflow_verify_ownership marker`);
  }

  const parts = markerRaw.split('|');
  const currentDb = parts[0] ?? '';
  if (currentDb !== dbName) {
    throw new Error(`Ownership verification failed for "${dbName}": connected database mismatch ("${currentDb}")`);
  }
  if (parts.length !== 4 || parts[1] === 'MISSING_MARKER') {
    throw new Error(`Ownership verification failed for "${dbName}": missing resident ownership marker for run "${runId}"`);
  }
  const [, markerRunId, markerDbName, markerProofHash] = parts;
  if (markerRunId !== runId) {
    throw new Error(`Ownership verification failed for "${dbName}": marker run_id "${markerRunId}" does not match "${runId}"`);
  }
  if (markerDbName !== dbName) {
    throw new Error(`Ownership verification failed for "${dbName}": marker db_name "${markerDbName}" does not match "${dbName}"`);
  }
  if (markerProofHash !== computedHash) {
    throw new Error(`Ownership verification failed for "${dbName}": cryptographic proof hash mismatch`);
  }
  return { exists: true, verified: true };
}

export function provisionOwnedDisposableDatabase({ registry, container, user, dbName, runId }) {
  if (!registry || registry.runId !== runId) {
    throw new Error(`Cannot provision "${dbName}": registry runId mismatch`);
  }
  const port = expectedPortForContainer(container);
  assertDisposableDatabaseTarget(`postgresql://${user}@127.0.0.1:${port}/${dbName}`, {
    expectedDbName: dbName,
    expectedPort: port,
  });

  // Create without IF NOT EXISTS so provisioning cannot silently adopt a pre-existing database
  execFileSync('docker', ['exec', container, 'psql', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', `CREATE DATABASE "${dbName}";`], {
    stdio: 'pipe',
  });

  const proof = createDbOwnershipProof(runId, dbName);
  writeDbOwnershipMarker({
    container,
    user,
    dbName,
    runId,
    proofHash: proof.proofHash,
  });

  const verified = verifyDbOwnershipMarker({
    container,
    user,
    dbName,
    runId,
    ownershipSecret: proof.secret,
    expectedProofHash: proof.proofHash,
  });
  if (!verified.exists || !verified.verified) {
    throw new Error(`Provisioned database "${dbName}" failed initial ownership marker verification`);
  }

  registry.registerDatabase({
    container,
    user,
    dbName,
    ownershipSecret: proof.secret,
    expectedProofHash: proof.proofHash,
  });
  return proof;
}

export function assertDisposableDatabaseTarget(urlString, { expectedDbName, expectedPort }) {
  if (!urlString || typeof urlString !== 'string') {
    throw new Error('Disposable verification DATABASE_URL is missing');
  }
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error('Disposable verification DATABASE_URL is not a valid URL');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!['127.0.0.1', 'localhost'].includes(hostname)) {
    throw new Error(`Refusing non-local verification database host: "${hostname}"`);
  }
  if (parsed.port !== String(expectedPort)) {
    throw new Error(`Refusing verification database on port "${parsed.port || 'default'}"; expected "${expectedPort}"`);
  }

  const dbName = parsed.pathname.replace(/^\//, '');
  if (FORBIDDEN_DB_NAMES.has(dbName)) {
    throw new Error(`Refusing to mutate persistent or system database: "${dbName}"`);
  }
  if (!DISPOSABLE_DB_RE.test(dbName)) {
    throw new Error(`Refusing non-disposable database name: "${dbName || 'empty'}"`);
  }
  if (expectedDbName && dbName !== expectedDbName) {
    throw new Error(`Database "${dbName}" does not match run-owned target "${expectedDbName}"`);
  }
  return { hostname, port: parsed.port, dbName };
}

export function assertSafeEvidenceDir(targetDir, repoRoot) {
  const resolvedRoot = path.resolve(repoRoot);
  const resolvedTarget = path.resolve(targetDir);
  const rel = path.relative(resolvedRoot, resolvedTarget).replaceAll('\\', '/');

  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Evidence directory "${targetDir}" escapes repository root`);
  }
  if (rel.startsWith('docs/milestones/') || rel.startsWith('engineering/')) {
    throw new Error(`Refusing to write verification evidence into historical directory: "${rel}"`);
  }
  const match = /^docs\/evidence\/verification-runs\/M1\/([A-Za-z0-9._-]+)(?:\/.*)?$/.exec(rel);
  if (!match) {
    throw new Error(`Evidence directory "${rel}" must live under docs/evidence/verification-runs/M1/<run-id>/`);
  }
  return resolvedTarget;
}

export async function waitForProcessExit(child, timeoutMs = 5000) {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish();
    }, timeoutMs);
    child.once('exit', finish);
    try {
      child.kill('SIGTERM');
    } catch {
      finish();
    }
  });
}

export class ResourceRegistry {
  constructor(runId, executors = {}) {
    this.runId = runId;
    this.processes = [];
    this.containers = new Set();
    this.networks = new Set();
    this.volumes = new Set();
    this.databases = new Map();
    this.execFile = executors.execFile ?? ((file, args) => execFileSync(file, args, { stdio: 'ignore' }));
    this.execQuery =
      executors.execQuery ??
      ((file, args) => execFileSync(file, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    this.stopProc = executors.stopProc ?? waitForProcessExit;
  }

  registerProcess(label, child) {
    this.processes.push({ label, child });
  }

  registerContainer(name) {
    this.containers.add(name);
  }

  registerNetwork(name) {
    this.networks.add(name);
  }

  registerVolume(name) {
    this.volumes.add(name);
  }

  registerDatabase({ container, user, dbName, ownershipSecret, expectedProofHash }) {
    const port = expectedPortForContainer(container);
    assertDisposableDatabaseTarget(`postgresql://${user}@127.0.0.1:${port}/${dbName}`, {
      expectedDbName: dbName,
      expectedPort: port,
    });
    if (!ownershipSecret || typeof ownershipSecret !== 'string' || !HEX64_RE.test(ownershipSecret)) {
      throw new Error(`Refusing to register database "${dbName}" without a valid 64-hex ownershipSecret`);
    }
    const computedHash = sha256Hex(ownershipSecret);
    if (!expectedProofHash || expectedProofHash !== computedHash) {
      throw new Error(`Refusing to register database "${dbName}" with mismatched expectedProofHash`);
    }
    this.databases.set(`${container}:${dbName}`, {
      container,
      user,
      dbName,
      ownershipSecret,
      expectedProofHash,
    });
  }

  async cleanupAll() {
    const errors = [];
    const cleaned = { processes: 0, containers: [], volumes: [], networks: [], databases: [], absentDatabases: [] };

    for (const entry of [...this.processes].reverse()) {
      try {
        await this.stopProc(entry.child);
        cleaned.processes += 1;
      } catch (err) {
        errors.push(`Process cleanup failed (${entry.label}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    this.processes = [];

    for (const name of [...this.containers]) {
      try {
        this.execFile('docker', ['rm', '-f', name]);
        this.containers.delete(name);
        cleaned.containers.push(name);
      } catch (err) {
        errors.push(`Container cleanup failed (${name}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // Volumes are removed only after every container that may mount them has been removed.
    for (const name of [...this.volumes]) {
      try {
        this.execFile('docker', ['volume', 'rm', name]);
        this.volumes.delete(name);
        cleaned.volumes.push(name);
      } catch (err) {
        errors.push(`Volume cleanup failed (${name}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    for (const name of [...this.networks]) {
      try {
        this.execFile('docker', ['network', 'rm', name]);
        this.networks.delete(name);
        cleaned.networks.push(name);
      } catch (err) {
        errors.push(`Network cleanup failed (${name}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    for (const [key, db] of [...this.databases.entries()]) {
      try {
        const verification = verifyDbOwnershipMarker({
          container: db.container,
          user: db.user,
          dbName: db.dbName,
          runId: this.runId,
          ownershipSecret: db.ownershipSecret,
          expectedProofHash: db.expectedProofHash,
          execQuery: this.execQuery,
        });
        if (!verification.exists) {
          this.databases.delete(key);
          cleaned.absentDatabases.push(db.dbName);
          continue;
        }
        if (!verification.verified) {
          throw new Error(`Ownership verification failed for "${db.dbName}"`);
        }
        this.execFile('docker', [
          'exec',
          db.container,
          'psql',
          '-U',
          db.user,
          '-d',
          'postgres',
          '-v',
          'ON_ERROR_STOP=1',
          '-c',
          `DROP DATABASE IF EXISTS "${db.dbName}" WITH (FORCE);`,
        ]);
        this.databases.delete(key);
        cleaned.databases.push(db.dbName);
      } catch (err) {
        errors.push(`Database cleanup failed (${db.dbName}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return { ok: errors.length === 0, errors, cleaned };
  }
}

export function evaluateOverallStatus({ stageError, cleanupResult }) {
  if (stageError) return 'FAIL';
  if (!cleanupResult || !cleanupResult.ok) return 'FAIL';
  return 'PASS';
}
