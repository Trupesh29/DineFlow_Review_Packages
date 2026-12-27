# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: historical-ui.spec.ts >> Historical unpaid bill action availability
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\historical-ui.spec.ts:5:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "UNPAID_EXCEPTION"
Received: "DRAFT"
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | import { execFileSync, writeFileSync } from 'node:child_process';
  3  | import { writeFileSync as writeEvidence } from 'node:fs';
  4  | import path from 'node:path';
  5  | test('Historical unpaid bill action availability', async ({ browser, playwright }) => {
  6  |   test.setTimeout(240000);
  7  |   const base=process.env.BASE_URL!, shots=process.env.M2F_SHOT_DIR!, db=process.env.VERIFY_DB_NAME!;
  8  |   if (!/^dineflow_verify_m2fr_[a-z0-9_]+$/.test(db)) throw new Error('Owned DB name required');
  9  |   const sql=(s:string) => execFileSync('docker',['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',db,'-t','-A','-v','ON_ERROR_STOP=1','-c',s],{encoding:'utf8'}).trim();
  10 |   const api=await playwright.request.newContext({baseURL:base});
  11 |   const actors:Record<string,{csrf:string}>={};
  12 |   const contexts:Record<string,typeof api>={};
  13 |   async function login(role:string) {
  14 |     const ctx=await playwright.request.newContext({baseURL:base}); contexts[role]=ctx;
  15 |     const r=await ctx.post('/api/v1/auth/login',{data:{login:role+'@ramanam.demo',password:process.env.DEMO_STAFF_PASSWORD}});
  16 |     expect(r.status()).toBe(200); actors[role]={csrf:(await r.json()).csrfToken};
  17 |   }
  18 |   async function post(role:string,url:string,data:unknown) {
  19 |     const r=await contexts[role].post('/api/v1'+url,{data,headers:{'x-csrf-token':actors[role].csrf,'idempotency-key':crypto.randomUUID()}});
  20 |     return {status:r.status(),data:await r.json()};
  21 |   }
  22 |   const context=await browser.newContext({viewport:{width:390,height:844}}), page=await context.newPage();
  23 |   try {
  24 |     for (const role of ['waiter','kitchen','manager']) await login(role);
  25 |     const floor=await (await contexts.waiter.get('/api/v1/staff/floor')).json();
  26 |     const table=floor.tables.find((t:{tableNumber:string}) => t.tableNumber==='T3');
  27 |     const opened=await post('waiter','/staff/sessions',{tableId:table.id,guestCount:2,primaryWaiterId:floor.waiters[0].id});
  28 |     expect(opened.status).toBe(201);
  29 |     const menu=sql("SELECT id FROM menu_items WHERE name='Masala Dosa' AND restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam')");
  30 |     const order=await post('waiter','/staff/sessions/'+opened.data.id+'/pos-orders',{items:[{menuItemId:menu,quantity:1,modifierOptionIds:[]}]});
  31 |     expect(order.status).toBe(201);
  32 |     const task=JSON.parse(sql("SELECT json_build_object('id',k.id,'version',k.version)::text FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='"+opened.data.id+"' LIMIT 1"));
  33 |     expect((await post('kitchen','/kitchen/tasks/'+task.id+'/start',{expectedVersion:task.version})).status).toBe(201);
  34 |     expect((await post('kitchen','/kitchen/tasks/'+task.id+'/ready',{expectedVersion:task.version+1})).status).toBe(201);
  35 |     expect((await post('waiter','/service/ready-items/'+task.id+'/serve',{expectedVersion:task.version+2})).status).toBe(201);
  36 |     const version=Number(sql("SELECT version FROM dining_sessions WHERE id='"+opened.data.id+"'"));
  37 |     const close=await post('manager','/staff/sessions/'+opened.data.id+'/close',{departureConfirmed:true,outcome:'UNPAID_EXCEPTION',reason:'Guest departed',expectedVersion:version});
  38 |     expect(close.status).toBe(200);
  39 |     const bill=JSON.parse(sql("SELECT json_build_object('id',id,'version',version)::text FROM bills WHERE session_id='"+opened.data.id+"'"));
  40 |     await page.goto(base+'/ops/login');
  41 |     await page.getByLabel('Email').fill('manager@ramanam.demo');
  42 |     await page.getByRole('textbox',{name:'Password'}).fill(process.env.DEMO_STAFF_PASSWORD!);
  43 |     await page.getByRole('button',{name:'Sign in'}).click();
  44 |     await expect(page).toHaveURL(/\/ops\/owner/);
  45 |     await page.goto(base+'/ops/cashier');
  46 |     await page.getByRole('button',{name:'Select Table T3 bill'}).click();
  47 |     const detailBefore=await (await contexts.manager.get('/api/v1/billing/bills/'+bill.id)).json();
  48 |     const before={finalize:await page.getByRole('button',{name:'Finalize bill'}).count(),settlementPanel:await page.getByRole('heading',{name:'Record verified full settlement'}).count(),cash:await page.getByRole('button',{name:'Cash',exact:true}).count(),status:detailBefore.status,canSettleHistorical:detailBefore.canSettleHistorical};
  49 |     await page.screenshot({path:path.join(shots,'historical-unpaid-390.png'),fullPage:true});
> 50 |     expect(detailBefore.status).toBe('UNPAID_EXCEPTION');
     |                                 ^ Error: expect(received).toBe(expected) // Object.is equality
  51 |     expect(detailBefore.canSettleHistorical).toBe(true);
  52 |     const settled=await post('manager','/billing/bills/'+bill.id+'/settle',{billRevisionId:detailBefore.currentRevisionId,method:'CASH',amountMinor:detailBefore.totalMinor,cashTenderMinor:detailBefore.totalMinor,outcome:'CONFIRMED'});
  53 |     expect(settled.status).toBe(201);
  54 |     await page.reload();
  55 |     await page.getByRole('button',{name:'Select Table T3 bill'}).click();
  56 |     const after={settlementForm:await page.getByText('Record payment',{exact:true}).count(),cash:await page.getByRole('button',{name:'Cash',exact:true}).count()};
  57 |     await page.screenshot({path:path.join(shots,'historical-finalized-390.png'),fullPage:true});
  58 |     const detail=await (await contexts.manager.get('/api/v1/billing/bills/'+bill.id)).json();
  59 |     writeEvidence(path.join(shots,'../historical-ui.json'),JSON.stringify({before,after,settlementStatus:settled.status,sessionStatus:detail.sessionStatus,billStatus:detail.status,canFinalize:detail.canFinalize,canSettle:detail.canSettle,canSettleHistorical:detail.canSettleHistorical},null,2));
  60 |   } finally {
  61 |     await context.close(); await api.dispose(); for (const ctx of Object.values(contexts)) await ctx.dispose();
  62 |   }
  63 | });
  64 |
```
