/** M3G CP20-C01 (M3G-N-13, M3G-N-14): the bill screen in a real browser, with many old bills and while events keep coming. */
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { call, expectNoProblems, login, newPage, openVisit, record, signIn, sql } from '../m3f/support.ts';

const money = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);
const rasam = () => sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|') as [string, string];
/** Only for the copies below: the helper of the other tests can only read. */
function prepare(script: string) {
  const [container, db] = [process.env.M3B_DB_CONTAINER!, process.env.VERIFY_DB_NAME!];
  if (!/^dineflow_verify_/.test(db)) throw new Error('not a disposable database');
  execFileSync('docker', ['exec', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', db, '-1', '-c', script]);
}
type Staff = Awaited<ReturnType<typeof signIn>>;
const order = (waiter: Staff, visit: string, quantity = 1) =>
  call(waiter, `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: rasam()[0], quantity, expectedPricingVersion: Number(rasam()[1]) }] });
const collected = (page: Page) => page.getByText(/^Collected \(/).locator('..');
const listed = (page: Page) => page.getByRole('button', { name: /^Select Table/ });

/** One paid visit made through the application, and `n` copies of it with older times. */
async function paidVisits(n: number) {
  const [waiter, kitchen, cashier] = [await signIn('waiter'), await signIn('kitchen'), await signIn('cashier')];
  const visit = await openVisit(waiter, 'T1');
  expect((await order(waiter, visit)).status).toBe(201);
  const [task] = sql(`SELECT k.id FROM kitchen_tasks k JOIN order_items i ON i.id = k.order_item_id JOIN orders o ON o.id = i.order_id WHERE o.session_id = '${visit}'`).split('\n');
  const version = () => Number(sql(`SELECT version FROM kitchen_tasks WHERE id = '${task}'`));
  for (const [who, path] of [[kitchen, `/kitchen/tasks/${task}/start`], [kitchen, `/kitchen/tasks/${task}/ready`], [waiter, `/service/ready-items/${task}/serve`]] as const) expect((await call(who, path, { expectedVersion: version() })).status).toBeLessThan(300);
  const bill = () => sql(`SELECT b.id || '|' || b.version || '|' || b.total_minor || '|' || coalesce(b.current_revision_id, '') || '|' || s.version FROM bills b JOIN dining_sessions s ON s.id = b.session_id WHERE s.id = '${visit}'`).split('|');
  expect((await call(cashier, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: Number(bill()[4]) })).status).toBeLessThan(300);
  expect((await call(cashier, `/billing/bills/${bill()[0]}/finalize`, { expectedVersion: Number(bill()[1]) })).status).toBeLessThan(300);
  expect((await call(cashier, `/billing/bills/${bill()[0]}/settle`, { billRevisionId: bill()[3], method: 'UPI_EXTERNAL', amountMinor: bill()[2] })).status).toBe(201);
  const copy = (table: string, where: string, set: string) => `INSERT INTO ${table} SELECT (jsonb_populate_record(NULL::${table}, to_jsonb(r) || ${set})).* FROM ${table} r CROSS JOIN x WHERE ${where};`;
  const id = bill()[0];
  prepare(`SET session_replication_role = replica; CREATE TEMP TABLE x AS SELECT g, gen_random_uuid() s, gen_random_uuid() b, gen_random_uuid() p FROM generate_series(1, ${n}) g;
    ${copy('dining_sessions', `r.id = '${visit}'`, `jsonb_build_object('id', x.s, 'status', 'CLOSED')`)} ${copy('payments', `r.bill_id = '${id}'`, `jsonb_build_object('id', x.p, 'bill_id', x.b)`)}
    ${copy('receipts', `r.bill_id = '${id}'`, `jsonb_build_object('id', gen_random_uuid(), 'bill_id', x.b, 'payment_id', x.p, 'receipt_number', 'OLD-' || lpad(x.g::text, 4, '0'))`)}
    ${copy('bills', `r.id = '${id}'`, `jsonb_build_object('id', x.b, 'session_id', x.s, 'updated_at', now() - x.g * interval '1 minute')`)}`);
  return Number(bill()[2]);
}

test('@history every settled bill can be reached, and the money at the top is about all of them', async ({ browser }) => {
  test.setTimeout(120_000);
  const total = await paidVisits(130);
  const page = await newPage(browser);
  await login(page, 'cashier');
  await expect(collected(page)).toHaveText(`Collected (131)${money(total * 131)}`);
  await page.getByRole('tab', { name: 'Transactions (131)' }).click();
  await expect(listed(page)).toHaveCount(50);
  await expect(page.getByText('50 of 131 settled bills shown, newest first.')).toBeVisible();
  const older = page.getByRole('button', { name: 'Load older bills' });
  await older.focus(); // the keyboard is enough
  await page.keyboard.press('Enter');
  await expect(listed(page)).toHaveCount(100);
  await older.click();
  await expect(listed(page)).toHaveCount(131);
  await expect(older).toHaveCount(0);
  await expect(page.getByText('131 of 131 settled bills shown, newest first.')).toBeVisible();
  await listed(page).last().click();
  await expect(page.getByText('OLD-0130').last()).toBeVisible();
  await expect(collected(page)).toHaveText(`Collected (131)${money(total * 131)}`);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width} px`).toBeLessThanOrEqual(0);
  }
  expectNoProblems();
});

