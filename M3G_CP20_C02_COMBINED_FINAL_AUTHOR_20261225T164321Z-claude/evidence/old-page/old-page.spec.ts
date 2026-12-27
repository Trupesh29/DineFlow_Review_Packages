import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { login, newPage, picture, sql } from '../m3f/support.ts';
// Evidence only, not part of the candidate: the page of the version before, with the new server.
test('@oldpage the old page is right up to 200 settled bills and asks for a reload above', async ({ browser }) => {
  test.setTimeout(90_000);
  const prepare = (n: number) => execFileSync('docker', ['exec', process.env.M3B_DB_CONTAINER!, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', process.env.VERIFY_DB_NAME!, '-1', '-c', `SET session_replication_role = replica;
    WITH x AS (SELECT gen_random_uuid()::text s, gen_random_uuid()::text b FROM generate_series(1, ${n})), t AS (SELECT t.id, t.restaurant_id, (SELECT id FROM users WHERE login = 'waiter@ramanam.demo') u FROM restaurant_tables t WHERE table_number = 'T1'),
    s AS (INSERT INTO dining_sessions (id, restaurant_id, table_id, guest_count, status, cgst_bps_snapshot, sgst_bps_snapshot, tax_policy_label, opened_by_user_id, updated_at) SELECT x.s, t.restaurant_id, t.id, 2, 'CLOSED', 250, 250, 'DEMO', t.u, now() FROM x, t)
    INSERT INTO bills (id, restaurant_id, session_id, status, subtotal_minor, cgst_minor, sgst_minor, total_minor, updated_at) SELECT x.b, t.restaurant_id, x.s, 'SETTLED', 10000, 250, 250, 10500, now() FROM x, t;`]);
  prepare(200);
  const page = await newPage(browser);
  await login(page, 'cashier');
  await page.getByRole('tab', { name: 'Transactions (200)' }).click();
  await expect(page.getByRole('button', { name: /^Select Table/ })).toHaveCount(200);
  prepare(1);
  await page.getByRole('button', { name: 'Refresh billing data' }).click();
  await expect(page.getByText('There are more bills now than this page can show. Please reload the page.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Select Table/ })).toHaveCount(0);
  await picture(page, 'old-page');
  expect(sql(`SELECT count(*) FROM bills WHERE status = 'SETTLED'`)).toBe('201');
});
