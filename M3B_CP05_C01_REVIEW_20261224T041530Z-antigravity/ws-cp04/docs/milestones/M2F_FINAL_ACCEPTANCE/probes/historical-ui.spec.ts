import { expect, test } from '@playwright/test';
import { execFileSync, writeFileSync } from 'node:child_process';
import { writeFileSync as writeEvidence } from 'node:fs';
import path from 'node:path';
test('Historical unpaid bill action availability', async ({ browser, playwright }) => {
  test.setTimeout(240000);
  const base=process.env.BASE_URL!, shots=process.env.M2F_SHOT_DIR!, db=process.env.VERIFY_DB_NAME!;
  if (!/^dineflow_verify_m2fr_[a-z0-9_]+$/.test(db)) throw new Error('Owned DB name required');
  const sql=(s:string) => execFileSync('docker',['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',db,'-t','-A','-v','ON_ERROR_STOP=1','-c',s],{encoding:'utf8'}).trim();
  const api=await playwright.request.newContext({baseURL:base});
  const actors:Record<string,{csrf:string}>={};
  const contexts:Record<string,typeof api>={};
  async function login(role:string) {
    const ctx=await playwright.request.newContext({baseURL:base}); contexts[role]=ctx;
    const r=await ctx.post('/api/v1/auth/login',{data:{login:role+'@ramanam.demo',password:process.env.DEMO_STAFF_PASSWORD}});
    expect(r.status()).toBe(200); actors[role]={csrf:(await r.json()).csrfToken};
  }
  async function post(role:string,url:string,data:unknown) {
    const r=await contexts[role].post('/api/v1'+url,{data,headers:{'x-csrf-token':actors[role].csrf,'idempotency-key':crypto.randomUUID()}});
    return {status:r.status(),data:await r.json()};
  }
  const context=await browser.newContext({viewport:{width:390,height:844}}), page=await context.newPage();
  try {
    for (const role of ['waiter','kitchen','manager']) await login(role);
    const floor=await (await contexts.waiter.get('/api/v1/staff/floor')).json();
    const table=floor.tables.find((t:{tableNumber:string}) => t.tableNumber==='T3');
    const opened=await post('waiter','/staff/sessions',{tableId:table.id,guestCount:2,primaryWaiterId:floor.waiters[0].id});
    expect(opened.status).toBe(201);
    const menu=sql("SELECT id FROM menu_items WHERE name='Masala Dosa' AND restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam')");
    const order=await post('waiter','/staff/sessions/'+opened.data.id+'/pos-orders',{items:[{menuItemId:menu,quantity:1,modifierOptionIds:[]}]});
    expect(order.status).toBe(201);
    const task=JSON.parse(sql("SELECT json_build_object('id',k.id,'version',k.version)::text FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='"+opened.data.id+"' LIMIT 1"));
    expect((await post('kitchen','/kitchen/tasks/'+task.id+'/start',{expectedVersion:task.version})).status).toBe(201);
    expect((await post('kitchen','/kitchen/tasks/'+task.id+'/ready',{expectedVersion:task.version+1})).status).toBe(201);
    expect((await post('waiter','/service/ready-items/'+task.id+'/serve',{expectedVersion:task.version+2})).status).toBe(201);
    const version=Number(sql("SELECT version FROM dining_sessions WHERE id='"+opened.data.id+"'"));
    const close=await post('manager','/staff/sessions/'+opened.data.id+'/close',{departureConfirmed:true,outcome:'UNPAID_EXCEPTION',reason:'Guest departed',expectedVersion:version});
    expect(close.status).toBe(200);
    const bill=JSON.parse(sql("SELECT json_build_object('id',id,'version',version)::text FROM bills WHERE session_id='"+opened.data.id+"'"));
    await page.goto(base+'/ops/login');
    await page.getByLabel('Email').fill('manager@ramanam.demo');
    await page.getByRole('textbox',{name:'Password'}).fill(process.env.DEMO_STAFF_PASSWORD!);
    await page.getByRole('button',{name:'Sign in'}).click();
    await expect(page).toHaveURL(/\/ops\/owner/);
    await page.goto(base+'/ops/cashier');
    await page.getByRole('button',{name:'Select Table T3 bill'}).click();
    const detailBefore=await (await contexts.manager.get('/api/v1/billing/bills/'+bill.id)).json();
    const before={finalize:await page.getByRole('button',{name:'Finalize bill'}).count(),settlementPanel:await page.getByRole('heading',{name:'Record verified full settlement'}).count(),cash:await page.getByRole('button',{name:'Cash',exact:true}).count(),status:detailBefore.status,hasRevision:Boolean(detailBefore.currentRevisionId),canFinalize:detailBefore.canFinalize,canSettleHistorical:detailBefore.canSettleHistorical};
    await page.screenshot({path:path.join(shots,'historical-unpaid-390.png'),fullPage:true});
    expect(detailBefore.status).toBe('DRAFT');
    expect(detailBefore.currentRevisionId).toBeFalsy();
    const finalized=await post('manager','/billing/bills/'+bill.id+'/finalize',{expectedVersion:bill.version});
    expect(finalized.status).toBe(201);
    const settled=await post('manager','/billing/bills/'+bill.id+'/settle',{billRevisionId:finalized.data.currentRevisionId,method:'CASH',amountMinor:finalized.data.totalMinor,cashTenderMinor:finalized.data.totalMinor,outcome:'CONFIRMED'});
    expect(settled.status).toBe(201);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('tab',{name:/Transactions/}).click();
    await page.getByRole('button',{name:'Select Table T3 bill'}).click();
    const after={settlementForm:await page.getByText('Record payment',{exact:true}).count(),cash:await page.getByRole('button',{name:'Cash',exact:true}).count()};
    await page.screenshot({path:path.join(shots,'historical-finalized-390.png'),fullPage:true});
    const detail=await (await contexts.manager.get('/api/v1/billing/bills/'+bill.id)).json();
    writeEvidence(path.join(shots,'../historical-ui.json'),JSON.stringify({before,after,settlementStatus:settled.status,sessionStatus:detail.sessionStatus,billStatus:detail.status,canFinalize:detail.canFinalize,canSettle:detail.canSettle,canSettleHistorical:detail.canSettleHistorical},null,2));
  } finally {
    await context.close(); await api.dispose(); for (const ctx of Object.values(contexts)) await ctx.dispose();
  }
});
