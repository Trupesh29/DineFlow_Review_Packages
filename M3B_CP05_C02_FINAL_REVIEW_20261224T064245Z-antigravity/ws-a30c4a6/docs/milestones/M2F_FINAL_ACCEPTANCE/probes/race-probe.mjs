import { requiredProbeSetting } from './probe-settings.mjs';
import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRunId, provisionOwnedDisposableDatabase, ResourceRegistry, toDbSuffix } from '../../../../scripts/verification/harness-lib.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const runId = buildRunId(), db = ('dineflow_verify_m2fa_' + toDbSuffix(runId)).slice(0, 48);
const env = { ...process.env, DATABASE_URL: `postgresql://dineflow_test:${encodeURIComponent(requiredProbeSetting('M2F_PROBE_DATABASE_PASSWORD'))}@127.0.0.1:5435/${db}?schema=public`, DEMO_SEED_ENABLED: 'true', DINEFLOW_DATASET: 'ramanam', DEMO_STAFF_PASSWORD: (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })()) };
const dir = path.join(root, 'docs/milestones/M2F_FINAL_ACCEPTANCE/evidence', 'races-' + runId);
const registry = new ResourceRegistry(runId), results = {};
const q = (s) => "'" + String(s).replaceAll("'", "''") + "'";
function sql(s) { return execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',db,'-t','-A','-v','ON_ERROR_STOP=1','-c',s], { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim(); }
function assert(ok, msg) { if (!ok) throw new Error(msg); }
const base = 'http://127.0.0.1:3044/api/v1';
async function request(route, who, data, headers = {}) {
  const res = await fetch(base + route, { method: data === undefined ? 'GET' : 'POST',
    headers: { connection: 'close', ...(data === undefined ? {} : { 'content-type': 'application/json' }), ...(who ? { cookie: who.cookie, 'x-csrf-token': who.csrf } : {}), ...headers },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
  return { status: res.status, data: await res.json(), cookies: res.headers.getSetCookie?.() ?? [] };
}
async function login(role) {
  const r = await request('/auth/login', null, { login: role + '@ramanam.demo', password: env.DEMO_STAFF_PASSWORD });
  assert(r.status === 200, role + ' login'); return { cookie: r.cookies.map((c) => c.split(';')[0]).find((c) => c.startsWith('df_staff_session=')), csrf: r.data.csrfToken };
}
async function runCase(name, fn) {
  try { results[name] = { status: 'OBSERVED', ...(await fn()) }; }
  catch (e) { results[name] = { status: 'FAILED', error: e.message }; }
}
function singleWinner(a, b) {
  const success = [a.status,b.status].filter((x) => x >= 200 && x < 300).length;
  assert(success === 1 && [a.status,b.status].some((x) => x === 409 || x === 403), 'Expected one success and one conflict/denial: ' + [a.status,b.status]);
}
async function main() {
  mkdirSync(dir, { recursive: true });
  let error = null;
  try {
    const net = await import('node:net'), port = net.createServer();
    await new Promise((r,j) => port.once('error',j).listen(3044,'127.0.0.1',r)); await new Promise((r) => port.close(r));
    provisionOwnedDisposableDatabase({ registry, container:'dineflow-postgres-test', user:'dineflow_test', dbName:db, runId });
    for (const cmd of ['pnpm --filter @dineflow/api prisma:migrate:deploy','pnpm --filter @dineflow/api prisma:seed'])
      execSync(cmd, { cwd:root, env, stdio:'pipe' });
    const api = spawn('node',['apps/api/dist/main.js'],{ cwd:root, env:{...env,HOST:'127.0.0.1',PORT:'3044',NODE_ENV:'development',TRUST_PROXY:'false'},stdio:'ignore' });
    registry.registerProcess('m2f-races-api', api);
    let ready = false;
    for (let n=0;n<120 && api.exitCode===null;n++) {
      try { if ((await fetch(base+'/health/ready')).ok) { ready=true; break; } } catch {}
      await new Promise((r) => setTimeout(r,250));
    }
    assert(ready, 'API unavailable');
    const waiter=await login('waiter'), kitchen=await login('kitchen'), manager=await login('manager'), cashier=await login('cashier');
    const floor=(await request('/staff/floor',waiter)).data;
    const menu=sql("SELECT id FROM menu_items WHERE name='Masala Dosa' AND restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam')");
    const table=(n) => floor.tables.find((t) => t.tableNumber === 'T'+n);
    const open=async(n) => {
      const r=await request('/staff/sessions',waiter,{tableId:table(n).id,guestCount:2,primaryWaiterId:floor.waiters[0].id});
      assert(r.status===201,'Open T'+n+': '+r.status); return r.data;
    };
    const pos=async(s) => {
      const r=await request('/staff/sessions/'+s.id+'/pos-orders',waiter,{items:[{menuItemId:menu,quantity:1,modifierOptionIds:[]}]},{'idempotency-key':crypto.randomUUID()});
      assert(r.status===201,'POS: '+r.status);
    };
    const task=(s) => JSON.parse(sql(`SELECT json_build_object('id',k.id,'version',k.version,'item',k.order_item_id)::text FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id=${q(s.id)} LIMIT 1`));
    const cancel=(t,actor=waiter) => request('/staff/order-items/'+t.item+'/cancel',actor,{reason:'Independent race',expectedVersion:t.version},{'idempotency-key':crypto.randomUUID()});
    const kitchenAction=(t,action) => request('/kitchen/tasks/'+t.id+'/'+action,kitchen,{expectedVersion:t.version});
    const serve=(t) => request('/service/ready-items/'+t.id+'/serve',waiter,{expectedVersion:t.version});
    const bill=(s) => JSON.parse(sql(`SELECT json_build_object('id',id,'version',version,'revision',current_revision_id,'total',total_minor::text,'status',status)::text FROM bills WHERE session_id=${q(s.id)}`));
    const startCheckout=async(s) => {
      const version=Number(sql(`SELECT version FROM dining_sessions WHERE id=${q(s.id)}`));
      const r=await request('/billing/sessions/'+s.id+'/begin-checkout',cashier,{expectedVersion:version});
      assert(r.status===201,'Checkout: '+r.status);
    };
    const finalize=(b) => request('/billing/bills/'+b.id+'/finalize',cashier,{expectedVersion:b.version});
    const settle=(b,outcome='CONFIRMED') => request('/billing/bills/'+b.id+'/settle',cashier,{billRevisionId:b.revision,method:'CASH',amountMinor:b.total,cashTenderMinor:b.total,outcome});
    const fresh=async(n) => { const s=await open(n); await pos(s); return s; };
    const served=async(s) => {
      let t=task(s); assert((await kitchenAction(t,'start')).status===201,'start');
      t=task(s); assert((await kitchenAction(t,'ready')).status===201,'ready');
      t=task(s); assert((await serve(t)).status===201,'serve');
    };
    const credits=(s) => Number(sql(`SELECT count(*) FROM bill_adjustments WHERE bill_id=${q(bill(s).id)}`));
    await runCase('cancelVsPreparation',async() => {
      const s=await fresh(1), t=task(s);
      const [a,b]=await Promise.all([cancel(t),kitchenAction(t,'start')]); singleWinner(a,b);
      return { statuses:[a.status,b.status], task:task(s), adjustments:credits(s) };
    });
    await runCase('cancelVsServing',async() => {
      const s=await fresh(2); let t=task(s);
      assert((await kitchenAction(t,'start')).status===201,'start'); t=task(s);
      assert((await kitchenAction(t,'ready')).status===201,'ready'); t=task(s);
      const [a,b]=await Promise.all([cancel(t,manager),serve(t)]); singleWinner(a,b);
      return { statuses:[a.status,b.status], task:task(s), adjustments:credits(s) };
    });
    await runCase('duplicateCancellation',async() => {
      const s=await fresh(3), t=task(s);
      const [a,b]=await Promise.all([cancel(t),cancel(t)]); singleWinner(a,b);
      assert(credits(s)===1,'Duplicate adjustment'); return { statuses:[a.status,b.status],adjustments:credits(s),bill:bill(s) };
    });
    await runCase('adjustmentVsFinalize',async() => {
      const s=await fresh(4); await served(s); await startCheckout(s);
      const b=bill(s), item=sql(`SELECT id FROM bill_items WHERE bill_id=${q(b.id)}`);
      const [a,c]=await Promise.all([request('/billing/bills/'+b.id+'/adjustments',manager,{billItemId:item,adjustmentType:'SERVED_WAIVER',reason:'Independent race',expectedVersion:b.version}),finalize(b)]);
      singleWinner(a,c); return { statuses:[a.status,c.status],bill:bill(s),adjustments:credits(s) };
    });
    await runCase('uncertaintyConfirmVsFail',async() => {
      const s=await fresh(5); await served(s); await startCheckout(s);
      assert((await finalize(bill(s))).status===201,'finalize');
      const b=bill(s), pending=await request('/billing/bills/'+b.id+'/settle',cashier,{billRevisionId:b.revision,method:'UPI_EXTERNAL',amountMinor:b.total,externalReference:'RACE-REF',outcome:'UNCERTAIN'});
      assert(pending.status===201,'uncertain');
      const resolve=(resolution) => request('/billing/bills/'+b.id+'/resolve-uncertainty',cashier,{paymentId:pending.data.payment.id,resolution,expectedVersion:pending.data.bill.version});
      const [a,c]=await Promise.all([resolve('CONFIRMED'),resolve('FAILED')]); singleWinner(a,c);
      const effective=Number(sql(`SELECT count(*) FROM payments WHERE bill_id=${q(b.id)} AND status='EFFECTIVE'`));
      const receipts=Number(sql(`SELECT count(*) FROM receipts WHERE bill_id=${q(b.id)} AND status='EFFECTIVE'`));
      assert(effective===receipts && effective<=1,'Uncertainty receipt mismatch'); return {statuses:[a.status,c.status],effective,receipts,bill:bill(s)};
    });
    await runCase('financialRaces',async() => {
      const s=await fresh(6); await served(s); await startCheckout(s);
      assert((await finalize(bill(s))).status===201,'finalize');
      let b=bill(s);
      const [reopen,paid]=await Promise.all([request('/billing/bills/'+b.id+'/reopen',manager,{reason:'Independent race',expectedVersion:b.version}),settle(b)]);
      singleWinner(reopen,paid);
      if (reopen.status>=200 && reopen.status<300) { await startCheckout(s); assert((await finalize(bill(s))).status===201,'refinalize'); }
      b=bill(s);
      if (b.status==='FINALIZED') {
        const [a,c]=await Promise.all([settle(b),settle(b)]); singleWinner(a,c);
      }
      b=bill(s);
      const pay=sql(`SELECT id FROM payments WHERE bill_id=${q(b.id)} AND status='EFFECTIVE'`);
      const correction=() => request('/billing/bills/'+b.id+'/correct-payment-method',manager,{paymentId:pay,correctedMethod:'CARD_EXTERNAL',reason:'Independent race',expectedVersion:b.version});
      const [c,d]=await Promise.all([correction(),correction()]); singleWinner(c,d);
      b=bill(s);
      const [reverse,earlyResettle]=await Promise.all([
        request('/billing/bills/'+b.id+'/reverse-settlement',manager,{paymentId:pay,reason:'Independent race',expectedVersion:b.version}),
        settle(b),
      ]);
      assert(reverse.status===201 || reverse.status===200,'reverse');
      assert(earlyResettle.status===201 || earlyResettle.status===409,'Unexpected early re-settlement');
      b=bill(s);
      const [e,f]=await Promise.all([settle(b),settle(b)]);
      if (b.status==='PAYMENT_REVERSED') singleWinner(e,f);
      else assert(e.status===409 && f.status===409,'Duplicate effective settlement');
      const counts=JSON.parse(sql(`SELECT json_build_object('effective',(SELECT count(*) FROM payments WHERE bill_id=${q(b.id)} AND status='EFFECTIVE'),'reversed',(SELECT count(*) FROM payments WHERE bill_id=${q(b.id)} AND status='REVERSED'),'receipts',(SELECT count(*) FROM receipts WHERE bill_id=${q(b.id)} AND status='EFFECTIVE'),'corrections',(SELECT count(*) FROM payment_method_corrections WHERE bill_id=${q(b.id)}))::text`));
      assert(counts.effective===1 && counts.receipts===1 && counts.reversed===1 && counts.corrections===1,'Financial duplicate');
      return { reopenVsSettle:[reopen.status,paid.status], correction:[c.status,d.status],
        reverseVsResettle:[reverse.status,earlyResettle.status], duplicateResettle:[e.status,f.status],counts };
    });
    await runCase('cleanVsActivation',async() => {
      const s=await open(7), close=await request('/staff/sessions/'+s.id+'/close',waiter,{departureConfirmed:true,outcome:'NO_CHARGE',expectedVersion:s.version});
      assert(close.status===200,'close');
      const version=Number(sql(`SELECT version FROM restaurant_tables WHERE id=${q(table(7).id)}`));
      const [a,b]=await Promise.all([request('/staff/tables/'+table(7).id+'/mark-clean',waiter,{expectedVersion:version}),
        request('/staff/sessions',waiter,{tableId:table(7).id,guestCount:2,primaryWaiterId:floor.waiters[0].id})]);
      const state=JSON.parse(sql(`SELECT json_build_object('table',operational_status,'open',(SELECT count(*) FROM dining_sessions WHERE table_id=t.id AND status IN ('OPEN','CLOSING')))::text FROM restaurant_tables t WHERE id=${q(table(7).id)}`));
      assert(a.status===200 && (b.status===201 || b.status===409) && state.open<=1,'Cleaning race inconsistent');
      return { statuses:[a.status,b.status],state };
    });
    await runCase('mandatoryAuditRollback',async() => {
      const s=await fresh(8), t=task(s), b=bill(s);
      const snapshot=() => sql(`SELECT json_build_object('bill',(SELECT to_jsonb(b) FROM bills b WHERE id=${q(b.id)}),
        'task',(SELECT to_jsonb(k) FROM kitchen_tasks k WHERE id=${q(t.id)}),
        'session',(SELECT to_jsonb(d) FROM dining_sessions d WHERE id=${q(s.id)}),
        'table',(SELECT to_jsonb(t) FROM restaurant_tables t WHERE id=${q(table(8).id)}),
        'adjustments',(SELECT count(*) FROM bill_adjustments WHERE bill_id=${q(b.id)}),
        'audit',(SELECT count(*) FROM audit_logs WHERE action='order_item.cancelled' AND target_id=${q(t.item)}),
        'events',(SELECT count(*) FROM operational_events WHERE aggregate_id IN (${q(t.id)},${q(b.id)},${q(s.id)})))::text`);
      sql(`CREATE FUNCTION audit_probe_reject() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
        IF NEW.action IN ('order_item.cancelled','staff.session.closed') THEN RAISE EXCEPTION 'owned audit probe failure'; END IF;
        RETURN NEW; END $$;
        CREATE TRIGGER audit_probe_reject BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_probe_reject();`);
      try {
        const before=snapshot(), cancelled=await cancel(t);
        assert(cancelled.status===500 && before===snapshot(),'Cancellation rollback failed');
        sql('DROP TRIGGER audit_probe_reject ON audit_logs');
        assert((await cancel(t)).status===200,'Control cancellation failed');
        const rid=sql(`SELECT restaurant_id FROM dining_sessions WHERE id=${q(s.id)}`);
        const credential=crypto.randomUUID();
        sql(`INSERT INTO guest_credentials (id,restaurant_id,session_id,status,token_hash,csrf_token_hash,correlation_ref,expires_at,updated_at)
          VALUES (${q(credential)},${q(rid)},${q(s.id)},'APPROVED',gen_random_uuid()::text,gen_random_uuid()::text,'ROLLBACK',now()+interval '1 hour',now())`);
        sql('CREATE TRIGGER audit_probe_reject BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_probe_reject()');
        const preClose=snapshot(), version=Number(sql(`SELECT version FROM dining_sessions WHERE id=${q(s.id)}`));
        const closed=await request('/staff/sessions/'+s.id+'/close',waiter,{departureConfirmed:true,outcome:'NO_CHARGE',expectedVersion:version});
        const credStatus=sql(`SELECT status FROM guest_credentials WHERE id=${q(credential)}`);
        assert(closed.status===500 && preClose===snapshot() && credStatus==='APPROVED','Closure and credential rollback failed');
        return { cancellation:cancelled.status,cancellationUnchanged:true,closure:closed.status,closureUnchanged:true,credential:credStatus };
      } finally {
        sql('DROP TRIGGER IF EXISTS audit_probe_reject ON audit_logs; DROP FUNCTION IF EXISTS audit_probe_reject()');
      }
    });
    await runCase('crossRestaurantAdjustment',async() => {
      // The second restaurant is inactive and exists only inside this rolled-back SQL fixture.
      let rejected=false, constraint='';
      try {
        sql(`BEGIN;
          INSERT INTO restaurants (id,name,slug,active,updated_at) VALUES ('audit-restaurant','Integrity fixture','audit-inactive',false,now());
          INSERT INTO dining_areas (id,restaurant_id,name,updated_at) VALUES ('audit-area','audit-restaurant','Fixture',now());
          INSERT INTO restaurant_tables (id,restaurant_id,area_id,table_number,capacity,qr_identifier,updated_at)
            VALUES ('audit-table','audit-restaurant','audit-area','X',2,'audit-inactive-qr',now());
          INSERT INTO dining_sessions (id,restaurant_id,table_id,guest_count,cgst_bps_snapshot,sgst_bps_snapshot,tax_policy_label,opened_by_user_id,updated_at)
            VALUES ('audit-session','audit-restaurant','audit-table',2,250,250,'Fixture','fixture-user',now());
          INSERT INTO bills (id,restaurant_id,session_id,updated_at) VALUES ('audit-bill','audit-restaurant','audit-session',now());
          INSERT INTO bill_adjustments (id,restaurant_id,bill_id,bill_item_id,adjustment_type,amount_minor,reason,adjusted_by_user_id)
            SELECT 'audit-adjustment','audit-restaurant','audit-bill',bi.id,'SERVED_WAIVER',1,'Fixture','fixture-user'
            FROM bill_items bi JOIN bills b ON b.id=bi.bill_id JOIN dining_sessions s ON s.id=b.session_id
            WHERE s.table_id=${q(table(1).id)} LIMIT 1;
          ROLLBACK;`);
      } catch (e) {
        constraint=String(e.stderr).match(/constraint "([^"]+)"/)?.[1] ?? '';
        rejected=constraint==='bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey';
      }
      assert(rejected,'Intended cross-restaurant FK did not reject: '+constraint);
      return {rejected,constraint};
    });
    const close8=async(s) => {
      const version=Number(sql(`SELECT version FROM dining_sessions WHERE id=${q(s.id)}`));
      return request('/staff/sessions/'+s.id+'/close',manager,{departureConfirmed:true,outcome:'UNPAID_EXCEPTION',reason:'Race departure',expectedVersion:version});
    };
    const clean8=async() => {
      const version=Number(sql(`SELECT version FROM restaurant_tables WHERE id=${q(table(8).id)}`));
      const r=await request('/staff/tables/'+table(8).id+'/mark-clean',manager,{expectedVersion:version});
      assert(r.status===200,'Clean T8: '+r.status);
    };
    const guestVisit=async() => {
      const s=await open(8);
      const qr=sql(`SELECT qr_identifier FROM restaurant_tables WHERE id=${q(table(8).id)}`);
      const pricing=Number(sql(`SELECT pricing_version FROM menu_items WHERE id=${q(menu)}`));
      const line={menuItemId:menu,quantity:1,expectedPricingVersion:pricing};
      const boot=await request('/guest/sessions/bootstrap',null,{qrId:qr});
      assert(boot.status===200,'bootstrap');
      const cookie=(r,name) => r.cookies.map((c) => c.split(';')[0]).find((c) => c.startsWith(name+'='));
      const initial=await request('/guest/orders/initial',{cookie:cookie(boot,'df_guest_bootstrap'),csrf:boot.data.csrfToken},
        {qrId:qr,observedSessionId:s.id,items:[line]},{'idempotency-key':crypto.randomUUID()});
      assert(initial.status===201,'initial guest order');
      const accept=await request('/staff/orders/'+initial.data.order.id+'/accept',waiter,{expectedVersion:initial.data.order.version,
        verifyGuestCredentialId:initial.data.credentialId,correlationRef:initial.data.correlationRef},{'idempotency-key':crypto.randomUUID()});
      assert(accept.status===200,'accept guest order');
      await served(s);
      return {s,qr,line,provisional:{cookie:cookie(initial,'df_guest_session'),csrf:cookie(initial,'df_guest_csrf')?.split('=')[1]}};
    };
    const promote=async(v) => {
      const r=await request('/guest/session/promote',v.provisional,{});
      const cookie=r.cookies.map((c) => c.split(';')[0]).find((c) => c.startsWith('df_guest_session='));
      return {...r,actor:{cookie,csrf:r.data.csrfToken}};
    };
    await runCase('closureVsPromotion',async() => {
      const prior=Number(sql(`SELECT version FROM dining_sessions WHERE table_id=${q(table(8).id)} AND status='OPEN' LIMIT 1`));
      const priorId=sql(`SELECT id FROM dining_sessions WHERE table_id=${q(table(8).id)} AND status='OPEN' LIMIT 1`);
      assert(priorId && prior,'Prior T8 visit unavailable');
      const closed=await request('/staff/sessions/'+priorId+'/close',manager,{departureConfirmed:true,outcome:'NO_CHARGE',expectedVersion:prior});
      assert(closed.status===200,'Close initial T8'); await clean8();
      const v=await guestVisit();
      const [p,c]=await Promise.all([promote(v),close8(v.s)]);
      assert(c.status===200 && [200,401,409].includes(p.status),'Promotion/closure response');
      const active=Number(sql(`SELECT count(*) FROM guest_credentials WHERE session_id=${q(v.s.id)} AND status IN ('APPROVED','PROVISIONAL')`));
      assert(active===0,'Closed visit retained active credential');
      return {statuses:[p.status,c.status],activeCredentials:active};
    });
    await runCase('closureVsGuestOrdering',async() => {
      await clean8();
      const v=await guestVisit(), p=await promote(v); assert(p.status===200,'promote');
      const [o,c]=await Promise.all([request('/guest/orders',p.actor,{qrId:v.qr,observedSessionId:v.s.id,items:[v.line]},
        {'idempotency-key':crypto.randomUUID()}),close8(v.s)]);
      assert(!(o.status===201 && c.status===200),'Guest order and closure both succeeded');
      return {statuses:[o.status,c.status],pending:Number(sql(`SELECT count(*) FROM orders WHERE session_id=${q(v.s.id)} AND decision_status='PENDING'`))};
    });
    await runCase('closureVsServiceRequest',async() => {
      const occupied=sql(`SELECT id FROM dining_sessions WHERE table_id=${q(table(8).id)} AND status IN ('OPEN','CLOSING') LIMIT 1`);
      if (occupied) {
        const pending=sql(`SELECT id || '|' || version FROM orders WHERE session_id=${q(occupied)} AND decision_status='PENDING' LIMIT 1`);
        if (pending) {
          const [id,version]=pending.split('|');
          const rejected=await request('/staff/orders/'+id+'/reject',waiter,{expectedVersion:Number(version),reason:'Race probe cleanup'});
          assert(rejected.status===200,'Reject pending order');
        }
        assert((await close8({id:occupied})).status===200,'Close prior visit');
      }
      await clean8();
      const v=await guestVisit(), p=await promote(v); assert(p.status===200,'promote');
      const [r,c]=await Promise.all([request('/guest/service-requests',p.actor,{requestType:'WATER'},{'idempotency-key':crypto.randomUUID()}),close8(v.s)]);
      const state=JSON.parse(sql(`SELECT json_build_object('session',s.status,'openRequests',(SELECT count(*) FROM service_requests WHERE session_id=s.id AND status IN ('OPEN','ACKNOWLEDGED')))::text FROM dining_sessions s WHERE id=${q(v.s.id)}`));
      assert(!(r.status===201 && c.status===200),'Service request and unpaid closure both succeeded: '+JSON.stringify(state));
      return {statuses:[r.status,c.status],state};
    });
  } catch (e) { error=e.message; }
  finally {
    const cleanup=await registry.cleanupAll(), failed=error || !cleanup.ok || Object.values(results).some((v) => v.status==='FAILED');
    const result={runId,database:db,results,error,cleanup,status:failed?'INCOMPLETE':'COMPLETE'};
    writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n'); console.log(JSON.stringify(result,null,2));
    if (failed) process.exitCode=1;
  }
}
main();
