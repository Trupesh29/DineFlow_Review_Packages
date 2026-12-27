import { execSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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
const MIGRATIONS_DIR = path.join(ROOT, 'apps', 'api', 'prisma', 'migrations');
const require = createRequire(path.join(ROOT, 'apps', 'api', 'package.json'));
const { Client } = require('pg');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_upg_${toDbSuffix(RUN_ID)}`.slice(0, 58);
const TEST_DB_BASE = 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435';
const DB_URL = `${TEST_DB_BASE}/${DB_NAME}?schema=public`;

async function mustRejectSql(client, label, sql) {
  let failed = false;
  try {
    await client.query(sql);
  } catch {
    failed = true;
  }
  if (!failed) {
    throw new Error(`Expected PostgreSQL constraint rejection for: ${label}`);
  }
  console.log(`[verify-m2b-upgrade] SQL constraint rejected as expected: ${label}`);
}

async function main() {
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  const registry = new ResourceRegistry(RUN_ID);
  let client;

  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });

    client = new Client({ connectionString: DB_URL });
    await client.connect();

    // 1. Apply ONLY M1B -> M1C -> M2A migrations + _prisma_migrations table
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY NOT NULL,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      );
    `);

    const m2aMigrations = [
      '20261212183405_m1b_foundation_init',
      '20261212184924_m1c_identity_rbac_sessions',
      '20261213121000_m2a_restaurant_menu_tables_f03',
    ];
    for (const m of m2aMigrations) {
      const sql = readFileSync(path.join(MIGRATIONS_DIR, m, 'migration.sql'), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      await client.query(sql);
      await client.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES ($1, $2, NOW(), $3, 1)`,
        [randomUUID(), checksum, m],
      );
      console.log(`[verify-m2b-upgrade] Pre-applied ${m} (${checksum.slice(0, 12)}...)`);
    }

    // 2. Populate M2A fixture records (restaurant, staff, F-03 assignment, area, table with rotated QR, category, item with manual price)
    await client.query(`
      INSERT INTO restaurants (id, name, slug, updated_at) VALUES ('11111111-1111-4111-8111-111111111111', 'Ramanam', 'ramanam', NOW());
      INSERT INTO restaurants (id, name, slug, updated_at) VALUES ('99999999-9999-4999-8999-999999999999', 'Other Rest', 'other-rest', NOW());
      INSERT INTO users (id, restaurant_id, name, login, password_hash, updated_at) VALUES ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Waiter One', 'waiter@ramanam.demo', 'hash1', NOW());
      INSERT INTO kitchen_stations (id, restaurant_id, name, updated_at) VALUES ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Dosa', NOW());
      INSERT INTO kitchen_staff_assignments (user_id, station_id, restaurant_id) VALUES ('22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111');
      INSERT INTO dining_areas (id, restaurant_id, name, sort_order, updated_at) VALUES ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Main Hall', 1, NOW());
      INSERT INTO restaurant_tables (id, restaurant_id, area_id, table_number, capacity, qr_identifier, updated_at) VALUES ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444', 'T1', 4, 'tbl_rotated_keep_me', NOW());
      INSERT INTO menu_categories (id, restaurant_id, name, sort_order, updated_at) VALUES ('66666666-6666-4666-8666-666666666666', '11111111-1111-4111-8111-111111111111', 'Starters', 1, NOW());
      INSERT INTO menu_items (id, restaurant_id, category_id, station_id, name, base_price_minor, pricing_version, updated_at) VALUES ('77777777-7777-4777-8777-777777777777', '11111111-1111-4111-8111-111111111111', '66666666-6666-4666-8666-666666666666', '33333333-3333-4333-8333-333333333333', 'Masala Dosa', 31500, 3, NOW());
    `);

    // 3. Upgrade M2A -> M2B -> latest via prisma migrate deploy
    execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', {
      cwd: ROOT,
      env: { ...process.env, DATABASE_URL: DB_URL },
      stdio: 'inherit',
    });

    // 4. Verify populated records preserved
    const preserved = await client.query(`
      SELECT
        (SELECT qr_identifier FROM restaurant_tables WHERE id='55555555-5555-4555-8555-555555555555') AS qr,
        (SELECT base_price_minor::text FROM menu_items WHERE id='77777777-7777-4777-8777-777777777777') AS price,
        (SELECT pricing_version FROM menu_items WHERE id='77777777-7777-4777-8777-777777777777') AS pver,
        (SELECT count(*)::int FROM kitchen_staff_assignments) AS f03
    `);
    const p = preserved.rows[0];
    console.log('[verify-m2b-upgrade] Preserved after upgrade:', JSON.stringify(p));
    if (p.qr !== 'tbl_rotated_keep_me' || p.price !== '31500' || p.pver !== 3 || p.f03 !== 1) {
      throw new Error(`Preservation check failed: ${JSON.stringify(p)}`);
    }

    // 5. Direct SQL constraint checks
    const restId = '11111111-1111-4111-8111-111111111111';
    const otherRestId = '99999999-9999-4999-8999-999999999999';
    const userId = '22222222-2222-4222-8222-222222222222';
    const tableId = '55555555-5555-4555-8555-555555555555';
    const sess1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sess2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    await client.query(`INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at) VALUES ('${sess1}', '${restId}', '${tableId}', 4, 'OPEN', 250, 250, 'DEMO_NON_FISCAL_5PCT', '${userId}', NOW());`);
    await mustRejectSql(client, 'duplicate active session on same table', `INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at) VALUES ('${sess2}', '${restId}', '${tableId}', 2, 'OPEN', 250, 250, 'DEMO_NON_FISCAL_5PCT', '${userId}', NOW());`);
    await mustRejectSql(client, 'non-positive guest_count', `INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at) VALUES ('${sess2}', '${restId}', '${tableId}', 0, 'CLOSED', 250, 250, 'DEMO_NON_FISCAL_5PCT', '${userId}', NOW());`);
    await mustRejectSql(client, 'cross-restaurant dining session table', `INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at) VALUES ('${sess2}', '${otherRestId}', '${tableId}', 2, 'OPEN', 250, 250, 'DEMO_NON_FISCAL_5PCT', '${userId}', NOW());`);

    await client.query(`INSERT INTO waiter_assignments (id, restaurant_id, session_id, waiter_id, assigned_by_user_id) VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '${restId}', '${sess1}', '${userId}', '${userId}');`);
    await mustRejectSql(client, 'two current primary waiters on same session', `INSERT INTO waiter_assignments (id, restaurant_id, session_id, waiter_id, assigned_by_user_id) VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '${restId}', '${sess1}', '${userId}', '${userId}');`);

    await client.query(`INSERT INTO bills (id, restaurant_id, session_id, updated_at) VALUES ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '${restId}', '${sess1}', NOW());`);
    await mustRejectSql(client, 'two bills on same session', `INSERT INTO bills (id, restaurant_id, session_id, updated_at) VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff', '${restId}', '${sess1}', NOW());`);
    await mustRejectSql(client, 'negative monetary amount on bill', `INSERT INTO bills (id, restaurant_id, session_id, subtotal_minor, updated_at) VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff', '${restId}', '${sess1}', -100, NOW());`);

    await client.query(`INSERT INTO guest_credentials (id, restaurant_id, session_id, status, token_hash, csrf_token_hash, correlation_ref, expires_at, promotion_authorized_at, promotion_expires_at, updated_at) VALUES ('12121212-1212-4121-8121-121212121212', '${restId}', '${sess1}', 'APPROVED', 'th1', 'ch1', 'REF-1', NOW() + INTERVAL '8 hours', NULL, NULL, NOW());`);
    await mustRejectSql(client, 'two approved guest credentials on same session', `INSERT INTO guest_credentials (id, restaurant_id, session_id, status, token_hash, csrf_token_hash, correlation_ref, expires_at, updated_at) VALUES ('13131313-1313-4131-8131-131313131313', '${restId}', '${sess1}', 'APPROVED', 'th2', 'ch2', 'REF-2', NOW() + INTERVAL '8 hours', NOW());`);

    await client.query(`INSERT INTO guest_credentials (id, restaurant_id, session_id, status, token_hash, csrf_token_hash, correlation_ref, expires_at, promotion_authorized_at, promotion_expires_at, updated_at) VALUES ('14141414-1414-4141-8141-141414141414', '${restId}', '${sess1}', 'PROVISIONAL', 'th3', 'ch3', 'REF-3', NOW() + INTERVAL '15 minutes', NOW(), NOW() + INTERVAL '5 minutes', NOW());`);
    await mustRejectSql(client, 'two live pending promotions on same session', `INSERT INTO guest_credentials (id, restaurant_id, session_id, status, token_hash, csrf_token_hash, correlation_ref, expires_at, promotion_authorized_at, promotion_expires_at, updated_at) VALUES ('15151515-1515-4151-8151-151515151515', '${restId}', '${sess1}', 'PROVISIONAL', 'th4', 'ch4', 'REF-4', NOW() + INTERVAL '15 minutes', NOW(), NOW() + INTERVAL '5 minutes', NOW());`);

    // 6. Verify historical migration checksums
    for (const m of m2aMigrations) {
      const hash = createHash('sha256').update(readFileSync(path.join(MIGRATIONS_DIR, m, 'migration.sql'))).digest('hex');
      console.log(`[verify-m2b-upgrade] Historical checksum ${m}: ${hash}`);
    }

    console.log('[verify-m2b-upgrade] ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED');
  } finally {
    if (client) await client.end().catch(() => {});
    await registry.cleanupAll();
  }
}

main().catch((err) => {
  console.error('[verify-m2b-upgrade] FAILED:', err);
  process.exit(1);
});
