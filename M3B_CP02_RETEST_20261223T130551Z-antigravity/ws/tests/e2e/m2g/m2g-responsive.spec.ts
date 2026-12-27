import { expect, test, type Page } from '@playwright/test';
import {
  getM2gConfig,
  loginOpsActor,
  lookupTableQr,
  openGuestContext,
  waiterActivateTable,
  writeM2gReport,
} from './actors/actor-harness.ts';

interface ViewportSpec {
  width: number;
  height: number;
  label: string;
}

const VIEWPORTS: Record<string, ViewportSpec[]> = {
  Guest: [
    { width: 320, height: 640, label: '320px' },
    { width: 390, height: 844, label: '390px' },
    { width: 768, height: 1024, label: '768px' },
  ],
  Waiter: [
    { width: 320, height: 640, label: '320px' },
    { width: 390, height: 844, label: '390px' },
    { width: 768, height: 1024, label: '768px' },
    { width: 1024, height: 768, label: '1024px' },
    { width: 1440, height: 900, label: '1440px' },
  ],
  Kitchen: [
    { width: 768, height: 1024, label: '768px' },
    { width: 1024, height: 768, label: '1024px' },
    { width: 1440, height: 900, label: '1440px' },
    { width: 1920, height: 1080, label: '1920px' },
  ],
  Cashier: [
    { width: 390, height: 844, label: '390px' },
    { width: 768, height: 1024, label: '768px' },
    { width: 1024, height: 768, label: '1024px' },
    { width: 1440, height: 900, label: '1440px' },
  ],
  Manager: [
    { width: 390, height: 844, label: '390px' },
    { width: 768, height: 1024, label: '768px' },
    { width: 1440, height: 900, label: '1440px' },
  ],
  Owner: [
    { width: 390, height: 844, label: '390px' },
    { width: 768, height: 1024, label: '768px' },
    { width: 1024, height: 768, label: '1024px' },
    { width: 1440, height: 900, label: '1440px' },
    { width: 1920, height: 1080, label: '1920px' },
  ],
};

async function assertViewportClean(page: Page, role: string, spec: ViewportSpec) {
  await page.setViewportSize({ width: spec.width, height: spec.height });
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth <= overflow.innerWidth,
    `${role} @ ${spec.label} horizontal overflow: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`,
  ).toBe(true);

  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    window.scrollTo(0, 0);
  });
  await page.mouse.click(1, 1);
  await page.keyboard.press('Tab');
  const focusInfo = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) {
      return { ok: false, tag: el?.tagName ?? null };
    }
    const rect = el.getBoundingClientRect();
    return { ok: rect.width > 0 && rect.height > 0, tag: el.tagName };
  });
  expect(focusInfo.ok, `${role} @ ${spec.label} keyboard focus target missing`).toBe(true);

  const a11yBaseline = await page.evaluate(() => {
    const hasLandmark = Boolean(document.querySelector('main, header, [role="main"], [role="banner"]'));
    const headings = document.querySelectorAll('h1, h2, h3').length;
    const buttons = [...document.querySelectorAll('button')];
    const unlabeledButtons = buttons.filter((b) => {
      const r = b.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const label = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
      return label.length === 0;
    }).length;
    const clippedButtons = buttons.filter((b) => {
      const r = b.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.right <= window.innerWidth + 1) return false;
      let cur: HTMLElement | null = b.parentElement;
      while (cur) {
        const ox = window.getComputedStyle(cur).overflowX;
        if (ox === 'auto' || ox === 'scroll') return false;
        cur = cur.parentElement;
      }
      return true;
    }).length;
    return { hasLandmark, headings, unlabeledButtons, clippedButtons };
  });
  expect(a11yBaseline.hasLandmark && a11yBaseline.headings > 0, `${role} @ ${spec.label} missing landmark/heading`).toBe(true);
  expect(a11yBaseline.unlabeledButtons, `${role} @ ${spec.label} unlabeled button`).toBe(0);
  expect(a11yBaseline.clippedButtons, `${role} @ ${spec.label} clipped button beyond viewport`).toBe(0);
}

