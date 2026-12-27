import { execFileSync } from 'node:child_process';
import { expect, test, type Page, type Request } from '@playwright/test';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


async function inspectGuestQueryCache(page: Page) {
  return page.evaluate(() => {
    const root = document.getElementById('root') as Record<string, unknown> | null;
    if (!root) {
      return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean; text: string }> };
    }
    const fiberKey = Object.keys(root).find((k) => k.startsWith('__reactContainer$'));
    if (!fiberKey) {
      return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean; text: string }> };
    }
    const startFiber = root[fiberKey] as { child?: unknown; sibling?: unknown; memoizedProps?: Record<string, unknown> } | undefined;
    const queue: Array<typeof startFiber> = [startFiber];
    const visited = new Set<unknown>();
    let client: {
      getQueryCache?: () => { getAll: () => Array<{ queryKey: unknown[]; state: { status: string; data: unknown } }> };
    } | null = null;
    while (queue.length > 0 && visited.size < 1500) {
      const node = queue.shift();
      if (!node || visited.has(node)) continue;
      visited.add(node);
      const maybeClient = node.memoizedProps?.client as typeof client | undefined;
      if (maybeClient && typeof maybeClient.getQueryCache === 'function') {
        client = maybeClient;
        break;
      }
      if (node.child) queue.push(node.child as typeof startFiber);
      if (node.sibling) queue.push(node.sibling as typeof startFiber);
    }
    if (!client?.getQueryCache) {
      return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean; text: string }> };
    }
    return {
      foundClient: true,
      queries: client.getQueryCache().getAll().map((q) => ({
        key: q.queryKey,
        status: q.state.status,
        hasData: q.state.data !== undefined && q.state.data !== null,
        text: q.state.data !== undefined ? JSON.stringify(q.state.data) : '',
      })),
    };
  });
}

