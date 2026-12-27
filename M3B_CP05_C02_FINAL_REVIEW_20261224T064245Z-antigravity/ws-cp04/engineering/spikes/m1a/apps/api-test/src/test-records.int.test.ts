import 'reflect-metadata';
import { timingSafeEqual } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { PrismaService } from './prisma.service.js';

const FORBIDDEN_M1A_DBS = new Set([
  'dineflow_m1a_spike',
  'dineflow_m1a',
  'dineflow_dev',
  'dineflow_ramanam',
  'dineflow_test',
  'postgres',
  'template0',
  'template1',
]);

function assertM1aOwnershipEnv() {
  const urlString = process.env.DATABASE_URL?.trim();
  if (!urlString) {
    throw new Error('M1A integration tests require an explicit disposable DATABASE_URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error('M1A integration tests require a valid DATABASE_URL.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!['127.0.0.1', 'localhost'].includes(hostname) || parsed.port !== '5433') {
    throw new Error('Refusing non-local or wrong-port M1A target.');
  }
  const dbName = parsed.pathname.replace(/^\//, '');
  if (FORBIDDEN_M1A_DBS.has(dbName) || !/^dineflow_verify_m1a_[a-z0-9_]{6,48}$/.test(dbName)) {
    throw new Error(`Refusing persistent or non-disposable M1A database: "${dbName || 'empty'}".`);
  }
  const ownedDb = process.env.DINEFLOW_M1A_OWNED_DB?.trim();
  if (!ownedDb || dbName !== ownedDb) {
    throw new Error('M1A integration tests require DINEFLOW_M1A_OWNED_DB matching the target database.');
  }
  const runId = process.env.DINEFLOW_RUN_ID?.trim();
  if (!runId) {
    throw new Error('M1A integration tests require DINEFLOW_RUN_ID.');
  }
  const expectedProof = process.env.DINEFLOW_M1A_OWNERSHIP_PROOF?.trim().toLowerCase();
  if (!expectedProof || !/^[a-f0-9]{64}$/.test(expectedProof)) {
    throw new Error('M1A integration tests require a valid 64-hex DINEFLOW_M1A_OWNERSHIP_PROOF.');
  }
  return { dbName, ownedDb, runId, expectedProof };
}

async function assertOwnedM1aDisposableDb(prisma: PrismaService, claim: ReturnType<typeof assertM1aOwnershipEnv>) {
  const [{ current_db }] = await prisma.$queryRawUnsafe<Array<{ current_db: string }>>(
    'SELECT current_database() AS current_db',
  );
  if (current_db !== claim.dbName) {
    throw new Error(`Connected database "${current_db}" does not match owned target "${claim.dbName}".`);
  }
  const markers = await prisma.$queryRawUnsafe<Array<{ run_id: string; db_name: string; proof_hash: string }>>(
    'SELECT run_id, db_name, proof_hash FROM "_dineflow_verify"."_dineflow_verify_ownership"',
  );
  if (markers.length !== 1) {
    throw new Error(`Missing or ambiguous _dineflow_verify_ownership marker on "${claim.dbName}".`);
  }
  const marker = markers[0];
  if (marker.db_name !== claim.ownedDb || marker.run_id !== claim.runId) {
    throw new Error(`Ownership marker run/database mismatch on "${claim.dbName}".`);
  }
  const actualProof = marker.proof_hash?.trim().toLowerCase();
  if (!actualProof || !/^[a-f0-9]{64}$/.test(actualProof)) {
    throw new Error(`Invalid ownership proof format on "${claim.dbName}".`);
  }
  const match = timingSafeEqual(Buffer.from(actualProof, 'hex'), Buffer.from(claim.expectedProof, 'hex'));
  if (!match) {
    throw new Error(`Ownership proof mismatch on "${claim.dbName}".`);
  }
}

describe('M1A API + PostgreSQL Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  beforeAll(async () => {
    const claim = assertM1aOwnershipEnv();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    const port = typeof addr === 'string' ? 3000 : addr.port;
    baseUrl = `http://127.0.0.1:${port}`;
    prisma = moduleRef.get(PrismaService);
    await assertOwnedM1aDisposableDb(prisma, claim);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/ready returns 200 with real PostgreSQL', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health/ready`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ready');
  });

  it('POST /api/v1/test-records rejects invalid payload with 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/test-records`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ label: '   ' }),
    });
    expect(res.status).toBe(400);
  });

  it('POST and GET /api/v1/test-records persist and retrieve from PostgreSQL', async () => {
    const label = `int-${Date.now()}`;
    const createRes = await fetch(`${baseUrl}/api/v1/test-records`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ label }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.label).toBe(label);

    const listRes = await fetch(`${baseUrl}/api/v1/test-records`);
    expect(listRes.status).toBe(200);
    const items = await listRes.json();
    expect(items.some((r: any) => r.id === created.id && r.label === label)).toBe(true);

    await prisma.testRecord.delete({ where: { id: created.id } });
  });
});
