import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
const PASSWORD = process.env.DEMO_STAFF_PASSWORD || '';
const SHOT = process.env.M2F_STALE_SHOT || '';
const RESULT = process.env.M2F_STALE_RESULT || '';
const HISTORICAL_SHOT = process.env.M2F_HISTORICAL_SHOT || '';
const HISTORICAL_SETTLED_SHOT = process.env.M2F_HISTORICAL_SETTLED_SHOT || '';
const HISTORICAL_RESULT = process.env.M2F_HISTORICAL_RESULT || '';
const tableNumber = 'T1';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/ops\/(waiter|owner|kitchen)/, { timeout: 15_000 });
}

async function floor(page: import('@playwright/test').Page) {
  const response = await page.context().request.get(`${BASE}/api/v1/staff/floor`);
  expect(response.status()).toBe(200);
  return await response.json() as {
    tables: Array<{
      id: string;
      tableNumber: string;
      version: number;
      operationalStatus: string;
      activeSession: { id: string; version: number } | null;
    }>;
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

test('holds a committed old close response until a newer T1 session is visible', async ({ browser }) => {
  test.setTimeout(180_000);
  if (!PASSWORD || !SHOT || !RESULT) throw new Error('Probe credentials and evidence paths must be supplied by the isolated runner.');
  const waiterAContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const waiterBContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const kitchenContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const managerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const waiterA = await waiterAContext.newPage();
  const waiterB = await waiterBContext.newPage();
  const kitchen = await kitchenContext.newPage();
  const manager = await managerContext.newPage();
  let releaseClose: (() => void) | undefined;
  let nextCloseResponse = deferred<{ status: number; body: Record<string, unknown>; requestBody: unknown }>();
  let releaseFloor: (() => void) | undefined;
  let floorHeldResolve: ((value: { version: number; sessionId: string | null }) => void) | undefined;
  const closeGate = new Promise<void>((resolve) => { releaseClose = resolve; });
  const floorGate = new Promise<void>((resolve) => { releaseFloor = resolve; });
  const floorHeld = new Promise<{ version: number; sessionId: string | null }>((resolve) => { floorHeldResolve = resolve; });
  const result: Record<string, unknown> = { reproduction: 'NOT_REACHED' };

  try {
    await Promise.all([
      login(waiterA, 'waiter@ramanam.demo'),
      login(waiterB, 'waiter@ramanam.demo'),
      login(kitchen, 'kitchen@ramanam.demo'),
      login(manager, 'manager@ramanam.demo'),
    ]);

    // Family A: open a real Ramanam visit, prepare and serve an item, then settle it in Cashier UI.
    await waiterA.getByRole('button', { name: /T1 AVAILABLE/i }).first().click();
    await waiterA.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterA.getByText(/Table T1 activated/i)).toBeVisible();
    await waiterA.getByRole('button', { name: 'New POS order' }).click();
    await waiterA.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
    await waiterA.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiterA.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterA.getByText(/POS order .* sent to kitchen/i)).toBeVisible();

    await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchen.getByRole('button', { name: 'Mark ready' }).first().click();
    await waiterA.getByRole('button', { name: /Serving/i }).first().click();
    await waiterA.getByRole('button', { name: 'Mark served' }).first().click();

    await manager.goto(`${BASE}/ops/cashier`);
    await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await manager.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(manager.getByText(/Checkout started/i)).toBeVisible();
    await manager.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(manager.getByText(/Bill finalized/i)).toBeVisible();
    await manager.getByRole('button', { name: 'Cash', exact: true }).click();
    await manager.getByPlaceholder(/178\.50/).fill('200');
    await manager.getByRole('button', { name: 'Review cash settlement' }).click();
    await manager.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(manager.getByText(/Receipt .* issued/i)).toBeVisible();

    // Save the genuine committed close response but hold it before the waiter browser receives it.
    await waiterA.getByRole('button', { name: 'Live floor' }).click();
    await waiterA.getByRole('button', { name: /T1/i }).first().click();
    await waiterA.getByLabel('Confirm guests have departed the table').check();
    await waiterA.route('**/api/v1/staff/sessions/*/close', async (route) => {
      const response = await route.fetch();
      const body = await response.json() as Record<string, unknown>;
      const responseBody = { status: response.status(), body, requestBody: route.request().postDataJSON() };
      const currentWaiter = nextCloseResponse;
      nextCloseResponse = deferred();
      currentWaiter.resolve(responseBody);
      if (response.status() === 200) {
        await closeGate;
      }
      await route.fulfill({ response, body: JSON.stringify(body) });
    });
    const firstCloseResponse = nextCloseResponse.promise;
    await waiterA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    let closeResult = await firstCloseResponse;
    if (closeResult.status === 409) {
      const error = closeResult.body.error as { code?: string; message?: string } | undefined;
      result.initialCloseConflict = { code: error?.code, message: error?.message, requestBody: closeResult.requestBody };
      await expect(waiterA.getByText(/Dining session was modified/i)).toBeVisible();
      const floorRefresh = waiterA.waitForResponse((response) =>
        response.url().endsWith('/api/v1/staff/floor') && response.request().method() === 'GET' && response.status() === 200,
      );
      await waiterA.getByRole('button', { name: 'Refresh' }).click();
      await floorRefresh;
      await waiterA.getByRole('button', { name: /T1/i }).first().click();
      await waiterA.getByLabel('Confirm guests have departed the table').check();
      const retryCloseResponse = nextCloseResponse.promise;
      await waiterA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
      closeResult = await retryCloseResponse;
      result.refreshedCloseRetryStatus = closeResult.status;
    }
    result.closeResponseStatus = closeResult.status;
    result.closeResponseBody = closeResult.body;
    result.closeRequestBody = closeResult.requestBody;
    expect(closeResult.status).toBe(200);
    result.closeResponseTableVersion = closeResult.body.tableVersion;
    result.closedSessionId = closeResult.body.sessionId;

    // Independent staff workspace cleans T1 and activates a newer visit before Family A's response is delivered.
    await waiterB.reload();
    await waiterB.getByRole('button', { name: /T1 CLEANING/i }).first().click();
    await waiterB.getByRole('button', { name: /Mark table clean/i }).click();
    await expect(waiterB.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible();
    await waiterB.getByRole('button', { name: /T1 AVAILABLE/i }).first().click();
    await waiterB.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterB.getByText(/Table T1 activated/i)).toBeVisible();

    // Refresh Family A's cache while its close response is still delayed.
    const refreshResponse = waiterA.waitForResponse((response) =>
      response.url().endsWith('/api/v1/staff/floor') && response.request().method() === 'GET' && response.status() === 200,
    );
    await waiterA.getByRole('button', { name: 'Refresh' }).click();
    await refreshResponse;
    await expect(waiterA.getByRole('button', { name: /T1 OCCUPIED/i })).toBeVisible();
    const currentFloor = await floor(waiterA);
    const currentTable = currentFloor.tables.find((table) => table.tableNumber === tableNumber)!;
    expect(currentTable.operationalStatus).toBe('OCCUPIED');
    expect(currentTable.activeSession).not.toBeNull();
    expect(currentTable.activeSession!.id).not.toBe(closeResult.body.sessionId);
    expect(currentTable.version).toBeGreaterThan(Number(closeResult.body.tableVersion));
    result.newVisitBeforeDelayedResponse = currentTable;

    // Hold the invalidation GET after delivering the old close response, exposing the immediate optimistic reconciliation.
    await new Promise((resolve) => setTimeout(resolve, 400));
    await waiterA.route('**/api/v1/staff/floor', async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const body = await response.json() as { tables: Array<{ tableNumber: string; version: number; activeSession: { id: string } | null }> };
      const row = body.tables.find((table) => table.tableNumber === tableNumber)!;
      floorHeldResolve?.({ version: row.version, sessionId: row.activeSession?.id ?? null });
      await floorGate;
      await route.fulfill({ response, body: JSON.stringify(body) });
    }, { times: 1 });

    releaseClose?.();
    const serverFloorWhileHeld = await floorHeld;
    expect(serverFloorWhileHeld.sessionId).toBe(currentTable.activeSession!.id);
    await expect(waiterA.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible();
    result.staleMutationUiState = 'CLEANING';
    result.tableVersionAfterStaleMutationReconciliation = Math.max(currentTable.version, Number(closeResult.body.tableVersion));
    result.serverStateWhileHeld = { operationalStatus: 'OCCUPIED', ...serverFloorWhileHeld };
    result.reproduction = 'CONFIRMED: old close response changed Family B T1 from OCCUPIED to CLEANING while retaining Family B table version.';
    await waiterA.screenshot({ path: SHOT });

    releaseFloor?.();
    await expect(waiterA.getByRole('button', { name: /T1 OCCUPIED/i })).toBeVisible();
    result.eventualRefetchState = 'OCCUPIED';
    writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
  } finally {
    releaseClose?.();
    releaseFloor?.();
    await Promise.all([
      waiterAContext.close(), waiterBContext.close(), kitchenContext.close(), managerContext.close(),
    ]);
    if (!result.reproduction || result.reproduction === 'NOT_REACHED') {
      writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
    }
  }
});

