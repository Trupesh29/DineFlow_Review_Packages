import { createHash } from 'node:crypto';
import type { PrismaClient } from '../generated/prisma/client.js';

const FORBIDDEN_PERSISTENT_DBS = new Set([
  'dineflow_dev',
  'dineflow_ramanam',
  'dineflow_test',
  'dineflow_m1a',
  'dineflow_m1a_spike',
  'postgres',
  'template0',
  'template1',
]);

const DISPOSABLE_INT_DB_RE = /^dineflow_verify_[a-z0-9_]{6,48}$/;
const OWNERSHIP_SECRET_RE = /^[a-f0-9]{64}$/i;

export interface IntegrationDbValidationInput {
  nodeEnv?: string;
  testDatabaseUrl?: string;
  runId?: string;
  ownedDb?: string;
  ownershipSecret?: string;
  actualDb?: string;
}

export function validateIntegrationDbTarget(input: IntegrationDbValidationInput): {
  dbName: string;
  runId: string;
  expectedProofHash: string;
} {
  if (input.nodeEnv === 'production') {
    throw new Error('Refusing to run PostgreSQL integration tests in NODE_ENV=production');
  }

  const rawUrl = input.testDatabaseUrl?.trim();
  if (!rawUrl) {
    throw new Error(
      'TEST_DATABASE_URL must be explicitly set to a run-owned disposable database (use "pnpm test:int" or "pnpm verify:m1")',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('TEST_DATABASE_URL is not a valid URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`Refusing integration tests against non-local host: "${host}"`);
  }
  if (parsed.port !== '5435') {
    throw new Error(`Refusing integration tests on port "${parsed.port || 'default'}"; expected test PostgreSQL port "5435"`);
  }

  const urlDb = parsed.pathname.replace(/^\//, '');
  if (!urlDb || FORBIDDEN_PERSISTENT_DBS.has(urlDb)) {
    throw new Error(`Refusing destructive integration tests against persistent/system database: "${urlDb || 'empty'}"`);
  }
  if (!DISPOSABLE_INT_DB_RE.test(urlDb)) {
    throw new Error(`Refusing non-disposable integration database name: "${urlDb}"`);
  }

  const runId = input.runId?.trim();
  const ownedDb = input.ownedDb?.trim();
  const ownershipSecret = input.ownershipSecret?.trim();
  if (!runId || !ownedDb || !ownershipSecret) {
    throw new Error(
      'Missing verification ownership context (DINEFLOW_VERIFY_RUN_ID, DINEFLOW_VERIFY_OWNED_DB, and DINEFLOW_VERIFY_OWNERSHIP_SECRET are required)',
    );
  }
  if (!OWNERSHIP_SECRET_RE.test(ownershipSecret)) {
    throw new Error('Invalid DINEFLOW_VERIFY_OWNERSHIP_SECRET format');
  }

  if (urlDb !== ownedDb) {
    throw new Error(`TEST_DATABASE_URL target "${urlDb}" does not match run-owned database "${ownedDb}"`);
  }

  const runSuffix = runId.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 12);
  if (!runSuffix || !ownedDb.includes(runSuffix)) {
    throw new Error(`Disposable database "${ownedDb}" is not owned by run "${runId}"`);
  }

  if (input.actualDb !== undefined) {
    if (FORBIDDEN_PERSISTENT_DBS.has(input.actualDb) || input.actualDb !== ownedDb) {
      throw new Error(
        `Connected database "${input.actualDb || 'unknown'}" does not match run-owned disposable target "${ownedDb}"`,
      );
    }
  }

  const expectedProofHash = createHash('sha256').update(ownershipSecret).digest('hex');
  return { dbName: ownedDb, runId, expectedProofHash };
}

export async function assertSafeIntegrationTestDatabase(prisma: PrismaClient): Promise<string> {
  const dbRows = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database()::text AS db`;
  const actualDb = dbRows[0]?.db ?? '';

  const { dbName, runId, expectedProofHash } = validateIntegrationDbTarget({
    nodeEnv: process.env.NODE_ENV,
    testDatabaseUrl: process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL,
    runId: process.env.DINEFLOW_VERIFY_RUN_ID,
    ownedDb: process.env.DINEFLOW_VERIFY_OWNED_DB,
    ownershipSecret: process.env.DINEFLOW_VERIFY_OWNERSHIP_SECRET,
    actualDb,
  });

  // Verify genuine database-resident ownership marker created by the harness at provisioning time
  let markers: Array<{ run_id: string; db_name: string; proof_hash: string }>;
  try {
    markers = await prisma.$queryRaw<Array<{ run_id: string; db_name: string; proof_hash: string }>>`
      SELECT run_id, db_name, proof_hash FROM "_dineflow_verify"."_dineflow_verify_ownership" WHERE run_id = ${runId} LIMIT 1
    `;
  } catch {
    throw new Error(`Database "${actualDb}" is missing harness ownership marker table "_dineflow_verify_ownership"`);
  }

  const marker = markers[0];
  if (!marker || marker.run_id !== runId || marker.db_name !== actualDb || marker.proof_hash !== expectedProofHash) {
    throw new Error(
      `Database "${actualDb}" failed genuine ownership proof verification for run "${runId}"`,
    );
  }

  return dbName;
}
