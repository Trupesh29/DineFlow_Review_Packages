import { requiredProbeSetting } from './probe-settings.mjs';
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRunId, provisionOwnedDisposableDatabase, ResourceRegistry, toDbSuffix } from '../../../../scripts/verification/harness-lib.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const runId = buildRunId(), db = ('dineflow_verify_m2fupg_' + toDbSuffix(runId)).slice(0, 48);
const env = { ...process.env, DATABASE_URL: `postgresql://dineflow_test:${encodeURIComponent(requiredProbeSetting('M2F_PROBE_DATABASE_PASSWORD'))}@127.0.0.1:5435/${db}?schema=public`, DEMO_SEED_ENABLED: 'true', DINEFLOW_DATASET: 'ramanam', DEMO_STAFF_PASSWORD: (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })()) };
const dir = path.join(root, 'docs/milestones/M2F_FINAL_ACCEPTANCE/evidence', 'upgrade-' + runId);
const migrations = path.join(root, 'apps/api/prisma/migrations');
const registry = new ResourceRegistry(runId);
function sql(query) {
  return execFileSync('docker', ['exec', '-i', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', db, '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: query, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}
function run(command) { execSync(command, { cwd: root, env, stdio: 'pipe' }); }
function apply(name) {
  sql(readFileSync(path.join(migrations, name, 'migration.sql'), 'utf8'));
  run('pnpm --filter @dineflow/api exec prisma migrate resolve --applied ' + name);
}
function snapshot(tables) {
  return JSON.parse(sql('SELECT jsonb_build_object(' + tables.map(([table, omit = []]) =>
    `'${table}', (SELECT coalesce(jsonb_agg(to_jsonb(t) - ARRAY[${omit.map((x) => "'" + x + "'").join(',')}]::text[] ORDER BY id), '[]'::jsonb) FROM ${table} t)`
  ).join(',') + ")::text"));
}
function check(a, b, label) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(label + ' changed'); }
async function main() {
  mkdirSync(dir, { recursive: true });
  let error = null;
  const checks = {};
  try {
    provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: db, runId });
    const names = readdirSync(migrations).filter((n) => /^\d/.test(n)).sort();
    const original = '20261216000000_m2f_exceptions_and_adjustments';
    const correction = '20261216120000_m2f_adjustment_bill_fk';
    for (const name of names.filter((n) => n < original)) apply(name);
    run('pnpm --filter @dineflow/api prisma:seed');
    sql(`DO $$
      DECLARE r text; u text; t1 text; t2 text; m text; st text;
        s1 text := gen_random_uuid()::text; s2 text := gen_random_uuid()::text;
        b1 text := gen_random_uuid()::text; b2 text := gen_random_uuid()::text;
        o1 text := gen_random_uuid()::text; o2 text := gen_random_uuid()::text;
        i1 text := gen_random_uuid()::text; i2 text := gen_random_uuid()::text;
        bi1 text := gen_random_uuid()::text; bi2 text := gen_random_uuid()::text;
        rev1 text := gen_random_uuid()::text; rev2 text := gen_random_uuid()::text;
        pay text := gen_random_uuid()::text; boot text := gen_random_uuid()::text;
      BEGIN
        SELECT id INTO r FROM restaurants WHERE slug='ramanam';
        SELECT id INTO u FROM users WHERE login='manager@ramanam.demo';
        SELECT id INTO t1 FROM restaurant_tables WHERE restaurant_id=r AND table_number='T1';
        SELECT id INTO t2 FROM restaurant_tables WHERE restaurant_id=r AND table_number='T2';
        SELECT id,station_id INTO m,st FROM menu_items WHERE restaurant_id=r AND name='Masala Dosa';
        INSERT INTO dining_sessions (id,restaurant_id,table_id,guest_count,status,cgst_bps_snapshot,sgst_bps_snapshot,tax_policy_label,opened_by_user_id,updated_at)
          VALUES (s1,r,t1,2,'CLOSING',250,250,'Demonstration GST 5%',u,now()),(s2,r,t2,2,'CLOSING',250,250,'Demonstration GST 5%',u,now());
        INSERT INTO bills (id,restaurant_id,session_id,status,subtotal_minor,cgst_minor,sgst_minor,total_minor,updated_at)
          VALUES (b1,r,s1,'FINALIZED',17000,425,425,17850,now()),(b2,r,s2,'SETTLED',17000,425,425,17850,now());
        INSERT INTO orders (id,restaurant_id,session_id,display_number,source,submitted_by_staff_id,decision_status,updated_at)
          VALUES (o1,r,s1,'DF-UPG-1','POS',u,'ACCEPTED',now()),(o2,r,s2,'DF-UPG-2','POS',u,'ACCEPTED',now());
        INSERT INTO order_items (id,restaurant_id,order_id,menu_item_id,station_id,name_snapshot,quantity,quoted_unit_price_minor,accepted_unit_price_minor,accepted_line_amount_minor,pricing_version_snapshot,updated_at)
          VALUES (i1,r,o1,m,st,'Masala Dosa',1,17000,17000,17000,1,now()),(i2,r,o2,m,st,'Masala Dosa',1,17000,17000,17000,1,now());
        INSERT INTO bill_items (id,restaurant_id,bill_id,order_item_id,description_snapshot,quantity,unit_price_minor,line_amount_minor,updated_at)
          VALUES (bi1,r,b1,i1,'Masala Dosa',1,17000,17000,now()),(bi2,r,b2,i2,'Masala Dosa',1,17000,17000,now());
        INSERT INTO bill_revisions (id,restaurant_id,bill_id,revision_number,status,subtotal_minor,cgst_minor,sgst_minor,total_minor,snapshot_json,finalized_by_user_id)
          VALUES (rev1,r,b1,1,'CURRENT',17000,425,425,17850,'{"fixture":"finalized-unpaid","totalMinor":"17850"}',u),
                 (rev2,r,b2,1,'CURRENT',17000,425,425,17850,'{"fixture":"settled","totalMinor":"17850"}',u);
        UPDATE bills SET current_revision_id=rev1 WHERE id=b1;
        UPDATE bills SET current_revision_id=rev2 WHERE id=b2;
        INSERT INTO payments (id,restaurant_id,bill_id,bill_revision_id,method,status,amount_minor,cash_tender_minor,change_minor,recorded_by_user_id)
          VALUES (pay,r,b2,rev2,'CASH','EFFECTIVE',17850,20000,2150,u);
        INSERT INTO receipts (id,restaurant_id,bill_id,payment_id,receipt_number,status,snapshot_json)
          VALUES (gen_random_uuid()::text,r,b2,pay,'RCP-UPG-1','EFFECTIVE','{"totalMinor":"17850"}');
        INSERT INTO guest_bootstraps (id,restaurant_id,session_id,token_hash,csrf_token_hash,expires_at,updated_at)
          VALUES (boot,r,s1,gen_random_uuid()::text,gen_random_uuid()::text,now()+interval '1 hour',now());
        INSERT INTO guest_credentials (id,restaurant_id,session_id,bootstrap_id,status,token_hash,csrf_token_hash,correlation_ref,approved_by_user_id,approved_at,expires_at,updated_at)
          VALUES (gen_random_uuid()::text,r,s1,boot,'APPROVED',gen_random_uuid()::text,gen_random_uuid()::text,'UPG-1',u,now(),now()+interval '1 hour',now());
        INSERT INTO kitchen_tasks (id,restaurant_id,order_item_id,station_id,status,target_seconds_snapshot,started_at,ready_at,served_at,updated_at)
          VALUES (gen_random_uuid()::text,r,i1,st,'READY',300,now(),now(),now(),now());
      END $$;`);
    const base = ['dining_sessions','bills','orders','order_items','bill_items','bill_revisions','receipts','guest_bootstraps','guest_credentials'].map((t) => [t]);
    base.push(['payments',['resolved_by_user_id','resolved_at']], ['kitchen_tasks',['unblocked_at','unblocked_by_user_id','cancelled_by_user_id']]);
    const migrationRows = (before) => JSON.parse(sql(`SELECT coalesce(jsonb_agg(jsonb_build_array(migration_name,checksum) ORDER BY migration_name),'[]')::text FROM _prisma_migrations WHERE finished_at IS NOT NULL AND migration_name < '${before}'`));
    const before = snapshot(base), checksums = migrationRows(original);
    await Promise.resolve();
    apply(original);
    check(before, snapshot(base), 'M2E records'); check(checksums, migrationRows(original), 'M2E checksums');
    checks.m2eToM2f = { preservedTables: base.map(([t]) => t), checksums: checksums.length };
    sql(`INSERT INTO bill_adjustments (id,restaurant_id,bill_id,bill_item_id,adjustment_type,amount_minor,reason,adjusted_by_user_id)
      SELECT gen_random_uuid()::text,bi.restaurant_id,bi.bill_id,bi.id,'SERVED_WAIVER',1,'Upgrade fixture',u.id
      FROM bill_items bi JOIN bills b ON b.id=bi.bill_id CROSS JOIN users u WHERE b.status='FINALIZED' AND u.login='manager@ramanam.demo' LIMIT 1;
      INSERT INTO exception_records (id,restaurant_id,session_id,resource_type,resource_id,exception_type,status,reason,reported_by_user_id,details_json)
      SELECT gen_random_uuid()::text,b.restaurant_id,b.session_id,'bill',b.id,'SERVED_WAIVER','RESOLVED','Upgrade fixture',u.id,'{"fixture":true}'
      FROM bills b CROSS JOIN users u WHERE b.status='FINALIZED' AND u.login='manager@ramanam.demo' LIMIT 1;
      INSERT INTO payment_method_corrections (id,restaurant_id,bill_id,payment_id,previous_method,corrected_method,reason,corrected_by_user_id)
      SELECT gen_random_uuid()::text,p.restaurant_id,p.bill_id,p.id,'CASH','CARD_EXTERNAL','Upgrade fixture',u.id
      FROM payments p CROSS JOIN users u WHERE u.login='manager@ramanam.demo' LIMIT 1;`);
    const all = [...base, ['bill_adjustments'], ['exception_records'], ['payment_method_corrections']];
    const populated = snapshot(all), originalChecksums = migrationRows(correction);
    apply(correction);
    check(populated, snapshot(all), 'Original M2F records'); check(originalChecksums, migrationRows(correction), 'Original M2F checksums');
    checks.m2fToCorrected = { preservedTables: all.map(([t]) => t), checksums: originalChecksums.length,
      counts: Object.fromEntries(all.map(([t]) => [t, populated[t].length])) };
    const invalid = (() => {
      try {
        sql(`INSERT INTO bill_adjustments (id,restaurant_id,bill_id,bill_item_id,adjustment_type,amount_minor,reason,adjusted_by_user_id)
          SELECT gen_random_uuid()::text,b.restaurant_id,b.id,bi.id,'SERVED_WAIVER',1,'Invalid cross-bill',u.id
          FROM bills b CROSS JOIN bill_items bi CROSS JOIN users u WHERE b.id<>bi.bill_id
          AND NOT EXISTS (SELECT 1 FROM bill_adjustments ba WHERE ba.bill_item_id=bi.id)
          AND u.login='manager@ramanam.demo' LIMIT 1;`);
        return false;
      } catch (e) { return String(e.stderr).includes('bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey'); }
    })();
    if (!invalid) throw new Error('Intended composite FK rejection not observed');
    checks.compositeFkRejected = true;
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  finally {
    const cleanup = await registry.cleanupAll();
    const result = { runId, database: db, checks, error, cleanup, status: error || !cleanup.ok ? 'FAIL' : 'PASS' };
    writeFileSync(path.join(dir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    if (result.status !== 'PASS') process.exitCode = 1;
  }
}
main();
