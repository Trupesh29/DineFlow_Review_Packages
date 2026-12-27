import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from './harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2fupg_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2F_UPGRADE', RUN_ID);
const MIGRATIONS_DIR = path.join(ROOT, 'apps', 'api', 'prisma', 'migrations');
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';

function psql(query) {
  return execFileSync(
    'docker',
    ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', DB_NAME, '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', query],
    { encoding: 'utf8' },
  ).trim();
}

function psqlExpectFail(query) {
  try {
    execFileSync(
      'docker',
      ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', DB_NAME, '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', query],
      { encoding: 'utf8', stdio: 'pipe' },
    );
    throw new Error(`Expected SQL failure but succeeded: ${query}`);
  } catch (err) {
    const stderr = err && typeof err === 'object' && 'stderr' in err ? String(err.stderr) : String(err);
    return stderr;
  }
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  const registry = new ResourceRegistry(RUN_ID);
  let stageError = null;
  const checks = {};

  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });

    const env = {
      ...process.env,
      DATABASE_URL: DB_URL,
      DEMO_SEED_ENABLED: 'true',
      DEMO_STAFF_PASSWORD: DEMO_PASS,
      DINEFLOW_DATASET: 'ramanam',
    };

    // Apply migrations only through frozen M2E boundary
    const allMigrations = readdirSync(MIGRATIONS_DIR).sort();
    const m2eAndEarlier = allMigrations.filter((m) => m <= '20261215000000_m2e_billing_revisions_payments_receipts');
    const m2fMigrations = allMigrations.filter((m) => m > '20261215000000_m2e_billing_revisions_payments_receipts');

    // Create _prisma_migrations table via prisma migrate deploy on M1B, or execute SQL sequentially + mark M2E applied:
    // Cleanest: temporarily apply M2E migrations using psql + prisma migrate resolve --applied
    for (const mig of m2eAndEarlier) {
      const sqlFile = path.join(MIGRATIONS_DIR, mig, 'migration.sql');
      execFileSync('docker', ['exec', '-i', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', DB_NAME, '-v', 'ON_ERROR_STOP=1'], {
        input: execFileSync('cmd', ['/c', 'type', sqlFile], { encoding: 'utf8' }),
        encoding: 'utf8',
      });
      execSync(`pnpm --filter @dineflow/api exec prisma migrate resolve --applied ${mig}`, { cwd: ROOT, env, stdio: 'inherit' });
    }

    // Seed Ramanam and populate representative M2E records (DRAFT, FINALIZED, SETTLED)
    execSync('pnpm --filter @dineflow/api prisma:seed', { cwd: ROOT, env, stdio: 'inherit' });

    const beforeSnapshot = psql(`
      DO $$
      DECLARE
        rid text;
        uid text;
        t1 text;
        t2 text;
        mi text;
        s1 text := gen_random_uuid()::text;
        s2 text := gen_random_uuid()::text;
        b1 text := gen_random_uuid()::text;
        b2 text := gen_random_uuid()::text;
        o1 text := gen_random_uuid()::text;
        o2 text := gen_random_uuid()::text;
        oi1 text := gen_random_uuid()::text;
        oi2 text := gen_random_uuid()::text;
        bi1 text := gen_random_uuid()::text;
        bi2 text := gen_random_uuid()::text;
        st text;
        rev2 text := gen_random_uuid()::text;
        pay2 text := gen_random_uuid()::text;
        rec2 text := gen_random_uuid()::text;
      BEGIN
        SELECT id INTO rid FROM restaurants WHERE slug='ramanam' LIMIT 1;
        SELECT id INTO uid FROM users WHERE restaurant_id=rid LIMIT 1;
        SELECT id INTO t1 FROM restaurant_tables WHERE restaurant_id=rid AND table_number='T1' LIMIT 1;
        SELECT id INTO t2 FROM restaurant_tables WHERE restaurant_id=rid AND table_number='T2' LIMIT 1;
        SELECT id, station_id INTO mi, st FROM menu_items WHERE restaurant_id=rid AND name='Masala Dosa' LIMIT 1;

        INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at)
        VALUES (s1, rid, t1, 2, 'OPEN', 250, 250, 'Demonstration GST 5%', uid, now()), (s2, rid, t2, 2, 'CLOSING', 250, 250, 'Demonstration GST 5%', uid, now());

        INSERT INTO bills (id, restaurant_id, session_id, status, subtotal_minor, cgst_minor, sgst_minor, total_minor, updated_at)
        VALUES (b1, rid, s1, 'DRAFT', 17000, 425, 425, 17850, now()),
               (b2, rid, s2, 'SETTLED', 17000, 425, 425, 17850, now());

        INSERT INTO orders (id, restaurant_id, session_id, display_number, source, submitted_by_staff_id, decision_status, updated_at)
        VALUES (o1, rid, s1, 'DF-M2E-1', 'POS', uid, 'ACCEPTED', now()), (o2, rid, s2, 'DF-M2E-2', 'POS', uid, 'ACCEPTED', now());

        INSERT INTO order_items (id, restaurant_id, order_id, menu_item_id, station_id, name_snapshot, quantity, quoted_unit_price_minor, accepted_unit_price_minor, accepted_line_amount_minor, pricing_version_snapshot, updated_at)
        VALUES (oi1, rid, o1, mi, st, 'Masala Dosa', 1, 17000, 17000, 17000, 1, now()),
               (oi2, rid, o2, mi, st, 'Masala Dosa', 1, 17000, 17000, 17000, 1, now());

        INSERT INTO bill_items (id, restaurant_id, bill_id, order_item_id, description_snapshot, quantity, unit_price_minor, line_amount_minor, updated_at)
        VALUES (bi1, rid, b1, oi1, 'Masala Dosa', 1, 17000, 17000, now()),
               (bi2, rid, b2, oi2, 'Masala Dosa', 1, 17000, 17000, now());

        INSERT INTO bill_revisions (id, restaurant_id, bill_id, revision_number, status, subtotal_minor, cgst_minor, sgst_minor, total_minor, snapshot_json, finalized_by_user_id)
        VALUES (rev2, rid, b2, 1, 'CURRENT', 17000, 425, 425, 17850, '{}'::jsonb, uid);
        UPDATE bills SET current_revision_id = rev2 WHERE id = b2;

        INSERT INTO payments (id, restaurant_id, bill_id, bill_revision_id, method, status, amount_minor, cash_tender_minor, change_minor, recorded_by_user_id)
        VALUES (pay2, rid, b2, rev2, 'CASH', 'EFFECTIVE', 17850, 20000, 2150, uid);

        INSERT INTO receipts (id, restaurant_id, bill_id, payment_id, receipt_number, status, snapshot_json)
        VALUES (rec2, rid, b2, pay2, 'RCP-M2E-TEST-1', 'EFFECTIVE', '{}'::jsonb);
      END $$;
      SELECT json_build_object(
        'bills', (SELECT count(*)::int FROM bills),
        'revisions', (SELECT count(*)::int FROM bill_revisions WHERE status='CURRENT'),
        'payments', (SELECT count(*)::int FROM payments WHERE status='EFFECTIVE'),
        'receipts', (SELECT count(*)::int FROM receipts WHERE status='EFFECTIVE'),
        'settled_total', (SELECT total_minor::text FROM bills WHERE status='SETTLED' LIMIT 1)
      );
    `);

    // Upgrade to M2F + M2F-A06 via prisma migrate deploy
    execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: ROOT, env, stdio: 'inherit' });

    const afterSnapshot = psql(`
      SELECT json_build_object(
        'bills', (SELECT count(*)::int FROM bills),
        'revisions', (SELECT count(*)::int FROM bill_revisions WHERE status='CURRENT'),
        'payments', (SELECT count(*)::int FROM payments WHERE status='EFFECTIVE'),
        'receipts', (SELECT count(*)::int FROM receipts WHERE status='EFFECTIVE'),
        'settled_total', (SELECT total_minor::text FROM bills WHERE status='SETTLED' LIMIT 1)
      );
    `);

    if (beforeSnapshot.split('\n').pop() !== afterSnapshot) {
      throw new Error(`Populated M2E data changed during M2F upgrade: before=${beforeSnapshot} after=${afterSnapshot}`);
    }
    checks.populatedM2ePreserved = JSON.parse(afterSnapshot);
    checks.m2fMigrationsApplied = m2fMigrations;

    // Verify M2F-A06 composite FK rejects cross-bill adjustment and accepts same-bill adjustment
    const crossBillErr = psqlExpectFail(`
      INSERT INTO bill_adjustments (id, restaurant_id, bill_id, bill_item_id, adjustment_type, amount_minor, reason, adjusted_by_user_id)
      SELECT gen_random_uuid(), b1.restaurant_id, b1.id, bi2.id, 'SERVED_WAIVER', 1000, 'cross-bill-invalid', (SELECT id FROM users LIMIT 1)
      FROM bills b1, bill_items bi2
      WHERE b1.status='DRAFT' AND bi2.bill_id <> b1.id LIMIT 1;
    `);
    if (!crossBillErr.includes('bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey')) {
      throw new Error(`Expected composite FK rejection, got: ${crossBillErr}`);
    }
    checks.crossBillFkRejected = true;

    psql(`
      INSERT INTO bill_adjustments (id, restaurant_id, bill_id, bill_item_id, adjustment_type, amount_minor, reason, adjusted_by_user_id)
      SELECT gen_random_uuid(), bi.restaurant_id, bi.bill_id, bi.id, 'SERVED_WAIVER', 17000, 'valid-same-bill', (SELECT id FROM users LIMIT 1)
      FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.status='DRAFT' LIMIT 1;
    `);
    checks.sameBillAdjustmentAccepted = true;
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2f:upgrade] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    const cleanup = await registry.cleanupAll();
    const finalStatus = evaluateOverallStatus({ stageError, cleanupResult: cleanup });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'manifest.json'),
      JSON.stringify({ runId: RUN_ID, database: DB_NAME, checks, cleanup, finalStatus }, null, 2),
      'utf8',
    );
    console.log(`[verify:m2f:upgrade] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`);
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

main();
