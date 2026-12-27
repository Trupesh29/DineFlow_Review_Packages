# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3g\billing-live.spec.ts >> @burst while events keep coming the screens follow, ask little, and a payment goes through at once
- Location: tests\e2e\m3g\billing-live.spec.ts:78:1

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator:  getByText(/^Collected \(/).locator('..')
Expected: "Collected (1)₹168.00"
Received: "Collected (0)₹0.00"
Timeout:  3000ms

Call log:
  - Expect "toHaveText" getByText(/^Collected \(/).locator('..') with timeout 3000ms
  - waiting for getByText(/^Collected \(/).locator('..')
    10 × locator resolved to <section class="rounded-xl border p-6 ">…</section>
       - unexpected value "Collected (0)₹0.00"

```

```yaml
- paragraph: Collected (0)
- paragraph: ₹0.00
```

# Test source

```ts
  31  |   return visit;
  32  | }
  33  | 
  34  | /** One paid visit made through the application, and `n` copies of it with older times. */
  35  | async function paidVisits(n: number) {
  36  |   const cashier = await signIn('cashier');
  37  |   const visit = await eaten(await signIn('waiter'), 'T1');
  38  |   const bill = () => sql(`SELECT b.id || '|' || b.version || '|' || b.total_minor || '|' || coalesce(b.current_revision_id, '') || '|' || s.version FROM bills b JOIN dining_sessions s ON s.id = b.session_id WHERE s.id = '${visit}'`).split('|');
  39  |   expect((await call(cashier, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: Number(bill()[4]) })).status).toBeLessThan(300);
  40  |   expect((await call(cashier, `/billing/bills/${bill()[0]}/finalize`, { expectedVersion: Number(bill()[1]) })).status).toBeLessThan(300);
  41  |   expect((await call(cashier, `/billing/bills/${bill()[0]}/settle`, { billRevisionId: bill()[3], method: 'UPI_EXTERNAL', amountMinor: bill()[2] })).status).toBe(201);
  42  |   const copy = (table: string, where: string, set: string) => `INSERT INTO ${table} SELECT (jsonb_populate_record(NULL::${table}, to_jsonb(r) || ${set})).* FROM ${table} r CROSS JOIN x WHERE ${where};`;
  43  |   const id = bill()[0];
  44  |   prepare(`SET session_replication_role = replica; CREATE TEMP TABLE x AS SELECT g, gen_random_uuid() s, gen_random_uuid() b, gen_random_uuid() p FROM generate_series(1, ${n}) g;
  45  |     ${copy('dining_sessions', `r.id = '${visit}'`, `jsonb_build_object('id', x.s, 'status', 'CLOSED')`)} ${copy('payments', `r.bill_id = '${id}'`, `jsonb_build_object('id', x.p, 'bill_id', x.b)`)}
  46  |     ${copy('receipts', `r.bill_id = '${id}'`, `jsonb_build_object('id', gen_random_uuid(), 'bill_id', x.b, 'payment_id', x.p, 'receipt_number', 'OLD-' || lpad(x.g::text, 4, '0'))`)}
  47  |     ${copy('bills', `r.id = '${id}'`, `jsonb_build_object('id', x.b, 'session_id', x.s, 'current_revision_id', NULL, 'updated_at', now() - x.g * interval '1 minute')`)}`);
  48  |   return Number(bill()[2]);
  49  | }
  50  | 
  51  | test('@history every settled bill can be reached, and the money at the top is about all of them', async ({ browser }) => {
  52  |   test.setTimeout(120_000);
  53  |   const total = await paidVisits(130);
  54  |   const page = await newPage(browser);
  55  |   await login(page, 'cashier');
  56  |   await expect(collected(page)).toHaveText(`Collected (131)${money(total * 131)}`);
  57  |   await page.getByRole('tab', { name: 'Transactions (131)' }).click();
  58  |   await expect(listed(page)).toHaveCount(50);
  59  |   await expect(page.getByText('50 of 131 settled bills shown, newest first.')).toBeVisible();
  60  |   const older = page.getByRole('button', { name: 'Load older bills' });
  61  |   await older.focus(); // the keyboard is enough
  62  |   await page.keyboard.press('Enter');
  63  |   await expect(listed(page)).toHaveCount(100);
  64  |   await older.click();
  65  |   await expect(listed(page)).toHaveCount(131);
  66  |   await expect(older).toHaveCount(0);
  67  |   await expect(page.getByText('131 of 131 settled bills shown, newest first.')).toBeVisible();
  68  |   await listed(page).last().click();
  69  |   await expect(page.getByText('OLD-0130').last()).toBeVisible();
  70  |   await expect(collected(page)).toHaveText(`Collected (131)${money(total * 131)}`);
  71  |   for (const width of [320, 390, 768]) {
  72  |     await page.setViewportSize({ width, height: 800 });
  73  |     expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width} px`).toBeLessThanOrEqual(0);
  74  |   }
  75  |   expectNoProblems();
  76  | });
  77  | 
  78  | test('@burst while events keep coming the screens follow, ask little, and a payment goes through at once', async ({ browser }) => {
  79  |   test.setTimeout(120_000);
  80  |   const waiter = await signIn('waiter');
  81  |   const a = await openVisit(waiter, 'T2');
  82  |   const b = await eaten(waiter, 'T3');
  83  |   await beginCheckout(b);
  84  |   const [cashier, manager, kitchen] = [await newPage(browser), await newPage(browser), await newPage(browser)];
  85  |   await login(cashier, 'cashier');
  86  |   await login(manager, 'manager');
  87  |   await login(kitchen, 'kitchen');
  88  |   for (const page of [cashier, manager]) await expect(listed(page)).toHaveCount(2);
  89  |   await listed(cashier).filter({ hasText: 'Table T3' }).click();
  90  |   await cashier.getByRole('button', { name: /Finalize/ }).first().click();
  91  |   await expect(cashier.getByRole('button', { name: 'Review cash settlement' })).toBeVisible();
  92  |   const asked: Record<string, number> = {};
  93  |   const open: Record<string, number> = {};
  94  |   const most: Record<string, number> = {};
  95  |   for (const [name, page] of [['cashier', cashier], ['manager', manager], ['kitchen', kitchen]] as const) {
  96  |     // The server is far away: every answer takes 300 ms longer.
  97  |     await page.route(/\/api\/v1\/(billing\/bills|kitchen)/, async (route) => {
  98  |       if (route.request().method() !== 'GET') return route.continue();
  99  |       const key = `${name} ${new URL(route.request().url()).pathname.replace(/[0-9a-f-]{36}/, ':id')}`;
  100 |       asked[key] = (asked[key] ?? 0) + 1;
  101 |       open[key] = (open[key] ?? 0) + 1;
  102 |       most[key] = Math.max(most[key] ?? 0, open[key]);
  103 |       const response = await route.fetch();
  104 |       await new Promise((r) => setTimeout(r, 300));
  105 |       open[key] -= 1;
  106 |       await route.fulfill({ response });
  107 |     });
  108 |   }
  109 |   const row = listed(cashier).filter({ hasText: 'Table T2' });
  110 |   const seen = new Set<string>();
  111 |   const from = Date.now();
  112 |   let paidAfter = 0;
  113 |   let until = 0;
  114 |   await Promise.all([
  115 |     (async () => {
  116 |       for (let i = 0; i < 60; i++) {
  117 |         expect((await order(waiter, a)).status).toBe(201);
  118 |         if (i % 5 === 4) seen.add(await row.innerText());
  119 |       }
  120 |       until = Date.now();
  121 |     })(),
  122 |     (async () => {
  123 |       await cashier.waitForTimeout(300);
  124 |       await cashier.getByLabel(/tender/i).fill('200');
  125 |       await cashier.getByRole('button', { name: 'Review cash settlement' }).click();
  126 |       const pressed = Date.now();
  127 |       await cashier.getByRole('button', { name: 'Confirm & issue receipt' }).click();
  128 |       await expect(cashier.getByText(/^Payment recorded \(Cash · ₹168\.00\)\. Receipt RCP-\S+ issued\.$/)).toBeVisible();
  129 |       paidAfter = Date.now() - pressed;
  130 |       await expect(collected(cashier)).toHaveText('Collected (1)₹168.00');
> 131 |       await expect(collected(manager)).toHaveText('Collected (1)₹168.00', { timeout: 3_000 });
      |                                        ^ Error: expect(locator).toHaveText(expected) failed
  132 |       expect(until, 'orders were still coming in').toBe(0);
  133 |     })(),
  134 |   ]);
  135 |   const lasted = Date.now() - from;
  136 |   expect(paidAfter, 'the payment did not wait behind the reloads').toBeLessThan(2_000);
  137 |   expect(sql(`SELECT string_agg(status || ' ' || method || ' ' || amount_minor || ' ' || change_minor, ',') FROM payments`)).toBe('EFFECTIVE CASH 16800 3200');
  138 |   expect(sql(`SELECT count(*) FROM receipts`)).toBe('1');
  139 |   expect(seen.size, 'the amount moved while orders kept coming').toBeGreaterThan(3);
  140 |   const total = sql(`SELECT total_minor FROM bills WHERE session_id = '${a}'`);
  141 |   for (const page of [cashier, manager]) await expect(listed(page).filter({ hasText: 'Table T2' })).toContainText(money(Number(total)), { timeout: 2_000 });
  142 |   await cashier.getByRole('tab', { name: 'Transactions (1)' }).click();
  143 |   await expect(listed(cashier)).toHaveCount(1);
  144 |   await expect(kitchen.getByText(/\(60\)/).first()).toBeVisible({ timeout: 2_000 });
  145 |   record('burst', { lasted, paidAfter, asked, most, shown: seen.size });
  146 |   for (const [key, n] of Object.entries(asked)) expect(n, key).toBeLessThanOrEqual(Math.ceil(lasted / 300) + 3);
  147 |   // The cashier's own actions reload at once, whatever is under way.
  148 |   for (const [key, n] of Object.entries(most)) expect(n, key).toBeLessThanOrEqual(key.startsWith('cashier') ? 5 : 2);
  149 |   expectNoProblems();
  150 | });
  151 | 
  152 | test('@legacy the list for pages opened before the update is complete up to 200 settled bills, and then asks for a reload', async ({ browser }) => {
  153 |   test.setTimeout(120_000);
  154 |   const total = await paidVisits(200);
  155 |   const page = await newPage(browser);
  156 |   await login(page, 'cashier');
  157 |   await expect(collected(page)).toHaveText(`Collected (201)${money(total * 201)}`);
  158 |   const ask = () =>
  159 |     page.evaluate(async () => {
  160 |       const res = await fetch('/api/v1/billing/bills', { credentials: 'include' });
  161 |       const body = (await res.json()) as { bills?: Array<{ status: string }>; summary?: { collectedAmountMinor: string }; error?: { code: string } };
  162 |       return [res.status, body.bills?.filter((b) => b.status === 'SETTLED').length, body.summary?.collectedAmountMinor, body.error?.code];
  163 |     });
  164 |   expect(await ask()).toEqual([409, undefined, undefined, 'PAGE_RELOAD_REQUIRED']);
  165 |   prepare(`SET session_replication_role = replica; CREATE TEMP TABLE y AS SELECT r.payment_id p, r.bill_id b, b.session_id s FROM receipts r JOIN bills b ON b.id = r.bill_id WHERE receipt_number = 'OLD-0200';
  166 |     DELETE FROM receipts WHERE bill_id IN (SELECT b FROM y); DELETE FROM payments WHERE id IN (SELECT p FROM y); DELETE FROM bills WHERE id IN (SELECT b FROM y); DELETE FROM dining_sessions WHERE id IN (SELECT s FROM y);`);
  167 |   expect(await ask()).toEqual([200, 200, String(total * 200), undefined]);
  168 |   // The new page goes on as before.
  169 |   await page.reload();
  170 |   await page.getByRole('tab', { name: /^Transactions/ }).click();
  171 |   await expect(listed(page)).toHaveCount(50);
  172 |   expectNoProblems();
  173 | });
  174 | 
  175 | /** Another program holds the visit for `seconds`. */
  176 | function hold(visit: string, seconds: number) {
  177 |   const child = spawn('docker', ['exec', process.env.M3B_DB_CONTAINER!, 'psql', '-X', '-q', '-U', 'dineflow', '-d', process.env.VERIFY_DB_NAME!, '-c', `BEGIN; SELECT 1 FROM dining_sessions WHERE id = '${visit}' FOR UPDATE; SELECT pg_sleep(${seconds}); ROLLBACK;`]);
  178 |   const ended = new Promise<void>((done) => child.on('exit', () => done()));
  179 |   return { ended, taken: () => expect.poll(() => sql(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND query LIKE '%pg_sleep%' AND wait_event = 'PgSleep'`)).toBe('1') };
  180 | }
  181 | 
  182 | test('@busy phone and POS during a held visit: a clear message, nothing lost, and one order after checking', async ({ browser }) => {
  183 |   test.setTimeout(120_000);
  184 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  185 |   const phone = await phoneAt(browser, 'T2');
  186 |   const pos = await newPage(browser);
  187 |   await login(pos);
  188 |   await putInCart(phone, 'Rasam');
  189 |   await openCart(phone);
  190 |   await openPos(pos, visit);
  191 |   await add(pos, 'Rasam');
  192 |   await expect(confirm(pos)).toBeEnabled();
  193 |   await expect(submitOrder(phone)).toBeEnabled();
  194 |   const held = hold(visit, 6);
  195 |   await held.taken();
  196 |   await Promise.all([submitOrder(phone).click(), confirm(pos).click()]);
  197 |   const count = () => sql(`SELECT count(*) FROM orders WHERE session_id = '${visit}'`);
  198 |   for (const page of [phone, pos]) await expect(page.getByRole('button', { name: 'Check earlier order' })).toBeVisible({ timeout: 8_000 });
  199 |   expect(count()).toBe('0');
  200 |   await held.ended;
  201 |   for (const page of [phone, pos]) await page.getByRole('button', { name: 'Check earlier order' }).click();
  202 |   await expect(submitOrder(phone)).toBeEnabled();
  203 |   await submitOrder(phone).click();
  204 |   await expect(confirm(pos)).toBeEnabled();
  205 |   await confirm(pos).click();
  206 |   await expect.poll(count).toBe('2');
  207 |   expect(watched.problems.filter((p) => !/^503 .*(guest\/orders|pos-orders)/.test(p)), 'only the two refusals').toEqual([]);
  208 |   expect(watched.problems).toHaveLength(2);
  209 | });
  210 | 
```