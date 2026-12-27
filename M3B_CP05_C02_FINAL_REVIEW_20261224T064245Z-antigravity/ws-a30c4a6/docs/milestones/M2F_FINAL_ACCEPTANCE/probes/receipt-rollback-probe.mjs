import { requiredProbeSetting } from './probe-settings.mjs';
import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRunId, provisionOwnedDisposableDatabase, ResourceRegistry, toDbSuffix } from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const runId = buildRunId(), db = ('dineflow_verify_m2fa_' + toDbSuffix(runId)).slice(0, 48);
const dir = path.join(root, 'docs/milestones/M2F_FINAL_ACCEPTANCE/evidence', 'rollback-' + runId);
const registry = new ResourceRegistry(runId), results = {};
const env = { ...process.env, DATABASE_URL: 'postgresql://dineflow_test:' + encodeURIComponent(requiredProbeSetting('M2F_PROBE_DATABASE_PASSWORD')) + '@127.0.0.1:5435/' + db + '?schema=public',
  DEMO_SEED_ENABLED: 'true', DINEFLOW_DATASET: 'ramanam', DEMO_STAFF_PASSWORD: (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })()) };
const q = (s) => "'" + String(s).replaceAll("'", "''") + "'";
function sql(s) {
  return execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',db,'-t','-A','-v','ON_ERROR_STOP=1','-c',s],
    { encoding:'utf8', stdio:['ignore','pipe','pipe'] }).trim();
}
function assert(value, message) { if (!value) throw new Error(message); }
async function request(route, actor, body) {
  const r = await fetch('http://127.0.0.1:3044/api/v1' + route, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { connection:'close', ...(body === undefined ? {} : {'content-type':'application/json'}),
      ...(actor ? {cookie:actor.cookie,'x-csrf-token':actor.csrf} : {}) },
    ...(body === undefined ? {} : {body:JSON.stringify(body)}),
  });
  return {status:r.status, data:await r.json(), cookies:r.headers.getSetCookie()};
}
async function login(role) {
  const r=await request('/auth/login',null,{login:role+'@ramanam.demo',password:env.DEMO_STAFF_PASSWORD});
  assert(r.status===200,'Login '+role);
  return {cookie:r.cookies.map((c)=>c.split(';')[0]).find((c)=>c.startsWith('df_staff_session=')),csrf:r.data.csrfToken};
}
async function main() {
  mkdirSync(dir,{recursive:true});
  let error=null;
  try {
    const net=await import('node:net'), port=net.createServer();
    await new Promise((r,j)=>port.once('error',j).listen(3044,'127.0.0.1',r)); await new Promise((r)=>port.close(r));
    provisionOwnedDisposableDatabase({registry,container:'dineflow-postgres-test',user:'dineflow_test',dbName:db,runId});
    for (const cmd of ['pnpm --filter @dineflow/api prisma:migrate:deploy','pnpm --filter @dineflow/api prisma:seed'])
      execSync(cmd,{cwd:root,env,stdio:'pipe'});
    const api=spawn('node',['apps/api/dist/main.js'],{cwd:root,env:{...env,HOST:'127.0.0.1',PORT:'3044',NODE_ENV:'development',TRUST_PROXY:'false'},stdio:'ignore'});
    registry.registerProcess('m2f-receipt-rollback-api',api);
    let ready=false;
    for (let i=0;i<120 && api.exitCode===null;i++) {
      try { if ((await request('/health/ready')).status===200) { ready=true; break; } } catch {}
      await new Promise((r)=>setTimeout(r,250));
    }
    assert(ready,'API not ready');
    const waiter=await login('waiter'), kitchen=await login('kitchen'), cashier=await login('cashier'), manager=await login('manager');
    const floor=(await request('/staff/floor',waiter)).data, table=floor.tables.find((t)=>t.tableNumber==='T1');
    const opened=await request('/staff/sessions',waiter,{tableId:table.id,guestCount:2,primaryWaiterId:floor.waiters[0].id});
    assert(opened.status===201,'Open');
    const session=opened.data.id, menu=sql("SELECT id FROM menu_items WHERE name='Masala Dosa' AND restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam')");
    const order=await request('/staff/sessions/'+session+'/pos-orders',waiter,{items:[{menuItemId:menu,quantity:1,modifierOptionIds:[]}]});
    assert(order.status===201,'Order');
    const task=JSON.parse(sql('SELECT json_build_object(\'id\',k.id,\'version\',k.version)::text FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='+q(session)+' LIMIT 1'));
    for (const [route,actor,version] of [['/kitchen/tasks/'+task.id+'/start',kitchen,task.version],['/kitchen/tasks/'+task.id+'/ready',kitchen,task.version+1],['/service/ready-items/'+task.id+'/serve',waiter,task.version+2]])
      assert((await request(route,actor,{expectedVersion:version})).status===201,'Task '+route);
    const sv=Number(sql('SELECT version FROM dining_sessions WHERE id='+q(session)));
    assert((await request('/billing/sessions/'+session+'/begin-checkout',cashier,{expectedVersion:sv})).status===201,'Checkout');
    const bill=sql('SELECT id FROM bills WHERE session_id='+q(session));
    const bv=()=>Number(sql('SELECT version FROM bills WHERE id='+q(bill)));
    const finalized=await request('/billing/bills/'+bill+'/finalize',cashier,{expectedVersion:bv()});
    assert(finalized.status===201,'Finalize');
    const pending=await request('/billing/bills/'+bill+'/settle',cashier,{billRevisionId:finalized.data.currentRevisionId,
      method:'UPI_EXTERNAL',amountMinor:finalized.data.totalMinor,externalReference:'ROLLBACK-PROBE',outcome:'UNCERTAIN'});
    assert(pending.status===201,'Uncertain');
    const payment=pending.data.payment.id;
    const snapshot=()=>sql('SELECT json_build_object(\'bill\',(SELECT to_jsonb(b) FROM bills b WHERE id='+q(bill)+'),'+
      "'payment',(SELECT to_jsonb(p) FROM payments p WHERE id="+q(payment)+"),"+
      "'receipts',(SELECT coalesce(json_agg(to_jsonb(r) ORDER BY id),'[]') FROM receipts r WHERE bill_id="+q(bill)+"),"+
      "'payments',(SELECT count(*) FROM payments WHERE bill_id="+q(bill)+"),"+
      "'exceptions',(SELECT count(*) FROM exception_records WHERE session_id="+q(session)+"),"+
      "'audit',(SELECT count(*) FROM audit_logs WHERE target_id IN ("+q(bill)+","+q(payment)+")),"+
      "'outbox',(SELECT count(*) FROM event_outbox x JOIN operational_events e ON e.id=x.event_id WHERE e.aggregate_id IN ("+q(bill)+","+q(payment)+")),"+
      "'events',(SELECT count(*) FROM operational_events WHERE aggregate_id IN ("+q(bill)+","+q(payment)+")))::text");
    sql("CREATE FUNCTION receipt_probe_reject() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'owned receipt probe'; END $$; CREATE TRIGGER receipt_probe_reject BEFORE INSERT ON receipts FOR EACH ROW EXECUTE FUNCTION receipt_probe_reject()");
    try {
      const before=snapshot();
      const failed=await request('/billing/bills/'+bill+'/resolve-uncertainty',cashier,{paymentId:payment,resolution:'CONFIRMED',expectedVersion:bv()});
      results.confirmFailure={status:failed.status,unchanged:before===snapshot()};
      assert(failed.status===500 && results.confirmFailure.unchanged,'Confirmation rollback');
      sql('DROP TRIGGER receipt_probe_reject ON receipts');
      const confirmed=await request('/billing/bills/'+bill+'/resolve-uncertainty',cashier,{paymentId:payment,resolution:'CONFIRMED',expectedVersion:bv()});
      assert(confirmed.status===201,'Confirmation control');
      sql('CREATE TRIGGER receipt_probe_reject BEFORE UPDATE ON receipts FOR EACH ROW EXECUTE FUNCTION receipt_probe_reject()');
      const settled=snapshot();
      const reverse=await request('/billing/bills/'+bill+'/reverse-settlement',manager,{paymentId:payment,reason:'Rollback verification',expectedVersion:bv()});
      results.reverseFailure={status:reverse.status,unchanged:settled===snapshot()};
      assert(reverse.status===500 && results.reverseFailure.unchanged,'Reversal rollback');
      sql('DROP TRIGGER receipt_probe_reject ON receipts');
      const control=await request('/billing/bills/'+bill+'/reverse-settlement',manager,{paymentId:payment,reason:'Rollback control',expectedVersion:bv()});
      results.reverseControl=control.status;
      assert(control.status===201 || control.status===200,'Reversal control');
      sql('CREATE TRIGGER outbox_probe_reject BEFORE INSERT ON event_outbox FOR EACH ROW EXECUTE FUNCTION receipt_probe_reject()');
      const reversed=snapshot();
      const failedResettle=await request('/billing/bills/'+bill+'/settle',manager,{billRevisionId:finalized.data.currentRevisionId,
        method:'CASH',amountMinor:finalized.data.totalMinor,cashTenderMinor:finalized.data.totalMinor,outcome:'CONFIRMED'});
      results.outboxFailure={status:failedResettle.status,unchanged:reversed===snapshot()};
      assert(failedResettle.status===500 && results.outboxFailure.unchanged,'Outbox rollback');
      sql('DROP TRIGGER outbox_probe_reject ON event_outbox');
    } finally {
      sql('DROP TRIGGER IF EXISTS receipt_probe_reject ON receipts; DROP TRIGGER IF EXISTS outbox_probe_reject ON event_outbox; DROP FUNCTION IF EXISTS receipt_probe_reject()');
    }
  } catch (e) { error=e.message; }
  finally {
    const cleanup=await registry.cleanupAll(), result={runId,database:db,results,error,cleanup,status:error||!cleanup.ok?'INCOMPLETE':'COMPLETE'};
    writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n'); console.log(JSON.stringify(result,null,2));
    if (error||!cleanup.ok) process.exitCode=1;
  }
}
main();