test.describe('M2G Ramanam — Cross-Role Responsive & UI Stabilization QA', () => {
  test.setTimeout(240_000);
  test.use({ actionTimeout: 15_000 });

  test('All role viewports (320/390/768/1024/1440/1920) have zero horizontal overflow, valid keyboard focus, and clean visual states', async ({
    browser,
  }) => {
    const cfg = getM2gConfig();
    const diagnostics = { pageErrors: [] as string[], consoleErrors: [] as string[], expectedConsoleErrors: [] as string[], http5xx: [] as string[] };
    const qrT1 = lookupTableQr(cfg.verifyDb, 'T1');

    const [owner, manager, waiter, cashier, kitchen] = await Promise.all([
      loginOpsActor(browser, cfg, { label: 'Resp-Owner', email: 'owner@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Resp-Manager', email: 'manager@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Resp-Waiter', email: 'waiter@ramanam.demo', targetPath: '/ops/waiter', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Resp-Cashier', email: 'cashier@ramanam.demo', targetPath: '/ops/cashier', diagnostics }),
      loginOpsActor(browser, cfg, { label: 'Resp-Kitchen', email: 'kitchen@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
    ]);

    const guest = await openGuestContext(browser, cfg, { label: 'Resp-Guest', qrId: qrT1, diagnostics });
    const results: Array<{ role: string; viewport: string; status: 'PASS'; screenshot?: string; action?: string }> = [];
    const writeReport = (status: 'PASS' | 'FAIL', error?: unknown) => writeM2gReport(cfg.reportDir, 'responsive-qa-results.json', {
      schemaVersion: 1, sourceSha: cfg.sourceSha, runId: cfg.reportDir.split(/[\\/]/).at(-1), observedAt: new Date().toISOString(),
      status, totalChecks: results.length, expectedChecks: 24, results, diagnostics,
      ...(error ? { failure: error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500) } : {}),
    });

    try {
      // Seed one active table (T1) so Waiter/Guest show both active & empty tab views
      await waiterActivateTable(waiter.page, 'T1', { guestCount: 2 });
      await guest.page.reload();
      await expect(guest.page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 12_000 });

      for (const spec of VIEWPORTS.Guest) {
        await assertViewportClean(guest.page, 'Guest', spec);
        if (spec.width === 320 || spec.width === 768) {
          await guest.page.getByRole('button', { name: /^Orders/ }).click();
          await guest.page.getByRole('button', { name: 'Menu', exact: true }).click();
          await expect(guest.page.getByRole('heading', { name: 'Explore our menu' })).toBeVisible();
        }
        const shot = spec.width === 320 || spec.width === 390 ? `${cfg.shotDir}/resp-guest-${spec.width}.png` : undefined;
        if (shot) await guest.page.screenshot({ path: shot, fullPage: false });
        results.push({ role: 'Guest', viewport: spec.label, status: 'PASS', ...(shot ? { screenshot: shot } : {}), ...((spec.width === 320 || spec.width === 768) ? { action: 'Orders to Menu navigation' } : {}) });
      }

      for (const spec of VIEWPORTS.Waiter) {
        await assertViewportClean(waiter.page, 'Waiter', spec);
        if (spec.width === 320 || spec.width === 1440) {
          await waiter.page.getByRole('button', { name: /^T1 OCCUPIED/ }).click();
          await expect(waiter.page.getByText('T1', { exact: true }).first()).toBeVisible();
        }
        const shot = spec.width === 320 || spec.width === 390 || spec.width === 1440 ? `${cfg.shotDir}/resp-waiter-${spec.width}.png` : undefined;
        if (shot) await waiter.page.screenshot({ path: shot, fullPage: false });
        results.push({ role: 'Waiter', viewport: spec.label, status: 'PASS', ...(shot ? { screenshot: shot } : {}), ...((spec.width === 320 || spec.width === 1440) ? { action: 'Occupied table selection' } : {}) });
      }

      for (const spec of VIEWPORTS.Kitchen) {
        await assertViewportClean(kitchen.page, 'Kitchen', spec);
        if (spec.width === 768 || spec.width === 1440) {
          await kitchen.page.getByRole('tab', { name: /^Beverages/ }).click();
          await expect(kitchen.page.getByRole('tab', { name: /^Beverages/ })).toHaveAttribute('aria-selected', 'true');
        }
        const shot = spec.width === 768 || spec.width === 1440 ? `${cfg.shotDir}/resp-kitchen-${spec.width}.png` : undefined;
        if (shot) await kitchen.page.screenshot({ path: shot, fullPage: false });
        results.push({ role: 'Kitchen', viewport: spec.label, status: 'PASS', ...(shot ? { screenshot: shot } : {}), ...((spec.width === 768 || spec.width === 1440) ? { action: 'Station selection' } : {}) });
      }

      for (const spec of VIEWPORTS.Cashier) {
        await assertViewportClean(cashier.page, 'Cashier', spec);
        if (spec.width === 390 || spec.width === 1440) {
          await cashier.page.getByRole('tab', { name: /^Transactions/ }).click();
          await expect(cashier.page.getByRole('tab', { name: /^Transactions/ })).toHaveAttribute('aria-selected', 'true');
          await cashier.page.getByRole('tab', { name: /^Checkout queue/ }).click();
        }
        const shot = spec.width === 390 || spec.width === 1440 ? `${cfg.shotDir}/resp-cashier-${spec.width}.png` : undefined;
        if (shot) await cashier.page.screenshot({ path: shot, fullPage: false });
        results.push({ role: 'Cashier', viewport: spec.label, status: 'PASS', ...(shot ? { screenshot: shot } : {}), ...((spec.width === 390 || spec.width === 1440) ? { action: 'Transactions to checkout queue navigation' } : {}) });
      }

      for (const spec of VIEWPORTS.Manager) {
        await assertViewportClean(manager.page, 'Manager', spec);
        results.push({ role: 'Manager', viewport: spec.label, status: 'PASS' });
      }

      for (const spec of VIEWPORTS.Owner) {
        await assertViewportClean(owner.page, 'Owner', spec);
        const shot = spec.width === 390 || spec.width === 1920 ? `${cfg.shotDir}/resp-owner-${spec.width}.png` : undefined;
        if (shot) await owner.page.screenshot({ path: shot, fullPage: false });
        results.push({ role: 'Owner', viewport: spec.label, status: 'PASS', ...(shot ? { screenshot: shot } : {}) });
      }

      expect(diagnostics.pageErrors).toHaveLength(0);
      expect(diagnostics.consoleErrors).toHaveLength(0);
      expect(diagnostics.http5xx).toHaveLength(0);

      writeReport('PASS');
    } catch (error) {
      writeReport('FAIL', error);
      throw error;
    } finally {
      await Promise.all([
        owner.context.close(),
        manager.context.close(),
        waiter.context.close(),
        cashier.context.close(),
        kitchen.context.close(),
        guest.context.close(),
      ]);
    }
  });
});
