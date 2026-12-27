/** C5-LEG-06. Copied into the isolated workspace only. OLD_GUEST is the guest build of d4c46dd; the server and the site are the candidate. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const env = (n: string) => process.env[n]!;
const BASE = env('BASE_URL');
const sql = (q: string) => execFileSync('docker', ['exec', env('M3B_DB_CONTAINER'), 'psql', '-X', '-q', '-A', '-t', '-U', 'dineflow', '-d', env('VERIFY_DB_NAME'), '-c', q], { encoding: 'utf8' }).trim();
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

test('@stale a page of the previous version repeats an unanswered first order: told to reload, nothing sent, cart kept', async ({ browser }) => {
  const login = await fetch(`${BASE}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: env('DEMO_STAFF_PASSWORD') }) });
  const cookies = login.headers.getSetCookie().map((c) => c.split(';')[0]!);
  const [id, qr] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number='T5'`).split('|');
  const opened = await fetch(`${BASE}/api/v1/staff/sessions`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) }, body: JSON.stringify({ tableId: id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login='waiter@ramanam.demo'`) }) });
  const visit = ((await opened.json()) as { id: string }).id;

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const problems: string[] = [];
  context.on('weberror', (e) => problems.push(e.error().message));
  context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  const page = await context.newPage();
  let old = 0;
  const previousVersion = async (route: import('@playwright/test').Route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith('/api/') || pathname.startsWith('/socket.io/')) return route.fallback();
    let file = path.join(env('OLD_GUEST'), pathname);
    if (!path.extname(file) || !existsSync(file)) file = path.join(env('OLD_GUEST'), 'index.html');
    old += 1;
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[path.extname(file)] ?? 'application/octet-stream' });
  };
  await page.route('**/*', previousVersion);
  await page.goto(`${BASE}/guest/table/${qr}`);
  await page.getByPlaceholder(/Search/).first().fill('Rasam');
  await page.getByRole('button', { name: 'Customize and add Rasam', exact: true }).click();
  await page.getByRole('button', { name: /Add to order/ }).click();
  // The old page once sent its first order and never saw an answer; the request had not arrived.
  await page.evaluate(async ({ qrId, observedSessionId }) => {
    const res = await fetch('/api/v1/guest/sessions/bootstrap', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ qrId, observedSessionId }) });
    const { csrfToken } = (await res.json()) as { csrfToken: string };
    const scope = `${qrId}::${observedSessionId}`;
    const cart = (JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')!) as { state: { cartsByScope: Record<string, Array<Record<string, unknown>>> } }).state.cartsByScope[scope]!;
    const items = cart.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, modifierOptionIds: l.modifierOptionIds, quantity: l.quantity, instructions: l.instructions, expectedPricingVersion: l.pricingVersion }));
    localStorage.setItem(`dineflow-guest-submission-v1:${scope}`, JSON.stringify({ state: 'UNKNOWN', kind: 'INITIAL', sessionId: observedSessionId, key: 'old-key', bootstrapCsrf: csrfToken, payload: JSON.stringify(items), lines: cart.map((l) => ({ lineKey: l.lineKey, name: 'Rasam', quantity: 1 })) }));
  }, { qrId: qr!, observedSessionId: visit });
  await page.reload();
  expect(old, 'served by the previous build').toBeGreaterThan(3);
  await page.getByRole('button', { name: /View cart/ }).click();
  const sent = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial'));
  await page.getByRole('button', { name: /Submit order/ }).click();
  expect((await sent).status()).toBe(410);
  await expect(page.getByText(/Please reload this page and press Start Ordering/)).toBeVisible();
  await page.screenshot({ path: path.join(env('M3B_REPORT_DIR'), 'old-page.png'), fullPage: true });
  const rows = () => sql(`SELECT (SELECT count(*) FROM orders) || ' ' || (SELECT count(*) FROM guest_credentials)`);
  expect(rows()).toBe('0 0');

  // The guest does as told: the reload brings the new version.
  await page.unroute('**/*', previousVersion);
  const posts: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && posts.push(new URL(r.url()).pathname.replace('/api/v1', '')));
  await page.reload();
  await page.getByRole('button', { name: /View cart/ }).click();
  await expect(page.getByRole('button', { name: /Submit order/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Check earlier order' }).click();
  await expect(page.getByText(/was not received/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Ordering' }).click();
  await page.getByRole('button', { name: /Submit order · ₹168\.00/ }).click();
  await expect(page.getByText('PENDING').first()).toBeVisible();
  expect(posts.filter((p) => p !== '/guest/orders/quote')).toEqual(['/guest/orders/initial/reconcile', '/guest/sessions/bootstrap', '/guest/sessions/claim', '/guest/orders']);
  expect(rows()).toBe('1 1');
  expect(problems).toEqual([]);
});
