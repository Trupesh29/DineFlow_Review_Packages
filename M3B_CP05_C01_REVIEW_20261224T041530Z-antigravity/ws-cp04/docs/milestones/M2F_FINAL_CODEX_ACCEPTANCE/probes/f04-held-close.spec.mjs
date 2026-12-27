import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';

async function signIn(page) {
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill('waiter@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
}

async function floorResponseAfterRefresh(page) {
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === 'GET' && response.url().endsWith('/api/v1/staff/floor'),
  );
  await page.getByRole('button', { name: 'Refresh' }).first().click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  return response.json();
}

function tableFromFloor(floor, tableNumber) {
  return floor.tables.find((table) => table.tableNumber === tableNumber);
}

async function metric(page, label) {
  const labelNode = page.getByText(label, { exact: true });
  const panel = labelNode.locator('..');
  return Number(await panel.locator('p').nth(1).innerText());
}

async function tile(page, tableNumber, state) {
  const tileButton = page.getByRole('button').filter({ hasText: tableNumber }).filter({ hasText: state });
  await expect(tileButton).toHaveCount(1);
  await expect(tileButton).toBeVisible();
}

async function staleCloseCase(browser, tableNumber, reuseForFamilyB) {
  const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  let releaseClose;
  const closeGate = new Promise((resolve) => { releaseClose = resolve; });
  let closeFetched;
  const closeFetchedPromise = new Promise((resolve) => { closeFetched = resolve; });
  let releaseFloorReads;
  const floorGate = new Promise((resolve) => { releaseFloorReads = resolve; });
  let floorReadHeld;
  const floorReadHeldPromise = new Promise((resolve) => { floorReadHeld = resolve; });

  let oldClose = null;
  let currentFloor = null;
  let callbackRefetchStarted = false;

  try {
    await Promise.all([signIn(pageA), signIn(pageB)]);

    await pageA.getByRole('button').filter({ hasText: tableNumber }).first().click();
    await pageA.getByRole('button', { name: 'Activate table' }).click();
    await expect(pageA.getByText(new RegExp(`Table ${tableNumber} activated`))).toBeVisible({ timeout: 10_000 });

    await pageA.route('**/api/v1/staff/sessions/*/close', async (route) => {
      const response = await route.fetch();
      oldClose = await response.json();
      closeFetched();
      await closeGate;
      await route.fulfill({ response });
    }, { times: 1 });

    await pageA.getByLabel('Confirm guests have departed the table').check();
    await pageA.getByRole('button', { name: 'Close session & move to CLEANING' }).click();
    await expect(pageA.getByRole('button', { name: 'Closing session...' })).toBeDisabled();
    await closeFetchedPromise;
    expect(oldClose.closureOutcome).toBe('NO_CHARGE');
    expect(oldClose.sessionStatus).toBe('CLOSED');
    expect(oldClose.tableOperationalStatus).toBe('CLEANING');

    await pageB.getByRole('button', { name: 'Refresh' }).first().click();
    await pageB.getByRole('button').filter({ hasText: tableNumber }).filter({ hasText: 'CLEANING' }).click();
    await pageB.getByRole('button', { name: /Mark table clean/ }).click();
    await expect(pageB.getByText(new RegExp(`Table ${tableNumber} marked clean and is now AVAILABLE`))).toBeVisible({ timeout: 10_000 });

    let familyBFloor = null;
    if (reuseForFamilyB) {
      await pageB.getByRole('button', { name: 'Activate table' }).click();
      await expect(pageB.getByText(new RegExp(`Table ${tableNumber} activated`))).toBeVisible({ timeout: 10_000 });
      familyBFloor = await floorResponseAfterRefresh(pageB);
    }

    currentFloor = await floorResponseAfterRefresh(pageA);
    const currentTable = tableFromFloor(currentFloor, tableNumber);
    expect(currentTable).toBeTruthy();
    const expectedState = reuseForFamilyB ? 'OCCUPIED' : 'AVAILABLE';
    expect(currentTable.operationalStatus).toBe(expectedState);
    expect(currentTable.version).toBeGreaterThan(oldClose.tableVersion);

    if (reuseForFamilyB) {
      const currentSession = currentTable.activeSession;
      expect(currentSession).toBeTruthy();
      expect(currentSession.id).not.toBe(oldClose.sessionId);
      const familyBTable = tableFromFloor(familyBFloor, tableNumber);
      expect(familyBTable.activeSession?.id).toBe(currentSession.id);
    } else {
      expect(currentTable.activeSession).toBeNull();
    }

    const countsBeforeRelease = currentFloor.counts;
    expect(countsBeforeRelease.occupied).toBe(await metric(pageA, 'Occupied'));
    expect(countsBeforeRelease.available).toBe(await metric(pageA, 'Available'));
    expect(countsBeforeRelease.cleaning).toBe(await metric(pageA, 'Cleaning'));

    // From this point every floor GET stays pending until the intermediate cache state is asserted.
    await pageA.route('**/api/v1/staff/floor', async (route) => {
      if (route.request().method() === 'GET') {
        callbackRefetchStarted = true;
        floorReadHeld();
        await floorGate;
      }
      await route.continue();
    });

    const closeResponsePromise = pageA.waitForResponse((response) =>
      response.request().method() === 'POST' &&
      response.url().includes('/api/v1/staff/sessions/') &&
      response.url().endsWith('/close'),
    );
    releaseClose();
    const closeResponse = await closeResponsePromise;
    expect(closeResponse.status()).toBe(200);
    const delivered = await closeResponse.json();
    expect(delivered.sessionId).toBe(oldClose.sessionId);
    expect(delivered.tableVersion).toBe(oldClose.tableVersion);

    // Wait for onSuccess's invalidateQueries request, not only the network response event.
    await floorReadHeldPromise;
    expect(callbackRefetchStarted).toBe(true);
    await tile(pageA, tableNumber, expectedState);
    expect(await metric(pageA, 'Occupied')).toBe(countsBeforeRelease.occupied);
    expect(await metric(pageA, 'Available')).toBe(countsBeforeRelease.available);
    expect(await metric(pageA, 'Cleaning')).toBe(countsBeforeRelease.cleaning);
    await expect(pageA.getByText(new RegExp(`Table ${tableNumber} session closed`))).toHaveCount(0);

    if (reuseForFamilyB) {
      await expect(pageA.getByRole('button', { name: 'Close session & move to CLEANING' })).toBeEnabled();
      await expect(pageA.getByRole('button', { name: /Mark table clean/ })).toHaveCount(0);
    } else {
      await expect(pageA.getByRole('button', { name: 'Activate table' })).toBeEnabled();
      await expect(pageA.getByRole('button', { name: /Mark table clean/ })).toHaveCount(0);
    }

    return {
      table: tableNumber,
      expectedState,
      closureOutcome: oldClose.closureOutcome,
      oldTableVersion: oldClose.tableVersion,
      currentTableVersion: currentTable.version,
      oldSessionDiffersFromFamilyB: reuseForFamilyB ? oldClose.sessionId !== currentTable.activeSession.id : null,
      responseDelivered: true,
      callbackRefetchHeld: true,
      noStaleBanner: true,
      countsPreserved: true,
      statusPreserved: true,
      selectedTablePreserved: true,
    };
  } finally {
    releaseClose?.();
    releaseFloorReads?.();
    await Promise.all([contextA.close(), contextB.close()]);
  }
}

test('F04 held committed close is processed without regressing AVAILABLE or newer OCCUPIED state', async ({ browser }) => {
  test.setTimeout(120_000);
  const available = await staleCloseCase(browser, 'T4', false);
  const occupied = await staleCloseCase(browser, 'T5', true);
  process.stdout.write(`${JSON.stringify({ available, occupied })}\n`);
});