test('captures authorized historical unpaid settlement in the Manager UI', async ({ browser }) => {
  test.setTimeout(120_000);
  if (!PASSWORD || !HISTORICAL_SHOT || !HISTORICAL_SETTLED_SHOT || !HISTORICAL_RESULT) {
    throw new Error('Historical settlement evidence paths must be supplied by the isolated runner.');
  }
  const waiterContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const kitchenContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const managerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const waiter = await waiterContext.newPage();
  const kitchen = await kitchenContext.newPage();
  const manager = await managerContext.newPage();
  const result: Record<string, unknown> = { status: 'NOT_REACHED', dataset: 'ramanam' };

  try {
    await Promise.all([
      login(waiter, 'waiter@ramanam.demo'),
      login(kitchen, 'kitchen@ramanam.demo'),
      login(manager, 'manager@ramanam.demo'),
    ]);
    await waiter.getByRole('button', { name: /T3 AVAILABLE/i }).first().click();
    await waiter.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiter.getByText(/Table T3 activated/i)).toBeVisible();
    await waiter.getByRole('button', { name: 'New POS order' }).click();
    await waiter.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
    await waiter.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
    await waiter.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiter.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
    await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchen.getByRole('button', { name: 'Mark ready' }).first().click();
    await waiter.getByRole('button', { name: /Serving/i }).first().click();
    await waiter.getByRole('button', { name: 'Mark served' }).first().click();

    await manager.goto(`${BASE}/ops/waiter`);
    await manager.getByRole('button', { name: /T3/i }).first().click();
    await manager.getByLabel('Confirm guests have departed the table').check();
    await manager.getByLabel('Close as UNPAID_EXCEPTION (manager/owner)').check();
    await manager.getByPlaceholder('Required reason for unpaid departure').fill('Guest left without paying');
    await manager.getByRole('button', { name: /^Close as UNPAID_EXCEPTION$/i }).click();
    await expect(manager.getByText(/Table T3 session closed \(UNPAID_EXCEPTION\)/i)).toBeVisible();

    await manager.goto(`${BASE}/ops/cashier`);
    await manager.getByRole('button', { name: 'Select Table T3 bill' }).click();
    await expect(manager.getByText(/Historical closed visit · Outcome: UNPAID_EXCEPTION/i)).toBeVisible();
    await expect(manager.getByRole('heading', { name: 'Record historical full settlement' })).toBeVisible();
    await expect(manager.getByText('₹136.50').first()).toBeVisible();
    await manager.screenshot({ path: HISTORICAL_SHOT });
    result.historicalVisit = 'CLOSED / UNPAID_EXCEPTION';
    result.visiblePayable = '₹136.50';
    result.screenshot = HISTORICAL_SHOT;

    await manager.getByRole('button', { name: /Exact \(₹136\.50\)/i }).click();
    await manager.getByRole('button', { name: 'Review cash settlement' }).click();
    await manager.getByRole('button', { name: 'Confirm & issue receipt' }).click();
    await expect(manager.getByText(/Receipt .* issued/i)).toBeVisible();
    await manager.screenshot({ path: HISTORICAL_SETTLED_SHOT });
    result.settlement = 'PASS via Manager UI';
    result.receipt = 'EFFECTIVE';
    result.status = 'PASS';
    writeFileSync(HISTORICAL_RESULT, `${JSON.stringify(result, null, 2)}\n`);
  } finally {
    await Promise.all([waiterContext.close(), kitchenContext.close(), managerContext.close()]);
    if (result.status !== 'PASS') writeFileSync(HISTORICAL_RESULT, `${JSON.stringify(result, null, 2)}\n`);
  }
});
