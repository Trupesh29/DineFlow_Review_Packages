# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: stale-close-mutation.spec.ts >> holds a committed old close response until a newer T1 session is visible
- Location: docs\milestones\M2F_FINAL_INDEPENDENT_CLOSURE\probes\stale-close-mutation.spec.ts:32:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 200
Received: 409
```

# Test source

```ts
  4   | const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
  5   | const PASSWORD = process.env.DEMO_STAFF_PASSWORD || '';
  6   | const SHOT = process.env.M2F_STALE_SHOT || '';
  7   | const RESULT = process.env.M2F_STALE_RESULT || '';
  8   | const tableNumber = 'T1';
  9   | 
  10  | async function login(page: import('@playwright/test').Page, email: string) {
  11  |   await page.goto(`${BASE}/ops/login`);
  12  |   await page.getByLabel('Email').fill(email);
  13  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
  14  |   await page.getByRole('button', { name: 'Sign in' }).click();
  15  |   await expect(page).toHaveURL(/\/ops\/(waiter|owner|kitchen)/, { timeout: 15_000 });
  16  | }
  17  | 
  18  | async function floor(page: import('@playwright/test').Page) {
  19  |   const response = await page.context().request.get(`${BASE}/api/v1/staff/floor`);
  20  |   expect(response.status()).toBe(200);
  21  |   return await response.json() as {
  22  |     tables: Array<{
  23  |       id: string;
  24  |       tableNumber: string;
  25  |       version: number;
  26  |       operationalStatus: string;
  27  |       activeSession: { id: string; version: number } | null;
  28  |     }>;
  29  |   };
  30  | }
  31  | 
  32  | test('holds a committed old close response until a newer T1 session is visible', async ({ browser }) => {
  33  |   test.setTimeout(180_000);
  34  |   if (!PASSWORD || !SHOT || !RESULT) throw new Error('Probe credentials and evidence paths must be supplied by the isolated runner.');
  35  |   const waiterAContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  36  |   const waiterBContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  37  |   const kitchenContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  38  |   const managerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  39  |   const waiterA = await waiterAContext.newPage();
  40  |   const waiterB = await waiterBContext.newPage();
  41  |   const kitchen = await kitchenContext.newPage();
  42  |   const manager = await managerContext.newPage();
  43  |   let releaseClose: (() => void) | undefined;
  44  |   let closeArrivedResolve: ((value: { status: number; body: Record<string, unknown> }) => void) | undefined;
  45  |   let releaseFloor: (() => void) | undefined;
  46  |   let floorHeldResolve: ((value: { version: number; sessionId: string | null }) => void) | undefined;
  47  |   const closeGate = new Promise<void>((resolve) => { releaseClose = resolve; });
  48  |   const closeArrived = new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => { closeArrivedResolve = resolve; });
  49  |   const floorGate = new Promise<void>((resolve) => { releaseFloor = resolve; });
  50  |   const floorHeld = new Promise<{ version: number; sessionId: string | null }>((resolve) => { floorHeldResolve = resolve; });
  51  |   const result: Record<string, unknown> = { reproduction: 'NOT_REACHED' };
  52  | 
  53  |   try {
  54  |     await Promise.all([
  55  |       login(waiterA, 'waiter@ramanam.demo'),
  56  |       login(waiterB, 'waiter@ramanam.demo'),
  57  |       login(kitchen, 'kitchen@ramanam.demo'),
  58  |       login(manager, 'manager@ramanam.demo'),
  59  |     ]);
  60  | 
  61  |     // Family A: open a real Ramanam visit, prepare and serve an item, then settle it in Cashier UI.
  62  |     await waiterA.getByRole('button', { name: /T1 AVAILABLE/i }).first().click();
  63  |     await waiterA.getByRole('button', { name: 'Activate table' }).click();
  64  |     await expect(waiterA.getByText(/Table T1 activated/i)).toBeVisible();
  65  |     await waiterA.getByRole('button', { name: 'New POS order' }).click();
  66  |     await waiterA.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  67  |     await waiterA.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  68  |     await waiterA.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  69  |     await expect(waiterA.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  70  | 
  71  |     await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
  72  |     await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
  73  |     await kitchen.getByRole('button', { name: 'Mark ready' }).first().click();
  74  |     await waiterA.getByRole('button', { name: /Serving/i }).first().click();
  75  |     await waiterA.getByRole('button', { name: 'Mark served' }).first().click();
  76  | 
  77  |     await manager.goto(`${BASE}/ops/cashier`);
  78  |     await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
  79  |     await manager.getByRole('button', { name: 'Begin checkout' }).click();
  80  |     await expect(manager.getByText(/Checkout started/i)).toBeVisible();
  81  |     await manager.getByRole('button', { name: 'Finalize bill' }).click();
  82  |     await expect(manager.getByText(/Bill finalized/i)).toBeVisible();
  83  |     await manager.getByRole('button', { name: 'Cash', exact: true }).click();
  84  |     await manager.getByPlaceholder(/178\.50/).fill('200');
  85  |     await manager.getByRole('button', { name: 'Review cash settlement' }).click();
  86  |     await manager.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  87  |     await expect(manager.getByText(/Receipt .* issued/i)).toBeVisible();
  88  | 
  89  |     // Save the genuine committed close response but hold it before the waiter browser receives it.
  90  |     await waiterA.getByRole('button', { name: 'Live floor' }).click();
  91  |     await waiterA.getByRole('button', { name: /T1/i }).first().click();
  92  |     await waiterA.getByLabel('Confirm guests have departed the table').check();
  93  |     await waiterA.route('**/api/v1/staff/sessions/*/close', async (route) => {
  94  |       const response = await route.fetch();
  95  |       const body = await response.json() as Record<string, unknown>;
  96  |       closeArrivedResolve?.({ status: response.status(), body });
  97  |       await closeGate;
  98  |       await route.fulfill({ response, body: JSON.stringify(body) });
  99  |     }, { times: 1 });
  100 |     await waiterA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  101 |     const closeResult = await closeArrived;
  102 |     result.closeResponseStatus = closeResult.status;
  103 |     result.closeResponseBody = closeResult.body;
> 104 |     expect(closeResult.status).toBe(200);
      |                                ^ Error: expect(received).toBe(expected) // Object.is equality
  105 |     result.closeResponseTableVersion = closeResult.body.tableVersion;
  106 |     result.closedSessionId = closeResult.body.sessionId;
  107 | 
  108 |     // Independent staff workspace cleans T1 and activates a newer visit before Family A's response is delivered.
  109 |     await waiterB.reload();
  110 |     await waiterB.getByRole('button', { name: /T1 CLEANING/i }).first().click();
  111 |     await waiterB.getByRole('button', { name: /Mark table clean/i }).click();
  112 |     await expect(waiterB.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible();
  113 |     await waiterB.getByRole('button', { name: /T1 AVAILABLE/i }).first().click();
  114 |     await waiterB.getByRole('button', { name: 'Activate table' }).click();
  115 |     await expect(waiterB.getByText(/Table T1 activated/i)).toBeVisible();
  116 | 
  117 |     // Refresh Family A's cache while its close response is still delayed.
  118 |     const refreshResponse = waiterA.waitForResponse((response) =>
  119 |       response.url().endsWith('/api/v1/staff/floor') && response.request().method() === 'GET' && response.status() === 200,
  120 |     );
  121 |     await waiterA.getByRole('button', { name: 'Refresh' }).click();
  122 |     await refreshResponse;
  123 |     await expect(waiterA.getByRole('button', { name: /T1 OCCUPIED/i })).toBeVisible();
  124 |     const currentFloor = await floor(waiterA);
  125 |     const currentTable = currentFloor.tables.find((table) => table.tableNumber === tableNumber)!;
  126 |     expect(currentTable.operationalStatus).toBe('OCCUPIED');
  127 |     expect(currentTable.activeSession).not.toBeNull();
  128 |     expect(currentTable.activeSession!.id).not.toBe(closeResult.body.sessionId);
  129 |     expect(currentTable.version).toBeGreaterThan(Number(closeResult.body.tableVersion));
  130 |     result.newVisitBeforeDelayedResponse = currentTable;
  131 | 
  132 |     // Hold the invalidation GET after delivering the old close response, exposing the immediate optimistic reconciliation.
  133 |     await new Promise((resolve) => setTimeout(resolve, 400));
  134 |     await waiterA.route('**/api/v1/staff/floor', async (route) => {
  135 |       if (route.request().method() !== 'GET') return route.continue();
  136 |       const response = await route.fetch();
  137 |       const body = await response.json() as { tables: Array<{ tableNumber: string; version: number; activeSession: { id: string } | null }> };
  138 |       const row = body.tables.find((table) => table.tableNumber === tableNumber)!;
  139 |       floorHeldResolve?.({ version: row.version, sessionId: row.activeSession?.id ?? null });
  140 |       await floorGate;
  141 |       await route.fulfill({ response, body: JSON.stringify(body) });
  142 |     }, { times: 1 });
  143 | 
  144 |     releaseClose?.();
  145 |     const serverFloorWhileHeld = await floorHeld;
  146 |     expect(serverFloorWhileHeld.sessionId).toBe(currentTable.activeSession!.id);
  147 |     await expect(waiterA.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible();
  148 |     result.staleMutationUiState = 'CLEANING';
  149 |     result.tableVersionAfterStaleMutationReconciliation = Math.max(currentTable.version, Number(closeResult.body.tableVersion));
  150 |     result.serverStateWhileHeld = { operationalStatus: 'OCCUPIED', ...serverFloorWhileHeld };
  151 |     result.reproduction = 'CONFIRMED: old close response changed Family B T1 from OCCUPIED to CLEANING while retaining Family B table version.';
  152 |     await waiterA.screenshot({ path: SHOT });
  153 | 
  154 |     releaseFloor?.();
  155 |     await expect(waiterA.getByRole('button', { name: /T1 OCCUPIED/i })).toBeVisible();
  156 |     result.eventualRefetchState = 'OCCUPIED';
  157 |     writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
  158 |   } finally {
  159 |     releaseClose?.();
  160 |     releaseFloor?.();
  161 |     await Promise.all([
  162 |       waiterAContext.close(), waiterBContext.close(), kitchenContext.close(), managerContext.close(),
  163 |     ]);
  164 |     if (!result.reproduction || result.reproduction === 'NOT_REACHED') {
  165 |       writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
  166 |     }
  167 |   }
  168 | });
  169 | 
```