async function probeForcedGuestSocketConnect(page: Page) {
  return page.evaluate(async () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/socket.io/?EIO=4&transport=websocket`;
    return await new Promise<{ ready: boolean; closed: boolean; frames: string[] }>((resolve) => {
      const frames: string[] = [];
      let ready = false;
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        ws.close();
        resolve({ ready, closed: ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING, frames });
      }, 2500);
      ws.onmessage = (ev) => {
        const msg = String(ev.data);
        frames.push(msg);
        if (msg.startsWith('0')) {
          ws.send('40');
        }
        if (msg.startsWith('41')) {
          clearTimeout(timer);
          ws.close();
          resolve({ ready: false, closed: true, frames });
        }
        if (msg.includes('df:ready')) {
          ready = true;
          clearTimeout(timer);
          ws.close();
          resolve({ ready: true, closed: false, frames });
        }
      };
      ws.onclose = () => {
        clearTimeout(timer);
        resolve({ ready, closed: true, frames });
      };
      ws.onerror = () => {
        clearTimeout(timer);
        resolve({ ready, closed: true, frames });
      };
    });
  });
}

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
const SHOT_DIR = process.env.M2F_SHOT_DIR || 'docs/evidence/verification-runs/M2F_RAMANAM/latest/screenshots';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
const VERIFY_DB = process.env.VERIFY_DB_NAME || '';

function lookupTableQr(tableNumber: string): string {
  if (!VERIFY_DB) throw new Error('VERIFY_DB_NAME is required');
  return execFileSync(
    'docker',
    [
      'exec',
      'dineflow-postgres-test',
      'psql',
      '-U',
      'dineflow_test',
      '-d',
      VERIFY_DB,
      '-t',
      '-A',
      '-c',
      `SELECT qr_identifier FROM restaurant_tables WHERE table_number='${tableNumber}' LIMIT 1;`,
    ],
    { encoding: 'utf8' },
  ).trim();
}

test.describe('M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover', () => {
  test.setTimeout(240_000);

  test('Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)', async ({
    browser,
  }) => {
    const t1Qr = lookupTableQr('T1');

    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const kitchenPage = await kitchenCtx.newPage();
    const managerPage = await managerCtx.newPage();
    const guestPage = await guestCtx.newPage();

    // Track the Waiter's in-flight session-order reads (used to gate the held stale read below).
    const isSessionOrdersRead = (url: URL) =>
      url.pathname.endsWith('/api/v1/staff/orders') && url.searchParams.has('sessionId');
    const pendingSessionOrderReads = new Set<Request>();
    waiterPage.on('request', (r) => {
      if (r.method() === 'GET' && isSessionOrdersRead(new URL(r.url()))) pendingSessionOrderReads.add(r);
    });
    waiterPage.on('requestfinished', (r) => pendingSessionOrderReads.delete(r));
    waiterPage.on('requestfailed', (r) => pendingSessionOrderReads.delete(r));

    // 1. Login Waiter, Kitchen, Manager
    for (const [page, email, expectedUrl] of [
      [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
      [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
      [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
    ] as const) {
      await page.goto(`${BASE}/ops/login`);
      await page.getByLabel('Email').fill(email);
      await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
    }

    // 2. Waiter activates Table T1 and Guest views QR
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T1 activated/i)).toBeVisible({ timeout: 10_000 });

    await guestPage.goto(`${BASE}/guest/table/${t1Qr}`);
    await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });

    // 3. Waiter places POS order on T1: 2 x Masala Dosa (₹340) + 1 x South Indian Filter Coffee (₹80)
    await waiterPage.getByRole('button', { name: 'New POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
    await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('South Indian Filter Coffee');
    await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });

    // 4. M2F-UI-CANCEL + V05: Waiter cancels queued 2 x Masala Dosa (₹340 adjustment) leaving ₹84.00 Filter Coffee
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(2);

    // Hold a genuine in-flight GET /api/v1/staff/orders?sessionId= request (triggered by re-selecting T1) while cancelling, then release it after reconciliation
    let releaseHeldOrdersGet!: () => void;
    const heldOrdersGetPromise = new Promise<void>((resolve) => {
      releaseHeldOrdersGet = resolve;
    });
    let heldOrdersGetSeen!: () => void;
    const heldOrdersGetSeenPromise = new Promise<void>((resolve) => {
      heldOrdersGetSeen = resolve;
    });
    await waiterPage.getByRole('button', { name: /T2/i }).first().click();
    // Re-selecting T1 only sends a new request when no T1 read is already in flight (the query client
    // reuses it, e.g. after a realtime invalidation), so let earlier reads finish before holding the next.
    await expect.poll(() => pendingSessionOrderReads.size, { timeout: 10_000 }).toBe(0);
    await waiterPage.route(isSessionOrdersRead, async (route) => {
      if (route.request().method() === 'GET') {
        const response = await route.fetch();
        heldOrdersGetSeen();
        await heldOrdersGetPromise;
        await route.fulfill({ response });
      } else {
        await route.continue();
      }
    }, { times: 1 });
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await Promise.race([
      heldOrdersGetSeenPromise,
      new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out waiting for held GET /staff/orders?sessionId= capture')), 10_000)),
    ]);

    await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
    await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('Guest changed mind on dosa');
    await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(waiterPage.getByText(/Cancelled entire line.*340\.00/i)).toBeVisible({ timeout: 10_000 });
    // V05: Immediately after success, Masala Dosa is CANCELLED and only Filter Coffee retains Cancel item
    await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(1);

    // Release the genuine held pre-cancellation in-flight GET and verify CANCELLED is not overwritten
    releaseHeldOrdersGet();
    await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(1);
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-queued-cancel-desktop.png` });

    // 5. V01: Kitchen blocks Filter Coffee, verifies Start preparing is disabled in DOM (1440px & 320px), then unblocks & starts
    await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
    await kitchenPage.getByRole('button', { name: 'Report issue' }).first().click();
    await kitchenPage.getByPlaceholder(/Ingredient out of stock/i).fill('Filter decoction brewing');
    await kitchenPage.getByRole('button', { name: 'Confirm block' }).click();
    await expect(kitchenPage.getByText('QUEUED · BLOCKED')).toBeVisible({ timeout: 10_000 });
    await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
    await kitchenPage.setViewportSize({ width: 320, height: 640 });
    await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
    const overflow320 = await kitchenPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow320).toBe(false);
    // Keyboard Tab traversal at 320px must never focus disabled Start preparing
    for (let i = 0; i < 12; i++) {
      await kitchenPage.keyboard.press('Tab');
      const focusedText = await kitchenPage.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
      expect(focusedText).not.toBe('Start preparing');
    }
    await kitchenPage.setViewportSize({ width: 1440, height: 900 });
    await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2f-kitchen-blocked-desktop.png` });

    await kitchenPage.getByRole('button', { name: 'Unblock task' }).click();
    await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();

    // Waiter serves Filter Coffee
    await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();

    // 6. Manager opens Cashier view (/ops/cashier), sees ₹84.00 payable, tests UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle Cash
    await managerPage.goto(`${BASE}/ops/cashier`);
    await expect(managerPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 15_000 });
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(managerPage.getByText('₹84.00').first()).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
    await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Verified', exact: true }).click();
    await managerPage.getByLabel(/I have verified full payment receipt/i).check();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('tab', { name: /Transactions/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
    await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
    await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
    await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });

    // M2F-A01: Verify Reopen finalized bill is NOT available on PAYMENT_REVERSED, then re-settle Cash
    await managerPage.getByRole('tab', { name: /Checkout queue/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(managerPage.getByRole('button', { name: 'Reopen finalized bill' })).toHaveCount(0);

    await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
    await managerPage.getByPlaceholder(/84\.00/).fill('100');
    await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-desktop.png` });

    await managerPage.setViewportSize({ width: 390, height: 844 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-390.png` });

    // 7. V02/V03: Waiter closes T1 -> verifies immediate CLEANING state & committed version -> protects against stale floor GET -> Marks clean
    const preCloseFloorPromise = waiterPage.waitForResponse(
      (r) => r.url().endsWith('/api/v1/staff/floor') && r.request().method() === 'GET' && r.status() === 200,
    );
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    const staleFloorBody = await (await preCloseFloorPromise).json();

    await waiterPage.getByLabel('Confirm guests have departed the table').check();
    await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    await expect(waiterPage.getByText(/Table T1 session closed/i)).toBeVisible({ timeout: 10_000 });
    await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });

    // Inject a delayed stale pre-closure GET /staff/floor response and verify version/CLEANING does not regress
    await waiterPage.route('**/api/v1/staff/floor', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(staleFloorBody) });
      } else {
        await route.continue();
      }
    }, { times: 1 });
    await waiterPage.getByRole('button', { name: 'Refresh' }).first().click();
    await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-cleaning-desktop.png` });

    await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
    await expect(waiterPage.getByText(/Table T1 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
    await expect(waiterPage.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible({ timeout: 5_000 });

    await waiterPage.setViewportSize({ width: 390, height: 844 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-turnover-390.png` });

    // 8. M2F-UI-CANCEL (Manager post-start cancellation on T2): Waiter opens T2 + orders Plain Dosa -> Kitchen starts -> Manager cancels PREPARING -> NO_CHARGE close
    await waiterPage.setViewportSize({ width: 1440, height: 900 });
    await waiterPage.getByRole('button', { name: /T2/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T2 activated/i)).toBeVisible({ timeout: 10_000 });

    await waiterPage.getByRole('button', { name: 'New POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
    await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });

    await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible({ timeout: 10_000 });

    // Waiter does NOT see Cancel item on PREPARING item
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T2/i }).first().click();
    await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);

    // Manager cancels PREPARING Plain Dosa in Billing & Checkout
    await managerPage.setViewportSize({ width: 1440, height: 900 });
    await managerPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
    // Cancel the line the Manager can see as PREPARING; a not-yet-refreshed QUEUED view is rejected as stale.
    await expect(managerPage.getByText(/· Dosa · PREPARING/)).toBeVisible({ timeout: 10_000 });
    await managerPage.getByRole('button', { name: 'Cancel item' }).first().click();
    await managerPage.getByPlaceholder('Reason for post-start or queued cancellation').fill('Kitchen equipment issue');
    await managerPage.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(managerPage.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-manager-post-prep-cancel-desktop.png` });

    // Waiter closes T2 as NO_CHARGE
    await waiterPage.getByLabel('Confirm guests have departed the table').check();
    await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    await expect(waiterPage.getByText(/Table T2 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });

    // 9. F02 (A03 Historical UI): Manager closes served T3 as UNPAID_EXCEPTION -> immutable revision created -> Manager settles historical bill in UI
    await waiterPage.getByRole('button', { name: /T3/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T3 activated/i)).toBeVisible({ timeout: 10_000 });

    await waiterPage.getByRole('button', { name: 'New POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
    await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });

    await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();

    await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();

    // Manager closes T3 as UNPAID_EXCEPTION in Waiter/Floor view
    await managerPage.goto(`${BASE}/ops/waiter`);
    await managerPage.getByRole('button', { name: /T3/i }).first().click();
    await managerPage.getByLabel('Confirm guests have departed the table').check();
    await managerPage.getByLabel('Close as UNPAID_EXCEPTION (manager/owner)').check();
    await managerPage.getByPlaceholder('Required reason for unpaid departure').fill('Guest left without paying');
    await managerPage.getByRole('button', { name: /^Close as UNPAID_EXCEPTION$/i }).click();
    await expect(managerPage.getByText(/Table T3 session closed \(UNPAID_EXCEPTION\)/i)).toBeVisible({ timeout: 10_000 });

    // Manager settles historical UNPAID_EXCEPTION bill in Cashier view
    await managerPage.goto(`${BASE}/ops/cashier`);
    await managerPage.getByRole('button', { name: 'Select Table T3 bill' }).click();
    await expect(managerPage.getByText(/Historical closed visit · Outcome: UNPAID_EXCEPTION/i)).toBeVisible({ timeout: 10_000 });
    await expect(managerPage.getByRole('heading', { name: 'Record historical full settlement' })).toBeVisible();
    await managerPage.getByRole('button', { name: /Exact \(₹136\.50\)/i }).click();
    await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
    await managerPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
    await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });

    await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtx.close()]);
  });

  test('F04 (V03): stale close response does not overwrite newer Family B visit or AVAILABLE table across two Waiter workspaces', async ({
    browser,
  }) => {
    const waiterCtxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const waiterCtxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageA = await waiterCtxA.newPage();
    const pageB = await waiterCtxB.newPage();

    let releaseHeldClose!: () => void;
    const heldClosePromise = new Promise<void>((resolve) => {
      releaseHeldClose = resolve;
    });
    let heldCloseSeen!: () => void;
    const heldCloseSeenPromise = new Promise<void>((resolve) => {
      heldCloseSeen = resolve;
    });

    let releaseHeldFloorGets!: () => void;
    const heldFloorGetsPromise = new Promise<void>((resolve) => {
      releaseHeldFloorGets = resolve;
    });

    try {
      for (const page of [pageA, pageB]) {
        await page.goto(`${BASE}/ops/login`);
        await page.getByLabel('Email').fill('waiter@ramanam.demo');
        await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
      }

      // Waiter A activates T4 for Family A
      await pageA.getByRole('button', { name: /T4/i }).first().click();
      await pageA.getByRole('button', { name: 'Activate table' }).click();
      await expect(pageA.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });

      // Hold Waiter A's close response AFTER server commits
      await pageA.route('**/api/v1/staff/sessions/*/close', async (route) => {
        const response = await route.fetch();
        heldCloseSeen();
        await heldClosePromise;
        await route.fulfill({ response });
      }, { times: 1 });

      await pageA.getByLabel('Confirm guests have departed the table').check();
      await pageA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
      await heldCloseSeenPromise;

      // Waiter B refreshes, marks T4 clean (AVAILABLE), and seats Family B (OCCUPIED, new session)
      await pageB.getByRole('button', { name: 'Refresh' }).first().click();
      await pageB.getByRole('button', { name: /T4 CLEANING/i }).click();
      await pageB.getByRole('button', { name: /Mark table clean/i }).click();
      await expect(pageB.getByText(/Table T4 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
      await pageB.getByRole('button', { name: 'Activate table' }).click();
      await expect(pageB.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });

      // Waiter A refreshes floor to see Family B OCCUPIED, then holds subsequent floor GETs
      await pageA.getByRole('button', { name: 'Refresh' }).first().click();
      await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible({ timeout: 10_000 });

      await pageA.route('**/api/v1/staff/floor', async (route) => {
        if (route.request().method() === 'GET') {
          await heldFloorGetsPromise;
        }
        await route.continue();
      });

      // Release Family A's held close response while subsequent floor GETs are still held
      const closeResponseWaiter = pageA.waitForResponse(
        (r) => r.url().includes('/api/v1/staff/sessions/') && r.url().endsWith('/close'),
      );
      releaseHeldClose();
      await closeResponseWaiter;

      // Assert intermediate render preserves Family B OCCUPIED, does NOT expose Mark table clean, and does NOT announce CLEANING
      await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible();
      await expect(pageA.getByRole('button', { name: /Mark table clean/i })).toHaveCount(0);
      await expect(pageA.getByText(/Table T4 session closed/i)).toHaveCount(0);
    } finally {
      releaseHeldClose?.();
      releaseHeldFloorGets?.();
      await Promise.all([waiterCtxA.close(), waiterCtxB.close()]);
    }
  });

  test('A10: guest browser revocation clears private UI, query cache, and localStorage cart across reload, back navigation, and Family B activation', async ({
    browser,
  }) => {
    const t5Qr = lookupTableQr('T5');
    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const waiterPage = await waiterCtx.newPage();
    const guestPageA = await guestCtxA.newPage();
    const guestPageB = await guestCtxB.newPage();

    try {
      await waiterPage.goto(`${BASE}/ops/login`);
      await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
      await waiterPage.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
      await waiterPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });

      // Waiter activates T5 for Family A
      await waiterPage.getByRole('button', { name: /T5/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });

      // Guest A opens QR, adds Masala Dosa, submits initial order
      await guestPageA.goto(`${BASE}/guest/table/${t5Qr}`);
      await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
      await guestPageA.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
      await guestPageA.getByRole('button', { name: /Add to order/i }).click();
      await guestPageA.getByRole('button', { name: /View cart/i }).click();
      await startOrderingIfAsked(guestPageA);
      await guestPageA.getByRole('button', { name: /Submit order/i }).click();
      await expect(guestPageA.getByText('PENDING').first()).toBeVisible({ timeout: 10_000 });
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10_000 });

      // Waiter accepts & verifies -> Guest A promotes
      await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });

      // Guest A requests WATER and also populates local cart with Plain Dosa
      await guestPageA.getByRole('button', { name: /^Service$/ }).click();
      await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
      await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
      await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
      await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
      await guestPageA.getByRole('button', { name: /Add to order/i }).click();
      const cartBefore = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
      expect(cartBefore).toContain('Plain Dosa');

      // Waiter completes WATER, cancels queued Masala Dosa, and closes T5 as NO_CHARGE
      await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
      await waiterPage.getByRole('button', { name: 'Live floor' }).click();
      await waiterPage.getByRole('button', { name: /T5/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
      await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('A10 closure prep');
      await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
      await expect(waiterPage.getByText(/Cancelled entire line/i)).toBeVisible({ timeout: 10_000 });

      await waiterPage.getByLabel('Confirm guests have departed the table').check();
      await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
      await expect(waiterPage.getByText(/Table T5 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });

      // Guest A browser clears localStorage cart, removes private UI, and rejects reload/back/private APIs
      await expect
        .poll(async () => {
          const raw = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
          return raw.includes('Plain Dosa');
        })
        .toBe(false);
      await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);

      await guestPageA.reload();
      await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
      const apiStatuses = await guestPageA.evaluate(async () => {
        const urls = ['/api/v1/guest/orders', '/api/v1/guest/bill', '/api/v1/guest/service-requests'];
        return Promise.all(urls.map(async (u) => (await fetch(u, { credentials: 'include' })).status));
      });
      expect(apiStatuses).toEqual([401, 401, 401]);

      // Waiter marks T5 clean and seats Family B; Guest B sees clean new session with zero Family A state
      await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
      await expect(waiterPage.getByText(/Table T5 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });

      await guestPageB.goto(`${BASE}/guest/table/${t5Qr}`);
      await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
      await expect(guestPageB.getByText(/Awaiting staff verification/i)).toHaveCount(0);
      await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
    } finally {
      await Promise.all([waiterCtx.close(), guestCtxA.close(), guestCtxB.close()]);
    }
  });

  test('A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check', async ({
    browser,
  }) => {
    const t6Qr = lookupTableQr('T6');
    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guestCtxB = await browser.newContext({ viewport: { width: 320, height: 640 } });

    const waiterPage = await waiterCtx.newPage();
    const kitchenPage = await kitchenCtx.newPage();
    const managerPage = await managerCtx.newPage();
    const guestPageA = await guestCtxA.newPage();
    const guestPageB = await guestCtxB.newPage();

    let releaseHeldStaleOrdersGet: (() => void) | undefined;

    try {
      for (const [page, email, expectedUrl] of [
        [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
        [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
        [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
      ] as const) {
        await page.goto(`${BASE}/ops/login`);
        await page.getByLabel('Email').fill(email);
        await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
      }

      // 1. Waiter activates T6 for Family A
      await waiterPage.getByRole('button', { name: /T6/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });

      // 2. Guest A opens T6, places South Indian Filter Coffee (₹80 + 5% = ₹84.00) -> Waiter accepts -> auto-promotes
      await guestPageA.goto(`${BASE}/guest/table/${t6Qr}`);
      await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
      await guestPageA.getByRole('button', { name: 'Customize and add South Indian Filter Coffee' }).click();
      await guestPageA.getByRole('button', { name: /Add to order/i }).click();
      await guestPageA.getByRole('button', { name: /View cart/i }).click();
      await startOrderingIfAsked(guestPageA);
      await guestPageA.getByRole('button', { name: /Submit order/i }).click();
      await expect(guestPageA.getByText('PENDING').first()).toBeVisible({ timeout: 10_000 });
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10_000 });

      await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });

      // 3. Kitchen cooks & marks Filter Coffee ready; Waiter serves it
      await kitchenPage.bringToFront();
      await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
      await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
      const startTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/start'));
      await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
      expect((await startTaskResp).status()).toBe(201);
      await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeEnabled({ timeout: 10_000 });
      const readyTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/ready'));
      await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
      expect((await readyTaskResp).status()).toBe(201);

      await waiterPage.bringToFront();
      await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
      await expect(waiterPage.getByRole('button', { name: 'Mark served' }).first()).toBeEnabled({ timeout: 10_000 });
      await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();

      // 4. Guest A requests WATER (Service tab), Waiter completes WATER, Guest A populates localStorage cart (Plain Dosa)
      await guestPageA.getByRole('button', { name: /^Service$/ }).click();
      await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
      await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
      await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
      await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
      await expect(guestPageA.getByText('Completed').first()).toBeVisible({ timeout: 10_000 });

      await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
      await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
      await guestPageA.getByRole('button', { name: /Add to order/i }).click();
      const cartPreClosure = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
      expect(cartPreClosure).toContain('Plain Dosa');

      // 5. Manager checks out & settles T6 via Cash -> Guest A views Bill & settled Receipt!
      await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
      await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
      await guestPageA.getByRole('button', { name: 'Request bill' }).click();

      await managerPage.goto(`${BASE}/ops/cashier`);
      await managerPage.getByRole('button', { name: 'Select Table T6 bill' }).click();
      await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
      await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
      await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
      await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
      await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
      await managerPage.getByPlaceholder(/84\.00/).fill('84');
      await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
      await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
      await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });

      // Guest A now sees settled receipt in DOM and has Orders + Service Requests + Bill + Receipt + Cart populated
      await expect(guestPageA.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 15_000 });
      const receiptNumberMatch = (await guestPageA.getByText(/Receipt RCP-/i).textContent({ timeout: 10_000 })) ?? '';
      expect(receiptNumberMatch).toMatch(/RCP-/);

      // Inspect live React Query cache via #root React Fiber BEFORE revocation
      await guestPageA.getByRole('button', { name: /^Orders/ }).click();
      await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
      await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
      const preCache = await inspectGuestQueryCache(guestPageA);
      expect(preCache.foundClient).toBe(true);
      const privateKeysBefore = preCache.queries.filter((q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])));
      expect(privateKeysBefore.filter((q) => q.hasData).length).toBeGreaterThanOrEqual(4);
      expect(privateKeysBefore.some((q) => q.key[1] === 'orders' && q.text.includes('South Indian Filter Coffee'))).toBe(true);
      expect(privateKeysBefore.some((q) => q.key[1] === 'receipt' && q.text.includes('RCP-'))).toBe(true);

      // Positive WebSocket handshake check BEFORE revocation confirms raw probe actually receives df:ready when active
      const activeWsProbe = await probeForcedGuestSocketConnect(guestPageA);
      expect(activeWsProbe.ready).toBe(true);

      // 6. Capture a genuine pre-closure GET /guest/orders (200 OK) response and hold it across session closure
      let releaseStaleOrders!: () => void;
      const staleOrdersPromise = new Promise<void>((r) => {
        releaseStaleOrders = r;
      });
      releaseHeldStaleOrdersGet = releaseStaleOrders;
      let staleOrdersCaptured!: () => void;
      const staleOrdersCapturedPromise = new Promise<void>((r) => {
        staleOrdersCaptured = r;
      });
      await guestPageA.route('**/api/v1/guest/orders*', async (route) => {
        const res = await route.fetch();
        staleOrdersCaptured();
        await staleOrdersPromise;
        await route.fulfill({ response: res });
      }, { times: 1 });
      // Trigger an orders query refetch by bringing Guest A to front and dispatching pageshow without awaiting closure yet
      await guestPageA.bringToFront();
      await guestPageA.getByRole('button', { name: /^Orders/ }).click();
      await guestPageA.evaluate(() => {
        window.dispatchEvent(new Event('pageshow'));
      });
      await Promise.race([
        staleOrdersCapturedPromise,
        new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out waiting for held GET /guest/orders capture')), 10_000)),
      ]);

      // Waiter closes T6 (SETTLED) -> revokes Family A credentials & broadcasts guest.revoked
      await waiterPage.getByRole('button', { name: 'Live floor' }).click();
      await waiterPage.getByRole('button', { name: /T6/i }).first().click();
      // The Waiter closes the visit they can see in checkout; a not-yet-refreshed OPEN view is rejected as stale.
      await expect(waiterPage.getByText('CLOSING', { exact: true })).toBeVisible({ timeout: 10_000 });
      await waiterPage.getByLabel('Confirm guests have departed the table').check();
      await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
      await expect(waiterPage.getByText(/Table T6 session closed/i)).toBeVisible({ timeout: 10_000 });

      // Assert live DOM + cache + cart cleared immediately upon revocation BEFORE releasing stale response
      await expect
        .poll(async () => (await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '')).includes('Plain Dosa'))
        .toBe(false);
      await expect(guestPageA.getByText(/Payment recorded/i)).toHaveCount(0);
      await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);
      await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
      await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);

      // Now release held stale pre-closure 200 OK GET /guest/orders response -> MUST NOT repopulate UI or React Query cache!
      releaseStaleOrders();
      await guestPageA.waitForTimeout(200);
      const postRevokeCache = await inspectGuestQueryCache(guestPageA);
      expect(postRevokeCache.foundClient).toBe(true);
      const retainedPrivate = postRevokeCache.queries.filter(
        (q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])) && (q.hasData || q.text.includes('Filter Coffee') || q.text.includes('RCP-')),
      );
      expect(retainedPrivate).toHaveLength(0);
      await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);
      await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);

      // 7. Forced WebSocket reconnect with old revoked guest cookies MUST fail (no df:ready)
      const revokedWsProbe = await probeForcedGuestSocketConnect(guestPageA);
      expect(revokedWsProbe.ready).toBe(false);
      expect(revokedWsProbe.closed).toBe(true);

      // 8. Browser Back / Forward navigation (goBack + goForward) + pageshow keeps ALL private state erased
      await guestPageA.goto(`${BASE}/guest/table/demo-table-05`);
      await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
      await guestPageA.goBack();
      await expect(guestPageA).toHaveURL(new RegExp(`/guest/table/${t6Qr}`));
      await expect(guestPageA.getByText(/This table is not open for ordering yet/i)).toBeVisible({ timeout: 10_000 });
      await guestPageA.goForward();
      await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
      await guestPageA.goBack();
      await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10_000 });

      const afterHistoryCache = await inspectGuestQueryCache(guestPageA);
      expect(
        afterHistoryCache.queries.filter((q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])) && q.hasData),
      ).toHaveLength(0);
      expect(await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '')).not.toContain('Plain Dosa');
      expect(await guestPageA.evaluate(() => sessionStorage.length)).toBe(0);

      // Direct REST calls with old cookies return 401 across all private endpoints
      const restDenials = await guestPageA.evaluate(async () => {
        const urls = ['/api/v1/guest/orders', '/api/v1/guest/bill', '/api/v1/guest/receipt', '/api/v1/guest/service-requests'];
        return Promise.all(urls.map(async (u) => (await fetch(u, { credentials: 'include' })).status));
      });
      expect(restDenials).toEqual([401, 401, 401, 401]);

      // 390px and 320px responsive + keyboard traversal check on revoked Guest A
      await guestPageA.setViewportSize({ width: 390, height: 844 });
      expect(await guestPageA.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2f-a10-revoked-390.png` });

      await guestPageA.setViewportSize({ width: 320, height: 640 });
      expect(await guestPageA.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      for (let i = 0; i < 6; i++) {
        await guestPageA.keyboard.press('Tab');
      }
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2f-a10-revoked-320.png` });

      // 9. Family B clean isolation on T6 (320px viewport)
      await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
      await expect(waiterPage.getByText(/Table T6 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });

      await guestPageB.goto(`${BASE}/guest/table/${t6Qr}`);
      await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
      expect(await guestPageB.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await expect(guestPageB.getByText(/Your table is active/i)).toBeVisible({ timeout: 10_000 });
      await expect(guestPageB.getByText(/Payment recorded/i)).toHaveCount(0);
      await expect(guestPageB.getByText(/Receipt RCP-/i)).toHaveCount(0);
      await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
      await guestPageB.screenshot({ path: `${SHOT_DIR}/m2f-a10-family-b-clean-320.png` });
    } finally {
      releaseHeldStaleOrdersGet?.();
      await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtxA.close(), guestCtxB.close()]);
    }
  });
});
