import { expect, test, type BrowserContext } from '@playwright/test';
import {
  cashierCheckoutFinalizeAndSettle,
  extractAuthHeadersFromContext,
  getM2gConfig,
  guestAddSimpleOrConfiguredDish,
  guestRequestService,
  guestSubmitCartOrder,
  kitchenCompleteStationTaskForTable,
  loginOpsActor,
  lookupTableQr,
  openGuestContext,
  queryTestDbRaw,
  waiterActivateTable,
  waiterCloseSettledAndCleanTable,
  waiterConfirmNextQrOrderForTable,
  waiterPlacePosOrder,
  waiterServeReadyItemForTable,
  writeM2gReport,
} from './actors/actor-harness.ts';
import {
  assertExpectedFinancialMatch,
  assertMasterFinancialLedgerExact,
  inspectGuestQueryCache,
  verifyGuestPrivacyAfterRevocation,
} from './assertions/invariants.ts';

test.describe('M2G Ramanam — Concurrent 8-Table Master Integration Simulation', () => {
  test.setTimeout(480_000);
  test.use({ actionTimeout: 20_000 });

  test('CP01–CP09 Concurrent Wave Operations across T1–T8 with Station Scoping, Exceptions, Recovery & Zero Financial Discrepancy', async ({
    browser,
  }) => {
    const cfg = getM2gConfig();
    const diagnostics = { pageErrors: [] as string[], consoleErrors: [] as string[], expectedConsoleErrors: [] as string[], http5xx: [] as string[] };
    const checkpoints: Array<{ id: string; title: string; status: 'PASS'; durationMs: number; notes: string }> = [];
    const screenshots: string[] = [];
    const t0 = Date.now();
    let perSessionChecks: ReturnType<typeof assertExpectedFinancialMatch>[] = [];
    let masterLedger: ReturnType<typeof assertMasterFinancialLedgerExact> | null = null;
    const writeReports = (status: 'PASS' | 'FAIL', error?: unknown) => {
      const observedAt = new Date().toISOString();
      const runId = cfg.reportDir.split(/[\\/]/).at(-1);
      const completed = new Set(checkpoints.map((cp) => cp.id));
      const mapping: Record<string, string[]> = {
        'INV-01': ['CP02', 'CP08'], 'INV-02': ['CP03'], 'INV-03': ['CP01', 'CP04'],
        'INV-04': ['CP06', 'CP08'], 'INV-05': ['CP09'], 'INV-06': ['CP03', 'CP07'],
        'INV-07': ['CP06', 'CP08'], 'INV-08': ['CP06', 'CP07'],
        'INV-09': ['CP08', 'CP09'], 'INV-10': ['CP09'],
      };
      writeM2gReport(cfg.reportDir, 'scenario-results.json', {
        schemaVersion: 1, sourceSha: cfg.sourceSha, runId, observedAt, runType: 'CONCURRENT_MASTER_SIMULATION', status,
        totalDurationMs: Date.now() - t0, checkpoints, screenshots,
        ...(error ? { failure: error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500) } : {}),
      });
      writeM2gReport(cfg.reportDir, 'financial-ledger.json', {
        schemaVersion: 1, sourceSha: cfg.sourceSha, runId, observedAt, status: masterLedger && perSessionChecks.length === 10 ? 'PASS' : 'NOT_RUN',
        masterTotals: masterLedger, perSessionChecks,
      });
      writeM2gReport(cfg.reportDir, 'invariant-matrix.json', {
        schemaVersion: 1, sourceSha: cfg.sourceSha, runId, observedAt, status,
        invariants: Object.fromEntries(Object.entries(mapping).map(([id, refs]) => [id, {
          status: id === 'INV-09' ? 'NOT_RUN' : refs.every((ref) => completed.has(ref)) && status === 'PASS' ? 'PASS' : 'NOT_RUN',
          checkpointRefs: refs, ...(id === 'INV-09' ? { cleanup: 'PENDING_RUNNER' } : {}),
        }])),
        diagnostics,
      });
    };

    const recordCp = (id: string, title: string, cpStart: number, notes: string) => {
      checkpoints.push({ id, title, status: 'PASS', durationMs: Date.now() - cpStart, notes });
    };

    // Resolve authoritative seeded QR identifiers for physical tables T1..T8
    const qr = {
      T1: lookupTableQr(cfg.verifyDb, 'T1'),
      T2: lookupTableQr(cfg.verifyDb, 'T2'),
      T3: lookupTableQr(cfg.verifyDb, 'T3'),
      T4: lookupTableQr(cfg.verifyDb, 'T4'),
      T6: lookupTableQr(cfg.verifyDb, 'T6'),
      T7: lookupTableQr(cfg.verifyDb, 'T7'),
      T8: lookupTableQr(cfg.verifyDb, 'T8'),
    };

    // CP01: Open 6 concurrent persistent role browsers + verify dual-station split
    let cpStart = Date.now();
    const [owner, manager, waiter, cashier, kitchenPrimary, kitchenDosa, waiter2] = await Promise.all([
      loginOpsActor(browser, cfg, { label: 'Master-Owner', email: 'owner@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-Manager', email: 'manager@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-Waiter', email: 'waiter@ramanam.demo', targetPath: '/ops/waiter', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-Cashier', email: 'cashier@ramanam.demo', targetPath: '/ops/cashier', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-KitchenMain', email: 'kitchen@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-KitchenDosa', email: 'kitchen-dosa@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Master-Waiter2', email: 'waiter@ramanam.demo', targetPath: '/ops/waiter', diagnostics }),
    ]);

    const { context: ownerCtx, page: ownerPage } = owner;
    const { context: managerCtx, page: managerPage } = manager;
    const { context: waiterCtx, page: waiterPage } = waiter;
    const { context: cashierCtx, page: cashierPage } = cashier;
    const { context: kitchenPrimaryCtx, page: kitchenPrimaryPage } = kitchenPrimary;
    const { context: kitchenDosaCtx, page: kitchenDosaPage } = kitchenDosa;
    const { context: waiter2Ctx, page: waiter2Page } = waiter2;

    const guestContexts: BrowserContext[] = [];
    try {
      await expect(ownerPage.getByRole('heading', { name: 'Dining areas & physical tables' })).toBeVisible({ timeout: 12_000 });
      await expect(kitchenDosaPage.getByRole('tab', { name: /^Dosa\b/ })).toBeVisible({ timeout: 12_000 });
      await expect(kitchenDosaPage.getByRole('tab', { name: /^Beverages\b/ })).toHaveCount(0);
      await expect(kitchenPrimaryPage.getByRole('tab', { name: /^Beverages\b/ })).toBeVisible({ timeout: 12_000 });
      await expect(kitchenPrimaryPage.getByRole('tab', { name: /^Dosa\b/ })).toHaveCount(0);
      recordCp('CP01', 'Role authentication & dual-station isolation', cpStart, 'All 6 roles + secondary Waiter ready');

      // CP02: Wave 1 — Simultaneous floor occupancy across T1..T7 (T8 remains AVAILABLE unactivated)
      cpStart = Date.now();
      await waiterActivateTable(waiterPage, 'T1', { guestCount: 2 });
      await waiterActivateTable(waiterPage, 'T2', { guestCount: 2 });
      await waiterActivateTable(waiterPage, 'T3', { guestCount: 3 });
      await waiterActivateTable(waiterPage, 'T4', { guestCount: 2 });
      await waiterActivateTable(waiterPage, 'T5', { guestCount: 6 });
      await waiterActivateTable(waiterPage, 'T6', { guestCount: 2 });
      await waiterActivateTable(waiterPage, 'T7', { guestCount: 2 });

      await expect(waiterPage.getByRole('button', { name: /^T1 OCCUPIED/ })).toBeVisible({ timeout: 10_000 });
      await expect(waiterPage.getByRole('button', { name: /^T7 OCCUPIED/ })).toBeVisible({ timeout: 10_000 });
      await expect(waiterPage.getByRole('button', { name: /^T8 AVAILABLE/ })).toBeVisible({ timeout: 10_000 });

      const shotCp02 = `${cfg.shotDir}/master-cp02-waiter-floor-7occupied-1440.png`;
      await waiterPage.screenshot({ path: shotCp02 });
      screenshots.push(shotCp02);
      recordCp('CP02', 'Concurrent activation T1–T7 & T8 AVAILABLE', cpStart, '7 simultaneous active dining sessions');

      // Open all 6 QR guest phones concurrently (+ T8 public browser)
      const [g1, g2, g3, g4a, g6a, g7, g8] = await Promise.all([
        openGuestContext(browser, cfg, { label: 'Master-G1', qrId: qr.T1, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G2', qrId: qr.T2, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G3', qrId: qr.T3, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G4A', qrId: qr.T4, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G6A', qrId: qr.T6, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G7', qrId: qr.T7, diagnostics }),
        openGuestContext(browser, cfg, { label: 'Master-G8-Public', qrId: qr.T8, diagnostics }),
      ]);
      guestContexts.push(g1.context, g2.context, g3.context, g4a.context, g6a.context, g7.context, g8.context);

      // CP03: Concurrent QR order submissions, waiter confirmations, idempotency, price-drift & POS orders
      cpStart = Date.now();
      await guestAddSimpleOrConfiguredDish(g1.page, 'Masala Dosa', { qty: 2 });
      await guestAddSimpleOrConfiguredDish(g1.page, 'Fresh Lime Soda (Ginger/Sweet/Salty)', { qty: 1, modifierOption: 'Sweet' });
      await guestSubmitCartOrder(g1.page);

      await guestAddSimpleOrConfiguredDish(g2.page, 'Thatte Idli', { qty: 1 });
      await guestSubmitCartOrder(g2.page);

      await guestAddSimpleOrConfiguredDish(g3.page, 'Vegetable Upma', { qty: 1 });
      await guestSubmitCartOrder(g3.page);

      await guestAddSimpleOrConfiguredDish(g4a.page, 'Rava Masala Dosa', { qty: 1 });
      await guestSubmitCartOrder(g4a.page);

      await guestAddSimpleOrConfiguredDish(g6a.page, 'Ginger Tea', { qty: 2 });
      await guestSubmitCartOrder(g6a.page);

      await guestAddSimpleOrConfiguredDish(g7.page, 'Crispy Cheese Idli', { qty: 1 });
      await guestSubmitCartOrder(g7.page);

      // Waiter confirms all 6 QR orders across active tables
      for (const tbl of ['T1', 'T2', 'T3', 'T4', 'T6', 'T7'] as const) {
        await waiterConfirmNextQrOrderForTable(waiterPage, tbl);
      }

      await expect(g1.page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(g3.page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(g7.page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });

      // Additional QR order on T2 (Plain Dosa) + POS orders on T3, T5, and idempotent + drift-checked T2 Filter Coffee POS order
      await waiterPlacePosOrder(waiterPage, 'T3', [
        { name: 'Malabari Parotta with Kurma', qty: 1 },
        { name: 'Tomato Soup', qty: 1 },
        { name: 'Rasam', qty: 1 },
      ]);
      await waiterPlacePosOrder(waiterPage, 'T5', [
        { name: 'Masala Dosa', qty: 1 },
        { name: 'Idli Vada', qty: 1 },
        { name: 'Rasam', qty: 1 },
        { name: 'Sweet Lassi', qty: 1 },
      ]);

      // T2 idempotency & stale price-drift guard check while all tables are active
      const { cookieHeader: waiterCookie, csrfToken: waiterCsrf } = await extractAuthHeadersFromContext(
        waiterCtx,
        cfg.baseUrl,
        'df_csrf',
      );
      const t2SessionId = queryTestDbRaw(
        cfg.verifyDb,
        "SELECT ds.id FROM dining_sessions ds JOIN restaurant_tables rt ON rt.id = ds.table_id WHERE rt.table_number='T2' AND ds.status='OPEN' LIMIT 1",
      );
      const coffeeMeta = JSON.parse(
        queryTestDbRaw(
          cfg.verifyDb,
          "SELECT row_to_json(m)::text FROM (SELECT id, pricing_version FROM menu_items WHERE external_key='ram-item-south-indian-filter-coffee' LIMIT 1) m",
        ),
      ) as { id: string; pricing_version: number };
      const idemKey = crypto.randomUUID();
      const posPayload = {
        items: [
          {
            menuItemId: coffeeMeta.id,
            variantId: null,
            modifierOptionIds: [],
            quantity: 1,
            expectedPricingVersion: coffeeMeta.pricing_version,
          },
        ],
      };
      const posOnce = await fetch(`${cfg.baseUrl}/api/v1/staff/sessions/${t2SessionId}/pos-orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiterCookie, 'x-csrf-token': waiterCsrf, 'idempotency-key': idemKey },
        body: JSON.stringify(posPayload),
      });
      expect([200, 201]).toContain(posOnce.status);
      const posOnceBody = (await posOnce.json()) as { id: string };
      const posReplay = await fetch(`${cfg.baseUrl}/api/v1/staff/sessions/${t2SessionId}/pos-orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiterCookie, 'x-csrf-token': waiterCsrf, 'idempotency-key': idemKey },
        body: JSON.stringify(posPayload),
      });
      expect([200, 201]).toContain(posReplay.status);
      const posReplayBody = (await posReplay.json()) as { id: string };
      expect(posReplayBody.id).toBe(posOnceBody.id);
      const driftRes = await fetch(`${cfg.baseUrl}/api/v1/staff/sessions/${t2SessionId}/pos-orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiterCookie, 'x-csrf-token': waiterCsrf, 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify({
          items: [
            {
              menuItemId: coffeeMeta.id,
              variantId: null,
              modifierOptionIds: [],
              quantity: 1,
              expectedPricingVersion: 999,
            },
          ],
        }),
      });
      expect([409, 412]).toContain(driftRes.status);

      await g2.page.getByRole('button', { name: /^Menu$/ }).click();
      await guestAddSimpleOrConfiguredDish(g2.page, 'Plain Dosa', { qty: 1 });
      await guestSubmitCartOrder(g2.page);
      await waiterConfirmNextQrOrderForTable(waiterPage, 'T2');
      recordCp('CP03', 'Concurrent QR confirmations, POS & idempotency', cpStart, 'All Wave 1 orders accepted across T1..T7');

      // CP04: Cross-station security, T3 pre-prep cancel + Kitchen block & T7 offline interruption
      cpStart = Date.now();
      await g7.context.setOffline(true);

      // Add Family A draft item on T6 before closure to verify cart wipe later
      await g6a.page.getByRole('button', { name: /^Menu$/ }).click();
      await guestAddSimpleOrConfiguredDish(g6a.page, 'Neer Mor / Butter Milk', { qty: 1 });

      // Cross-station 403 checks on T5 tasks
      const { cookieHeader: dosaCookie, csrfToken: dosaCsrf } = await extractAuthHeadersFromContext(kitchenDosaCtx, cfg.baseUrl, 'df_csrf');
      const { cookieHeader: mainCookie, csrfToken: mainCsrf } = await extractAuthHeadersFromContext(kitchenPrimaryCtx, cfg.baseUrl, 'df_csrf');
      const bevTask = JSON.parse(
        queryTestDbRaw(
          cfg.verifyDb,
          "SELECT row_to_json(x)::text FROM (SELECT kt.id AS task_id, kt.station_id, kt.version FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id JOIN dining_sessions ds ON ds.id=o.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id WHERE rt.table_number='T5' AND oi.name_snapshot='Sweet Lassi' LIMIT 1) x",
        ),
      ) as { task_id: string; station_id: string; version: number };
      const dosaTask = JSON.parse(
        queryTestDbRaw(
          cfg.verifyDb,
          "SELECT row_to_json(x)::text FROM (SELECT kt.id AS task_id, kt.version FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id JOIN dining_sessions ds ON ds.id=o.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id WHERE rt.table_number='T5' AND oi.name_snapshot='Masala Dosa' LIMIT 1) x",
        ),
      ) as { task_id: string; version: number };
      expect((await fetch(`${cfg.baseUrl}/api/v1/kitchen/stations/${bevTask.station_id}/tasks`, { headers: { cookie: dosaCookie } })).status).toBe(403);
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/kitchen/tasks/${bevTask.task_id}/start`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: dosaCookie, 'x-csrf-token': dosaCsrf },
            body: JSON.stringify({ expectedVersion: bevTask.version }),
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/kitchen/tasks/${dosaTask.task_id}/start`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: mainCookie, 'x-csrf-token': mainCsrf },
            body: JSON.stringify({ expectedVersion: dosaTask.version }),
          })
        ).status,
      ).toBe(403);

      // T3 Waiter pre-prep cancel QUEUED Vegetable Upma (-₹130.00)
      await waiterPage.getByRole('button', { name: 'Live floor' }).click();
      await waiterPage.getByRole('button', { name: /^T3\b/ }).first().click();
      const upmaLine = waiterPage.locator('div').filter({ hasText: /1 × Vegetable Upma/ }).filter({ has: waiterPage.getByRole('button', { name: 'Cancel item' }) }).last();
      await upmaLine.getByRole('button', { name: 'Cancel item' }).click();
      await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('Guest replaced starter with soup');
      await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
      await expect(waiterPage.getByText(/Cancelled entire line.*130\.00/i)).toBeVisible({ timeout: 12_000 });

      // T3 Kitchen blocks Malabari Parotta -> Manager cancels post-prep
      await kitchenPrimaryPage.getByRole('tab', { name: /^Main Kitchen\b/ }).click();
      const parottaStart = kitchenPrimaryPage.locator('section').filter({ hasText: /Table T3(?!\d)/ }).filter({ hasText: 'Malabari Parotta with Kurma' }).filter({ has: kitchenPrimaryPage.getByRole('button', { name: 'Start preparing' }) }).last();
      await parottaStart.getByRole('button', { name: 'Start preparing' }).click();
      const parottaPrep = kitchenPrimaryPage.locator('section').filter({ hasText: /Table T3(?!\d)/ }).filter({ hasText: 'Malabari Parotta with Kurma' }).filter({ has: kitchenPrimaryPage.getByRole('button', { name: 'Mark ready' }) }).filter({ has: kitchenPrimaryPage.getByRole('button', { name: 'Report issue' }) }).last();
      await expect(parottaPrep).toBeVisible({ timeout: 12_000 });
      await parottaPrep.getByRole('button', { name: 'Report issue' }).click();
      await kitchenPrimaryPage.getByPlaceholder(/Ingredient out of stock/i).fill('Kurma batch delayed');
      await kitchenPrimaryPage.getByRole('button', { name: 'Confirm block' }).click();
      await expect(kitchenPrimaryPage.getByText('PREPARING · BLOCKED').first()).toBeVisible({ timeout: 12_000 });

      const shotCp04 = `${cfg.shotDir}/master-cp04-kitchen-main-multi-table-1440.png`;
      await kitchenPrimaryPage.screenshot({ path: shotCp04 });
      screenshots.push(shotCp04);

      const parottaMeta = JSON.parse(
        queryTestDbRaw(
          cfg.verifyDb,
          "SELECT row_to_json(x)::text FROM (SELECT kt.id AS task_id, kt.version AS task_ver, oi.id AS order_item_id FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id JOIN dining_sessions ds ON ds.id=o.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id WHERE rt.table_number='T3' AND oi.name_snapshot='Malabari Parotta with Kurma' LIMIT 1) x",
        ),
      ) as { task_id: string; task_ver: number; order_item_id: string };
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/kitchen/tasks/${parottaMeta.task_id}/ready`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: mainCookie, 'x-csrf-token': mainCsrf },
            body: JSON.stringify({ expectedVersion: parottaMeta.task_ver }),
          })
        ).status,
      ).toBe(409);
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/staff/order-items/${parottaMeta.order_item_id}/cancel`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: waiterCookie, 'x-csrf-token': waiterCsrf },
            body: JSON.stringify({ reason: 'Unauthorized waiter cancel', expectedVersion: parottaMeta.task_ver }),
          })
        ).status,
      ).toBe(403);

      await managerPage.goto(`${cfg.baseUrl}/ops/cashier`);
      await managerPage.getByRole('button', { name: 'Select Table T3 bill' }).first().click();
      await expect(managerPage.getByRole('heading', { name: /Table T3 — Bill review/ })).toBeVisible({ timeout: 12_000 });
      const parottaRow = managerPage.locator('div').filter({ hasText: /Malabari Parotta with Kurma/ }).filter({ has: managerPage.getByRole('button', { name: 'Cancel item' }) }).last();
      await parottaRow.getByRole('button', { name: 'Cancel item' }).click();
      await managerPage.getByPlaceholder('Reason for post-start or queued cancellation').fill('Kitchen confirmed kurma exhausted');
      await managerPage.getByRole('button', { name: 'Confirm cancel line' }).click();
      await expect(managerPage.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({ timeout: 12_000 });

      // T3 Rasam block/unblock + complete
      const rasamCard = kitchenPrimaryPage.locator('section').filter({ hasText: /Table T3(?!\d)/ }).filter({ hasText: /1 × Rasam/ }).last();
      await rasamCard.getByRole('button', { name: 'Report issue' }).click();
      await kitchenPrimaryPage.getByPlaceholder(/Ingredient out of stock/i).fill('Vessel swap');
      await kitchenPrimaryPage.getByRole('button', { name: 'Confirm block' }).click();
      await expect(rasamCard.getByRole('button', { name: 'Unblock task' })).toBeVisible({ timeout: 12_000 });
      await rasamCard.getByRole('button', { name: 'Unblock task' }).click();
      await expect(rasamCard.getByRole('button', { name: 'Unblock task' })).toHaveCount(0, { timeout: 12_000 });
      await expect(rasamCard.getByRole('button', { name: 'Start preparing' })).toBeEnabled({ timeout: 12_000 });
      recordCp('CP04', 'Cross-station guards & T3 prep exceptions', cpStart, 'Blocked ready 409, waiter post-prep 403, manager waiver & unblock pass');

      // CP05: Interleaved prep/serving across all 4 stations & T1/T3 service requests
      cpStart = Date.now();
      await Promise.all([
        kitchenCompleteStationTaskForTable(kitchenDosaPage, 'Dosa', 'T1', 'Masala Dosa'),
        kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Beverages', 'T1', 'Fresh Lime Soda'),
      ]);
      await kitchenCompleteStationTaskForTable(kitchenDosaPage, 'Dosa', 'T2', 'Plain Dosa');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Idli & Steaming', 'T2', 'Thatte Idli');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Beverages', 'T2', 'South Indian Filter Coffee');
      await kitchenCompleteStationTaskForTable(kitchenDosaPage, 'Dosa', 'T4', 'Rava Masala Dosa');
      await kitchenCompleteStationTaskForTable(kitchenDosaPage, 'Dosa', 'T5', 'Masala Dosa');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Beverages', 'T5', 'Sweet Lassi');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Main Kitchen', 'T3', 'Rasam');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Main Kitchen', 'T3', 'Tomato Soup');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Beverages', 'T6', 'Ginger Tea');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Main Kitchen', 'T7', 'Crispy Cheese Idli');

      // Serve completed dishes across active tables (while T5 Idli & Main stay pending briefly for partial-serve check)
      for (const [tbl, dish] of [
        ['T1', 'Masala Dosa'],
        ['T1', 'Fresh Lime Soda'],
        ['T2', 'Thatte Idli'],
        ['T2', 'South Indian Filter Coffee'],
        ['T2', 'Plain Dosa'],
        ['T3', 'Rasam'],
        ['T3', 'Tomato Soup'],
        ['T4', 'Rava Masala Dosa'],
        ['T5', 'Masala Dosa'],
        ['T5', 'Sweet Lassi'],
        ['T6', 'Ginger Tea'],
        ['T7', 'Crispy Cheese Idli'],
      ] as const) {
        await waiterServeReadyItemForTable(waiterPage, tbl, dish);
      }

      // Verify T5 partial completion cannot finalize early
      await cashierPage.getByRole('button', { name: 'Select Table T5 bill' }).first().click();
      await expect(cashierPage.getByRole('heading', { name: /Table T5 — Bill review/ })).toBeVisible({ timeout: 12_000 });
      await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
      await expect(cashierPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 12_000 });
      await expect(cashierPage.getByText('Cannot finalize yet')).toBeVisible({ timeout: 10_000 });

      // Finish remaining T5 stations
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Idli & Steaming', 'T5', 'Idli Vada');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Main Kitchen', 'T5', 'Rasam');
      await waiterServeReadyItemForTable(waiterPage, 'T5', 'Idli Vada');
      await waiterServeReadyItemForTable(waiterPage, 'T5', 'Rasam');

      // T3 served waiver (-₹160.00 Tomato Soup)
      await managerPage.getByRole('button', { name: 'Select Table T3 bill' }).first().click();
      await expect(managerPage.getByRole('heading', { name: /Table T3 — Bill review/ })).toBeVisible({ timeout: 12_000 });
      const soupRow = managerPage.locator('div').filter({ hasText: /Tomato Soup/ }).filter({ has: managerPage.getByRole('button', { name: 'Waive' }) }).last();
      await soupRow.getByRole('button', { name: 'Waive' }).click();
      await managerPage.getByPlaceholder(/Reason for waiver|Reason/i).fill('Soup temperature dissatisfaction');
      await managerPage.getByRole('button', { name: /Confirm waiver/i }).click();
      await expect(managerPage.getByText(/waiver applied/i)).toBeVisible({ timeout: 12_000 });

      // T1 Water ack/complete & T3 Water close guard 409 -> complete
      await guestRequestService(g1.page, 'Request water');
      await guestRequestService(g3.page, 'Request water');
      await waiterPage.getByRole('button', { name: /^Requests\b/ }).first().click();
      const t1Req = waiterPage.locator('section').filter({ hasText: /Table T1 · Water/ }).filter({ has: waiterPage.getByRole('button', { name: 'Acknowledge' }) }).last();
      await expect(t1Req).toBeVisible({ timeout: 12_000 });
      await t1Req.getByRole('button', { name: 'Acknowledge' }).click();
      await expect(waiterPage.getByText(/Service request acknowledged/i)).toBeVisible({ timeout: 12_000 });
      const t1Done = waiterPage.locator('section').filter({ hasText: /Table T1 · Water/ }).filter({ hasText: 'ACKNOWLEDGED' }).filter({ has: waiterPage.getByRole('button', { name: 'Complete' }) }).last();
      await t1Done.getByRole('button', { name: 'Complete' }).click();
      await expect(waiterPage.getByText(/Service request completed/i)).toBeVisible({ timeout: 12_000 });

      const t3SessionId = queryTestDbRaw(cfg.verifyDb, "SELECT id FROM dining_sessions WHERE table_id=(SELECT id FROM restaurant_tables WHERE table_number='T3') AND status='OPEN' LIMIT 1");
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/staff/sessions/${t3SessionId}/close`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: waiterCookie, 'x-csrf-token': waiterCsrf },
            body: JSON.stringify({ expectedVersion: 1, outcome: 'NO_CHARGE', departureConfirmed: true }),
          })
        ).status,
      ).toBe(409);

      const t3Req = waiterPage.locator('section').filter({ hasText: /Table T3 · Water/ }).filter({ has: waiterPage.getByRole('button', { name: 'Complete' }) }).last();
      await expect(t3Req).toBeVisible({ timeout: 12_000 });
      await t3Req.getByRole('button', { name: 'Complete' }).click();
      await expect(waiterPage.getByText(/Service request completed/i)).toBeVisible({ timeout: 12_000 });
      recordCp('CP05', '4-station preparation, serving & service requests', cpStart, 'Partial-serve blocker, served waiver & Water lifecycle pass');

      // CP06: Concurrent T8 availability guards + T4-A uncertainty -> FAILED -> UNPAID_EXCEPTION closure & T6 Family A/B turnover
      cpStart = Date.now();
      await expect(g8.page.getByText(/Table T8/i).first()).toBeVisible({ timeout: 10_000 });
      await expect(g8.page.getByRole('button', { name: /^Customize and add / })).toHaveCount(0);
      expect((await fetch(`${cfg.baseUrl}/api/v1/guest/tables/${encodeURIComponent(qr.T8)}`)).status).toBe(200);
      expect((await fetch(`${cfg.baseUrl}/api/v1/guest/menu?qrId=${encodeURIComponent(qr.T8)}`)).status).toBe(200);
      const { cookieHeader: ownerCookie, csrfToken: ownerCsrf } = await extractAuthHeadersFromContext(ownerCtx, cfg.baseUrl, 'df_csrf');
      const t8Meta = JSON.parse(
        queryTestDbRaw(cfg.verifyDb, "SELECT row_to_json(t)::text FROM (SELECT id, version FROM restaurant_tables WHERE table_number='T8' LIMIT 1) t"),
      ) as { id: string; version: number };
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/admin/tables/${t8Meta.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json', cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
            body: JSON.stringify({ active: false, expectedVersion: t8Meta.version }),
          })
        ).status,
      ).toBe(200);
      expect((await fetch(`${cfg.baseUrl}/api/v1/guest/tables/${encodeURIComponent(qr.T8)}`)).status).toBe(404);
      const waiterId = queryTestDbRaw(cfg.verifyDb, "SELECT id FROM users WHERE login='waiter@ramanam.demo' LIMIT 1");
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/staff/sessions`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
            body: JSON.stringify({ tableId: t8Meta.id, guestCount: 2, primaryWaiterId: waiterId }),
          })
        ).status,
      ).toBe(409);
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/admin/tables/${t8Meta.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json', cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
            body: JSON.stringify({ active: true, expectedVersion: t8Meta.version + 1 }),
          })
        ).status,
      ).toBe(200);

      // T4-A payment uncertainty -> FAILED -> Cashier 403 -> Manager UNPAID_EXCEPTION
      await cashierPage.getByRole('button', { name: 'Select Table T4 bill' }).first().click();
      await expect(cashierPage.getByRole('heading', { name: /Table T4 — Bill review/ })).toBeVisible({ timeout: 12_000 });
      await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
      await expect(cashierPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 12_000 });
      await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
      await expect(cashierPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 12_000 });
      await cashierPage.getByRole('button', { name: 'External UPI', exact: true }).click();
      await cashierPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
      await cashierPage.getByRole('button', { name: /Record verified external payment/i }).click();
      await cashierPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
      await expect(cashierPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 12_000 });
      await expect(cashierPage.getByText(/External payment marked UNCERTAIN/i)).toBeVisible({ timeout: 12_000 });
      await cashierPage.getByRole('button', { name: 'Mark payment failed' }).click();
      await expect(cashierPage.getByText(/marked failed/i)).toBeVisible({ timeout: 12_000 });

      const { cookieHeader: cashierCookie, csrfToken: cashierCsrf } = await extractAuthHeadersFromContext(cashierCtx, cfg.baseUrl, 'df_csrf');
      const t4aMeta = JSON.parse(
        queryTestDbRaw(
          cfg.verifyDb,
          "SELECT row_to_json(x)::text FROM (SELECT ds.id AS session_id, ds.version AS session_ver, b.id AS bill_id, b.current_revision_id AS rev_id FROM dining_sessions ds JOIN bills b ON b.session_id=ds.id JOIN restaurant_tables rt ON rt.id=ds.table_id WHERE rt.table_number='T4' AND ds.status IN ('OPEN','CLOSING') LIMIT 1) x",
        ),
      ) as { session_id: string; session_ver: number; bill_id: string; rev_id: string };
      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/staff/sessions/${t4aMeta.session_id}/close`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: cashierCookie, 'x-csrf-token': cashierCsrf },
            body: JSON.stringify({ expectedVersion: t4aMeta.session_ver, outcome: 'UNPAID_EXCEPTION', reason: 'Unauthorized', departureConfirmed: true }),
          })
        ).status,
      ).toBe(403);
      const { cookieHeader: g4aCookie } = await extractAuthHeadersFromContext(g4a.context, cfg.baseUrl, 'df_guest_csrf');
      await managerPage.goto(`${cfg.baseUrl}/ops/waiter`);
      await managerPage.getByRole('button', { name: /^T4\b/ }).first().click();
      await managerPage.getByLabel('Confirm guests have departed the table').check();
      await managerPage.getByLabel('Close as UNPAID_EXCEPTION (manager/owner)').check();
      await managerPage.getByPlaceholder('Required reason for unpaid departure').fill('Guests left before completing UPI');
      await managerPage.getByRole('button', { name: /^Close as UNPAID_EXCEPTION$/i }).click();
      await expect(managerPage.getByText(/Table T4 session closed \(UNPAID_EXCEPTION\)/i)).toBeVisible({ timeout: 12_000 });
      await Promise.all([
        waiterPage.waitForResponse((r) => r.url().includes('/api/v1/staff/floor') && r.status() === 200, { timeout: 10_000 }).catch(() => null),
        waiterPage.getByRole('button', { name: 'Live floor' }).click(),
      ]);
      await waiterPage.getByRole('button', { name: /^T4\b/ }).first().click();
      await expect(waiterPage.getByRole('button', { name: /Mark table clean/i })).toBeVisible({ timeout: 10_000 });
      await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
      await expect(waiterPage.getByText(/Table T4 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 12_000 });
      await g4a.page.reload();
      await verifyGuestPrivacyAfterRevocation({ oldGuestPage: g4a.page, baseUrl: cfg.baseUrl, oldGuestCookie: g4aCookie, tableQr: qr.T4 });

      // T6 Family A cash settlement -> held pre-closure /guest/orders & Waiter2 floor -> close/clean -> Family B half-up UPI
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T6', { method: 'CASH', cashTenderRupees: '200' });
      const { cookieHeader: g6aCookie } = await extractAuthHeadersFromContext(g6a.context, cfg.baseUrl, 'df_guest_csrf');
      let releaseHeldOrders!: () => void;
      const heldOrdersP = new Promise<void>((r) => {
        releaseHeldOrders = r;
      });
      let heldOrdersSeen!: () => void;
      const heldOrdersSeenP = new Promise<void>((r) => {
        heldOrdersSeen = r;
      });
      await g6a.page.route('**/api/v1/guest/orders*', async (route) => {
        if (route.request().method() === 'GET') {
          const res = await route.fetch();
          heldOrdersSeen();
          await heldOrdersP;
          await route.fulfill({ response: res });
        } else {
          await route.continue();
        }
      }, { times: 1 });
      await g6a.page.bringToFront();
      await g6a.page.getByRole('button', { name: /^Orders\b/ }).click();
      await g6a.page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
      await heldOrdersSeenP;

      let releaseHeldFloor!: () => void;
      const heldFloorP = new Promise<void>((r) => {
        releaseHeldFloor = r;
      });
      let heldFloorSeen!: () => void;
      const heldFloorSeenP = new Promise<void>((r) => {
        heldFloorSeen = r;
      });
      await waiter2Page.route('**/api/v1/staff/floor', async (route) => {
        if (route.request().method() === 'GET') {
          const res = await route.fetch();
          heldFloorSeen();
          await heldFloorP;
          await route.fulfill({ response: res });
        } else {
          await route.continue();
        }
      }, { times: 1 });
      await waiter2Page.getByRole('button', { name: 'Refresh' }).first().click();
      await heldFloorSeenP;

      await waiterCloseSettledAndCleanTable(waiterPage, 'T6');
      await expect(g6a.page.getByText(/This table is not open for ordering yet|session has ended|no active visit/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(g6a.page.getByText(/Verified table access active/i)).toHaveCount(0);
      const heldRespP = g6a.page.waitForResponse((res) => res.url().includes('/api/v1/guest/orders')).catch(() => null);
      releaseHeldOrders();
      await heldRespP;
      const cacheAfterHeld = await inspectGuestQueryCache(g6a.page);
      expect(cacheAfterHeld.queries.some((q) => q.key[0] === 'guest' && q.key[1] === 'orders' && q.hasData)).toBe(false);
      await g6a.page.reload();
      await verifyGuestPrivacyAfterRevocation({ oldGuestPage: g6a.page, baseUrl: cfg.baseUrl, oldGuestCookie: g6aCookie, tableQr: qr.T6 });
      releaseHeldFloor();
      recordCp('CP06', 'T8 guards, T4-A UNPAID_EXCEPTION & T6-A privacy flush', cpStart, 'Privacy & held stale responses blocked under active dining load');

      // CP07: Overlapping T4-B & T6-B replacement visits + Cashier settlements for T1, T2, T3, T5
      cpStart = Date.now();
      await waiterActivateTable(waiterPage, 'T4', { guestCount: 2 });
      await waiterActivateTable(waiterPage, 'T6', { guestCount: 2 });
      const g6b = await openGuestContext(browser, cfg, { label: 'Master-G6B', qrId: qr.T6, diagnostics });
      guestContexts.push(g6b.context);

      // T1 Guest requests BILL -> Cashier CASH 500
      await g1.page.getByRole('button', { name: /^Bill$/ }).click();
      await expect(g1.page.getByText('₹441.00').first()).toBeVisible({ timeout: 12_000 });
      await g1.page.getByRole('button', { name: 'Request bill' }).click();
      await expect(g1.page.getByText(/Bill preparation is underway/i).first()).toBeVisible({ timeout: 12_000 });
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T1', { method: 'CASH', cashTenderRupees: '500', expectClosing: true });

      // T2 UPI_EXTERNAL
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T2', { method: 'UPI_EXTERNAL', externalRef: 'UPI-M2G-T2' });

      // T3 CASH 200 (after pre-prep, post-prep & served waivers)
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T3', { method: 'CASH', cashTenderRupees: '200' });

      // T5 CARD_EXTERNAL
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T5', { method: 'CARD_EXTERNAL', externalRef: 'CARD-M2G-T5' });

      // T4-B & T6-B complete prep/serve while historical T4-A UNPAID_EXCEPTION sits in Cashier queue
      await waiterPlacePosOrder(waiterPage, 'T4', [{ name: 'Plain Dosa', qty: 1 }]);
      await guestAddSimpleOrConfiguredDish(g6b.page, 'Butter Idli', { qty: 1 });
      await guestSubmitCartOrder(g6b.page);
      await waiterConfirmNextQrOrderForTable(waiterPage, 'T6');
      await kitchenCompleteStationTaskForTable(kitchenDosaPage, 'Dosa', 'T4', 'Plain Dosa');
      await kitchenCompleteStationTaskForTable(kitchenPrimaryPage, 'Idli & Steaming', 'T6', 'Butter Idli');
      await waiterServeReadyItemForTable(waiterPage, 'T4', 'Plain Dosa');
      await waiterServeReadyItemForTable(waiterPage, 'T6', 'Butter Idli');

      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T4', { method: 'CASH', cashTenderRupees: '150', billFilterText: /136\.50/ });
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T6', { method: 'UPI_EXTERNAL', externalRef: 'UPI-M2G-T6B' });

      const shotCp07 = `${cfg.shotDir}/master-cp07-cashier-queue-before-t4a-recovery-1440.png`;
      await cashierPage.screenshot({ path: shotCp07 });
      screenshots.push(shotCp07);

      // T7 reconnect convergence -> settle CASH 200
      await g7.context.setOffline(false);
      await g7.page.reload();
      await expect(g7.page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
      await g7.page.getByRole('button', { name: /^Orders\b/ }).click();
      await expect(g7.page.getByText(/SERVED/i).first()).toBeVisible({ timeout: 12_000 });
      await cashierCheckoutFinalizeAndSettle(cashierPage, 'T7', { method: 'CASH', cashTenderRupees: '200' });
      recordCp('CP07', 'Multi-table settlement, T4-B/T6-B & T7 reconnect', cpStart, 'T1..T7, T4-B & T6-B settled under concurrent load');

      // CP08: Close/clean remaining open tables + Cashier 403/409 historical settle + Manager recovers T4-A
      cpStart = Date.now();
      const { cookieHeader: g1Cookie } = await extractAuthHeadersFromContext(g1.context, cfg.baseUrl, 'df_guest_csrf');
      for (const tbl of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const) {
        await waiterCloseSettledAndCleanTable(waiterPage, tbl);
      }
      await g1.page.reload();
      await verifyGuestPrivacyAfterRevocation({ oldGuestPage: g1.page, baseUrl: cfg.baseUrl, oldGuestCookie: g1Cookie, tableQr: qr.T1 });

      expect(
        (
          await fetch(`${cfg.baseUrl}/api/v1/billing/bills/${t4aMeta.bill_id}/settle`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              cookie: cashierCookie,
              'x-csrf-token': cashierCsrf,
              'idempotency-key': crypto.randomUUID(),
            },
            body: JSON.stringify({ billRevisionId: t4aMeta.rev_id, method: 'CASH', amountMinor: '23100', cashTenderMinor: '23100', outcome: 'CONFIRMED' }),
          })
        ).status,
      ).toBe(403);

      await managerPage.goto(`${cfg.baseUrl}/ops/cashier`);
      await managerPage.getByRole('button', { name: 'Select Table T4 bill' }).filter({ hasText: /UNPAID_EXCEPTION/ }).first().click();
      await expect(managerPage.getByText(/Historical closed visit · Outcome: UNPAID_EXCEPTION/i)).toBeVisible({ timeout: 12_000 });
      await managerPage.getByRole('button', { name: 'External Card', exact: true }).click();
      await managerPage.getByRole('button', { name: 'Verified', exact: true }).click();
      await managerPage.getByPlaceholder('Card terminal batch / RRN').fill('CARD-M2G-T4A-REC');
      await managerPage.getByLabel(/I have verified full payment receipt/i).check();
      await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
      await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
      await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 12_000 });

      const shotCp08 = `${cfg.shotDir}/master-cp08-manager-recovered-t4a-1440.png`;
      await managerPage.screenshot({ path: shotCp08 });
      screenshots.push(shotCp08);
      recordCp('CP08', 'Full floor clean turnover & T4-A historical recovery', cpStart, '9th effective receipt issued via Manager recovery');

      // CP09: Final Floor, Ledger & Zero-Discrepancy Financial Reconciliation
      cpStart = Date.now();
      await Promise.all([
        waiterPage.waitForResponse((r) => r.url().includes('/api/v1/staff/floor') && r.status() === 200, { timeout: 10_000 }).catch(() => null),
        waiterPage.getByRole('button', { name: 'Live floor' }).click(),
      ]);
      for (const tbl of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'] as const) {
        await expect(waiterPage.getByRole('button', { name: new RegExp(`^${tbl} AVAILABLE`) })).toBeVisible({ timeout: 10_000 });
      }
      const shotCp09 = `${cfg.shotDir}/master-cp09-final-floor-all-available-1440.png`;
      await waiterPage.screenshot({ path: shotCp09 });
      screenshots.push(shotCp09);

      perSessionChecks = [
        assertExpectedFinancialMatch(cfg.verifyDb, 'T1', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T2', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T3', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T4-A', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T4-B', 1),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T5', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T6-A', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T6-B', 1),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T7', 0),
        assertExpectedFinancialMatch(cfg.verifyDb, 'T8', 0),
      ];
      masterLedger = assertMasterFinancialLedgerExact(cfg.verifyDb);

      expect(diagnostics.pageErrors, `Page errors: ${diagnostics.pageErrors.join(' | ')}`).toHaveLength(0);
      expect(diagnostics.consoleErrors, `Console errors: ${diagnostics.consoleErrors.join(' | ')}`).toHaveLength(0);
      expect(diagnostics.http5xx, `HTTP 5xx errors: ${diagnostics.http5xx.join(' | ')}`).toHaveLength(0);
      recordCp('CP09', 'Exact minor-unit financial reconciliation & diagnostics', cpStart, `Payable=${masterLedger.actual.payableMinor}, discrepancy=0`);

      writeReports('PASS');
    } catch (error) {
      writeReports('FAIL', error);
      throw error;
    } finally {
      await Promise.all([
        ownerCtx.close(),
        managerCtx.close(),
        waiterCtx.close(),
        cashierCtx.close(),
        kitchenPrimaryCtx.close(),
        kitchenDosaCtx.close(),
        waiter2Ctx.close(),
        ...guestContexts.map((c) => c.close()),
      ]);
    }
  });
});
