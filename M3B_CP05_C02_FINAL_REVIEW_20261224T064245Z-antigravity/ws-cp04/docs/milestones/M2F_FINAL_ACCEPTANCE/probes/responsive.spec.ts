import { expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const base = process.env.BASE_URL!;
const shots = process.env.M2F_SHOT_DIR!;
const results: unknown[] = [];

async function login(page: Page, role: string) {
  await page.goto(base + '/ops/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').fill(role + '@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(process.env.DEMO_STAFF_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp('/ops/' + (role === 'manager' ? 'owner' : role)));
}

async function measure(page: Page, view: string) {
  for (const width of [320, 390, 768, 779, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('main')).toBeVisible();
    const geometry = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    const buttons = page.locator('main button:visible:not([disabled])');
    const count = Math.min(await buttons.count(), 8);
    const controls = [];
    for (let i = 0; i < count; i++) {
      const button = buttons.nth(i);
      await button.scrollIntoViewIfNeeded();
      const control = await button.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        (element as HTMLElement).focus();
        return { text: (element.textContent ?? '').trim().slice(0, 65),
          centerReachable: !!hit && (hit === element || element.contains(hit)),
          hit: hit?.tagName + ':' + (hit?.textContent ?? '').trim().slice(0, 45),
          focused: document.activeElement === element };
      });
      let reachableAfterCenterScroll = control.centerReachable;
      if (!control.centerReachable) {
        reachableAfterCenterScroll = await button.evaluate((element) => {
          element.scrollIntoView({block:'center'});
          const box=element.getBoundingClientRect();
          const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
          return !!hit && (hit===element || element.contains(hit));
        });
      }
      controls.push({...control,reachableAfterCenterScroll});
    }
    results.push({ view, width, geometry, controls });
    if (width === 768 || width === 779) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(shots, view + '-' + width + '.png'), fullPage: true });
    }
  }
}

test('Responsive role views and active workflow controls', async ({ browser }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  const [waiter, kitchen, manager] = await Promise.all(contexts.map((c) => c.newPage()));
  try {
    await login(waiter, 'waiter');
    await waiter.getByRole('button', { name: /T1/ }).first().click();
    await waiter.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiter.getByText(/Table T1 activated/)).toBeVisible();
    await waiter.getByRole('button', { name: 'New POS order' }).click();
    await waiter.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
    await waiter.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiter.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiter.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
    await waiter.getByRole('button', { name: 'Live floor' }).click();
    await waiter.getByRole('button', { name: /T1/ }).first().click();
    await expect(waiter.getByRole('button', { name: 'Cancel item' })).toBeVisible();
    await measure(waiter, 'waiter-queued');
    await login(kitchen, 'kitchen');
    await kitchen.setViewportSize({ width: 320, height: 800 });
    await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchen.getByRole('button', { name: 'Report issue' }).first().click();
    await kitchen.getByPlaceholder(/Ingredient out of stock/i).fill('Responsive verification');
    await kitchen.getByRole('button', { name: 'Confirm block' }).click();
    await expect(kitchen.getByText('QUEUED · BLOCKED')).toBeVisible();
    await measure(kitchen, 'kitchen-blocked');
    await kitchen.getByRole('button', { name: 'Unblock task' }).click();
    await expect(kitchen.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled();
    await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
    await expect(kitchen.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible();
    await login(manager, 'manager');
    await manager.goto(base + '/ops/cashier', { waitUntil: 'domcontentloaded' });
    await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await measure(manager, 'manager-bill');
    await manager.getByRole('button', { name: 'Cancel item' }).first().click();
    await manager.getByPlaceholder('Reason for post-start or queued cancellation').fill('Equipment issue');
    await manager.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(manager.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({timeout:30000});
    await manager.screenshot({path:path.join(shots,'manager-post-start-cancel.png'),fullPage:true});
    await waiter.setViewportSize({width:390,height:844});
    await waiter.getByRole('button',{name:'Refresh'}).click();
    await waiter.getByLabel('Confirm guests have departed the table').check();
    await waiter.getByRole('button',{name:/Close session & move to CLEANING/i}).click();
    await expect(waiter.getByText(/Table T1 session closed \(NO_CHARGE\)/i)).toBeVisible();
    await waiter.screenshot({path:path.join(shots,'no-charge-390.png'),fullPage:true});
    await waiter.getByRole('button',{name:'Refresh'}).click();
    await waiter.getByRole('button',{name:/T1 CLEANING/i}).click();
    const firstClean = waiter.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/mark-clean'));
    await waiter.getByRole('button',{name:/Mark table clean/i}).click();
    const firstStatus = (await firstClean).status();
    let retryStatus: number | null = null;
    if (firstStatus === 409) {
      const refreshed = waiter.waitForResponse((r) => r.request().method() === 'GET' && r.url().endsWith('/staff/floor'));
      await waiter.getByRole('button',{name:'Refresh'}).click();
      await (await refreshed).finished();
      await waiter.waitForTimeout(500);
      const retry = waiter.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/mark-clean'));
      await waiter.getByRole('button',{name:/Mark table clean/i}).click();
      retryStatus = (await retry).status();
    }
    results.push({view:'mark-clean-390',firstStatus,retryStatus});
    await expect(waiter.getByRole('button',{name:/T1 AVAILABLE/i})).toBeVisible({timeout:30000});
  } finally {
    writeFileSync(path.join(shots, '../responsive.json'), JSON.stringify(results, null, 2));
    for (const context of contexts) await context.close();
  }
});
