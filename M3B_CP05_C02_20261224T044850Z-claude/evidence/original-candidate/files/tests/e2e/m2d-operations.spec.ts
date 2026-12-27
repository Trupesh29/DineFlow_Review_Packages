import { expect, test, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2D/screenshots';

test.describe('M2D Ramanam — Kitchen Preparation, Serving, Service Requests & Connected Operations', () => {
  test('Full Ramanam M2D lifecycle: M2C ₹745.50 setup, station KDS, live Socket.IO updates, serving, water request, BILL -> CLOSING, and responsive checks', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true });
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guestT2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const kitchenPage = await kitchenCtx.newPage();
    const guestPage = await guestCtx.newPage();
    const guestT2Page = await guestT2Ctx.newPage();
    const socketTrace: Record<string, { connected: boolean; eventTypes: string[] }> = {
      waiter: { connected: false, eventTypes: [] },
      kitchen: { connected: false, eventTypes: [] },
      guestT1: { connected: false, eventTypes: [] },
      guestT2: { connected: false, eventTypes: [] },
    };
    const observeSocket = (page: typeof waiterPage, key: keyof typeof socketTrace) => {
      page.on('websocket', (socket) => {
        if (!socket.url().includes('/socket.io/')) return;
        socketTrace[key].connected = true;
        socket.on('framereceived', ({ payload }) => {
          const frame = typeof payload === 'string' ? payload : payload.toString();
          for (const match of frame.matchAll(/"type"\s*:\s*"([^"]+)"/g)) {
            if (match[1]) socketTrace[key].eventTypes.push(match[1]);
          }
        });
      });
    };
    observeSocket(waiterPage, 'waiter');
    observeSocket(kitchenPage, 'kitchen');
    observeSocket(guestPage, 'guestT1');
    observeSocket(guestT2Page, 'guestT2');

    // 1. Fetch T1 QR via owner & verify Ramanam
    await waiterPage.goto(`${ORIGIN}/ops/login`);
    await waiterPage.getByLabel('Email').fill('owner@ramanam.demo');
    await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await waiterPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(waiterPage).toHaveURL(/\/ops\/owner/, { timeout: 10000 });
    const cfg = await waiterPage.evaluate(async () => {
      const r = await fetch('/api/v1/admin/config', { credentials: 'include' });
      return r.json() as Promise<{
        restaurant: { name: string; slug: string };
        tables: Array<{ id: string; tableNumber: string; qrIdentifier: string }>;
      }>;
    });
    expect(cfg.restaurant.slug).toBe('ramanam');
    const t1 = cfg.tables.find((t) => t.tableNumber === 'T1')!;
    const t2 = cfg.tables.find((t) => t.tableNumber === 'T2')!;
    await waiterPage.getByRole('button', { name: 'Sign out' }).click();

    // 2. Waiter logs in and activates T1
    await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
    await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await waiterPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 10000 });
    await waiterPage.getByRole('button', { name: /^T1\b/ }).click();
    await waiterPage.getByLabel('Number of guests').fill('2');
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T1 activated/)).toBeVisible({ timeout: 10000 });

    // 3. Kitchen user logs in -> sees station selector + Live connected
    await kitchenPage.goto(`${ORIGIN}/ops/login`);
    await kitchenPage.getByLabel('Email').fill('kitchen@ramanam.demo');
    await kitchenPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await kitchenPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(kitchenPage).toHaveURL(/\/ops\/kitchen/, { timeout: 10000 });
    await expect(kitchenPage.getByText('Live connected')).toBeVisible({ timeout: 10000 });

    // 4. Guest places QR Order 1 (2 x Masala Dosa + 1 x Fresh Lime Soda Sweet = ₹420 / ₹441)
    await guestPage.goto(`${ORIGIN}/guest/table/${t1.qrIdentifier}`);
    await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });

    await guestPage.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await guestPage.getByRole('button', { name: 'Increase quantity' }).click();
    await guestPage.getByRole('button', { name: /Add to order · ₹340/ }).click();

    await guestPage.getByRole('button', { name: 'Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)' }).click();
    await guestPage.getByRole('dialog').getByRole('radio', { name: /Sweet/ }).check();
    await guestPage.getByRole('button', { name: /Add to order · ₹80/ }).click();

    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order · ₹441\.00/ }).click();
    await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });

    // Waiter accepts QR Order 1
    await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

    // Guest completes promotion
    await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });

    // 5. Waiter places Staff POS order (South Indian Filter Coffee ₹80)
    await waiterPage.getByRole('button', { name: /^POS\b/ }).first().click();
    await waiterPage.getByLabel('Search POS menu').fill('South Indian Filter Coffee');
    await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
    await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
    await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });

    // 6. Approved guest submits Additional QR Order (1 x Thatte Idli ₹210)
    await guestPage.getByRole('button', { name: /^Menu$/ }).click();
    await guestPage.getByRole('button', { name: 'Customize and add Thatte Idli' }).click();
    await guestPage.getByRole('button', { name: /Add to order · ₹210/ }).click();
    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order/ }).click();
    await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });

    await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

    // 7. Kitchen sees tasks via Socket.IO / station tabs -> captures desktop & mobile screenshots
    await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
    await expect(kitchenPage.getByText(/2 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
    await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-desktop-1440.png`, fullPage: false });

    await kitchenPage.setViewportSize({ width: 390, height: 844 });
    await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-mobile-390.png`, fullPage: false });
    const touchStartButton = kitchenPage.getByRole('button', { name: 'Start preparing' }).first();
    const touchStartBounds = await touchStartButton.boundingBox();
    expect(touchStartBounds?.width).toBeGreaterThanOrEqual(44);
    expect(touchStartBounds?.height).toBeGreaterThanOrEqual(44);
    await touchStartButton.tap();
    await kitchenPage.setViewportSize({ width: 1440, height: 900 });

    // 8. Kitchen starts Masala Dosa -> Guest sees "Being prepared · Dosa" via Socket.IO without reload
    await expect(guestPage.getByText(/Being prepared · Dosa/)).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-preparing-390.png`, fullPage: false });

    // Kitchen marks Masala Dosa ready -> Guest sees "Ready for serving · Dosa"
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
    await expect(guestPage.getByText(/Ready for serving · Dosa/)).toBeVisible({ timeout: 10000 });
    await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-ready-1440.png`, fullPage: false });

    // Kitchen prepares & marks ready Beverages (Fresh Lime Soda + Filter Coffee) and Idli & Steaming (Thatte Idli)
    await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
    await expect(kitchenPage.getByText(/Fresh Lime Soda/).first()).toBeVisible({ timeout: 10000 });
    for (let i = 0; i < 2; i++) {
      await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
      await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
    }

    await kitchenPage.getByRole('tab', { name: /^Idli & Steaming\b/ }).click();
    await expect(kitchenPage.getByText(/Thatte Idli/).first()).toBeVisible({ timeout: 10000 });
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();

    // 9. Waiter opens Serving tab -> sees all 4 ready items -> serves all 4
    await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
    await expect(waiterPage.getByText(/2 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-serving-1440.png`, fullPage: false });

    await waiterPage.setViewportSize({ width: 390, height: 844 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-serving-390.png`, fullPage: false });
    await waiterPage.setViewportSize({ width: 1440, height: 900 });

    const serveBtns = waiterPage.getByRole('button', { name: 'Mark served' });
    await expect(serveBtns).toHaveCount(4, { timeout: 10000 });

    // Serve first item (Masala Dosa) -> Guest sees "Served · Dosa"
    await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
    await serveBtns.first().click();
    await expect(serveBtns).toHaveCount(3, { timeout: 10000 });
    await expect(guestPage.getByText(/Served · Dosa/)).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-served-390.png`, fullPage: false });

    // Serve remaining 3 items
    for (let remaining = 2; remaining >= 0; remaining--) {
      await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
      await serveBtns.first().click();
      await expect(serveBtns).toHaveCount(remaining, { timeout: 10000 });
    }
    await expect(waiterPage.getByText('No ready dishes awaiting serving right now.')).toBeVisible({ timeout: 10000 });

    // 10. Guest Service Requests -> WATER -> Waiter acknowledges & completes -> BILL -> CLOSING
    await guestPage.getByRole('button', { name: /^Service$/ }).click();
    await expect(guestPage.getByText('Table assistance')).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-service-390.png`, fullPage: false });

    await guestPage.getByRole('button', { name: 'Request', exact: true }).first().click();
    await expect(guestPage.getByText('Requested').first()).toBeVisible({ timeout: 10000 });

    await waiterPage.getByRole('button', { name: /^Requests/ }).first().click();
    await expect(waiterPage.getByText(/Table T1 · Water/)).toBeVisible({ timeout: 10000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-requests-1440.png`, fullPage: false });

    await waiterPage.getByRole('button', { name: 'Acknowledge' }).first().click();
    await expect(guestPage.getByText('Acknowledged').first()).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-request-ack-390.png`, fullPage: false });

    await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
    await expect(guestPage.getByText('Completed').first()).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-request-done-390.png`, fullPage: false });

    // Guest requests BILL -> session transitions to CLOSING
    await guestPage.getByRole('button', { name: 'Request bill' }).click();
    await expect(guestPage.getByText(/Bill preparation is underway/i)).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText(/Verified table access active/i)).toHaveCount(0);
    await expect(guestPage.getByText(/Your bill is being prepared/i)).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-bill-closing-390.png`, fullPage: false });

    // Waiter sees outstanding BILL request without generic Complete or Dismiss actions
    await expect(waiterPage.getByText(/Table T1 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
    await expect(waiterPage.getByText('Bill requested — awaiting cashier.')).toBeVisible({ timeout: 10000 });
    await expect(waiterPage.getByRole('button', { name: 'Complete' })).toHaveCount(0);
    await expect(waiterPage.getByRole('button', { name: 'Dismiss' })).toHaveCount(0);
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-bill-request-1440.png`, fullPage: false });

    // 11. T1 is CLOSING, but T2 remains independently usable and bills independently.
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /^T2\b/ }).click();
    await waiterPage.getByLabel('Number of guests').fill('1');
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T2 activated/)).toBeVisible({ timeout: 10000 });

    await guestT2Page.goto(`${ORIGIN}/guest/table/${t2.qrIdentifier}`);
    await expect(guestT2Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
    await guestT2Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await guestT2Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
    await guestT2Page.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guestT2Page);
    await guestT2Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
    await expect(guestT2Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guestT2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });

    await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
    await expect(guestT2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });

    await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
    await expect(kitchenPage.getByText(/1 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await expect(guestT2Page.getByText(/Being prepared · Dosa/)).toBeVisible({ timeout: 10000 });
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
    await expect(guestT2Page.getByText(/Ready for serving · Dosa/)).toBeVisible({ timeout: 10000 });

    await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
    await expect(waiterPage.getByText(/1 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
    await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
    await expect(guestT2Page.getByText(/Served · Dosa/)).toBeVisible({ timeout: 10000 });
    await guestT2Page.screenshot({ path: `${SHOT_DIR}/m2d-t2-served-390.png`, fullPage: false });

    await guestT2Page.getByRole('button', { name: /^Service$/ }).click();
    await guestT2Page.getByRole('button', { name: 'Request bill' }).click();
    await expect(guestT2Page.getByText(/Your bill is being prepared/i)).toBeVisible({ timeout: 10000 });
    await waiterPage.getByRole('button', { name: /^Requests/ }).first().click();
    await expect(waiterPage.getByText(/Table T1 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
    await expect(waiterPage.getByText(/Table T2 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
    await guestT2Page.screenshot({ path: `${SHOT_DIR}/m2d-t2-bill-closing-390.png`, fullPage: false });

    // 12. Responsive horizontal-overflow check across 320, 390, 768, 1024, 1440, 1920
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      for (const p of [guestPage, guestT2Page, waiterPage, kitchenPage]) {
        await p.setViewportSize(vp);
        const noOverflow = await p.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(noOverflow).toBe(true);
      }
    }

    expect(socketTrace.waiter.connected).toBe(true);
    expect(socketTrace.kitchen.connected).toBe(true);
    expect(socketTrace.guestT1.connected).toBe(true);
    expect(socketTrace.guestT2.connected).toBe(true);
    expect(socketTrace.guestT1.eventTypes).toContain('kitchen.task.started');
    expect(socketTrace.guestT2.eventTypes).toContain('kitchen.task.started');
    expect(socketTrace.waiter.eventTypes.length).toBeGreaterThan(0);
    expect(socketTrace.kitchen.eventTypes.length).toBeGreaterThan(0);
    await test.info().attach('authorized-socket-transport-and-events.json', {
      body: Buffer.from(JSON.stringify(socketTrace, null, 2)),
      contentType: 'application/json',
    });
    await writeFile(`${SHOT_DIR}/m2d-socket-event-trace.json`, `${JSON.stringify(socketTrace, null, 2)}\n`, 'utf8');

    await waiterCtx.close();
    await kitchenCtx.close();
    await guestCtx.close();
    await guestT2Ctx.close();
  });
});
