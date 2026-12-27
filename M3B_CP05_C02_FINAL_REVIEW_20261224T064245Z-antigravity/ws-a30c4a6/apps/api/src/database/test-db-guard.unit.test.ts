import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { assertSafeIntegrationTestDatabase, validateIntegrationDbTarget } from './test-db-guard.js';

describe('Integration test database ownership guard (F-B01)', () => {
  const runId = '20261213T160000Z-abcd1234';
  const ownedDb = 'dineflow_verify_int_20261213t160';
  const secret = randomBytes(32).toString('hex');
  const proofHash = createHash('sha256').update(secret).digest('hex');
  const validUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${ownedDb}?schema=public`;

  it('accepts a valid run-owned disposable database with matching ownership secret', () => {
    const res = validateIntegrationDbTarget({
      nodeEnv: 'test',
      testDatabaseUrl: validUrl,
      runId,
      ownedDb,
      ownershipSecret: secret,
      actualDb: ownedDb,
    });
    expect(res.dbName).toBe(ownedDb);
    expect(res.expectedProofHash).toBe(proofHash);
  });

  it('rejects persistent development, Ramanam, and persistent test databases', () => {
    for (const db of ['dineflow_dev', 'dineflow_ramanam', 'dineflow_test', 'postgres']) {
      expect(() =>
        validateIntegrationDbTarget({
          testDatabaseUrl: `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${db}?schema=public`,
          runId,
          ownedDb: db,
          ownershipSecret: secret,
          actualDb: db,
        }),
      ).toThrow(/persistent|system|non-disposable/i);
    }
  });

  it('rejects missing verification ownership context or secret', () => {
    expect(() =>
      validateIntegrationDbTarget({
        testDatabaseUrl: validUrl,
        runId,
        ownedDb,
        actualDb: ownedDb,
      }),
    ).toThrow(/ownership context/i);
  });

  it('rejects unknown or mismatched disposable database ownership', () => {
    expect(() =>
      validateIntegrationDbTarget({
        testDatabaseUrl: 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/dineflow_verify_other_999999?schema=public',
        runId,
        ownedDb: 'dineflow_verify_other_999999',
        ownershipSecret: secret,
        actualDb: 'dineflow_verify_other_999999',
      }),
    ).toThrow(/not owned by run/i);
  });

  it('rejects fabricated environment-only context when DB ownership marker is absent or belongs to another run', async () => {
    const prev = {
      TEST_DATABASE_URL: process.env.TEST_DATABASE_URL,
      DINEFLOW_VERIFY_RUN_ID: process.env.DINEFLOW_VERIFY_RUN_ID,
      DINEFLOW_VERIFY_OWNED_DB: process.env.DINEFLOW_VERIFY_OWNED_DB,
      DINEFLOW_VERIFY_OWNERSHIP_SECRET: process.env.DINEFLOW_VERIFY_OWNERSHIP_SECRET,
    };
    try {
      process.env.TEST_DATABASE_URL = validUrl;
      process.env.DINEFLOW_VERIFY_RUN_ID = runId;
      process.env.DINEFLOW_VERIFY_OWNED_DB = ownedDb;
      process.env.DINEFLOW_VERIFY_OWNERSHIP_SECRET = secret;

      // Missing marker table
      const missingMarkerPrisma = {
        $queryRaw: async (strings: TemplateStringsArray) => {
          if (strings[0]?.includes('current_database')) return [{ db: ownedDb }];
          throw new Error('relation "_dineflow_verify_ownership" does not exist');
        },
      };
      await expect(assertSafeIntegrationTestDatabase(missingMarkerPrisma as never)).rejects.toThrow(/missing harness ownership marker/i);

      // Mismatched proof hash (another run's DB)
      const wrongProofPrisma = {
        $queryRaw: async (strings: TemplateStringsArray) => {
          if (strings[0]?.includes('current_database')) return [{ db: ownedDb }];
          return [{ run_id: runId, db_name: ownedDb, proof_hash: '0'.repeat(64) }];
        },
      };
      await expect(assertSafeIntegrationTestDatabase(wrongProofPrisma as never)).rejects.toThrow(/failed genuine ownership proof/i);

      // Genuine matching marker passes
      const validPrisma = {
        $queryRaw: async (strings: TemplateStringsArray) => {
          if (strings[0]?.includes('current_database')) return [{ db: ownedDb }];
          return [{ run_id: runId, db_name: ownedDb, proof_hash: proofHash }];
        },
      };
      await expect(assertSafeIntegrationTestDatabase(validPrisma as never)).resolves.toBe(ownedDb);
    } finally {
      Object.assign(process.env, prev);
    }
  });
});