test('@burst while events keep coming the screens follow, ask little, and a payment goes through at once', async ({ browser }) => {
  test.setTimeout(120_000);
  const waiter = await signIn('waiter');
  const [a, b] = [await openVisit(waiter, 'T2'), await openVisit(waiter, 'T3')];
  expect((await order(waiter, b)).status).toBe(201);
  const [cashier, kitchen] = [await newPage(browser), await newPage(browser)];
  await login(cashier, 'cashier');
  await login(kitchen, 'kitchen');
  await expect(listed(cashier)).toHaveCount(2);
  const asked: Record<string, number> = {};
  const open: Record<string, number> = {};
  const most: Record<string, number> = {};
  for (const [name, page] of [['cashier', cashier], ['kitchen', kitchen]] as const) {
    // The server is far away: every answer takes 300 ms longer.
    await page.route(/\/api\/v1\/(billing\/bills|kitchen)/, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const key = `${name} ${new URL(route.request().url()).pathname.replace(/[0-9a-f-]{36}/, ':id')}`;
      asked[key] = (asked[key] ?? 0) + 1;
      open[key] = (open[key] ?? 0) + 1;
      most[key] = Math.max(most[key] ?? 0, open[key]);
      const response = await route.fetch();
      await new Promise((r) => setTimeout(r, 300));
      open[key] -= 1;
      await route.fulfill({ response });
    });
  }
  const row = listed(cashier).filter({ hasText: 'Table T2' });
  const seen = new Set<string>();
  const from = Date.now();
  for (let i = 0; i < 60; i++) {
    expect((await order(waiter, a)).status).toBe(201);
    if (i % 5 === 4) seen.add(await row.innerText());
  }
  const lasted = Date.now() - from;
  expect(seen.size, 'the amount moved while orders kept coming').toBeGreaterThan(3);
  const total = sql(`SELECT total_minor FROM bills WHERE session_id = '${a}'`);
  await expect(row).toContainText(money(Number(total)), { timeout: 2_000 });
  await expect(kitchen.getByText(/\(60\)|\(61\)/).first()).toBeVisible({ timeout: 2_000 });
  record('burst', { lasted, asked, most, shown: seen.size });
  for (const [key, n] of Object.entries(asked)) expect(n, key).toBeLessThanOrEqual(Math.ceil(lasted / 300) + 3);
  for (const [key, n] of Object.entries(most)) expect(n, key).toBeLessThanOrEqual(2);
  expectNoProblems();
});
