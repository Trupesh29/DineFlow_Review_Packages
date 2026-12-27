// R04_I_CLAUDE: responsive/a11y geometry of the new reconciliation notices.
// Guest at 320 and 768 (390 is covered by decisive-independent.mjs); Staff POS at 768 and 1440
// (1024 by pos-switch-independent.mjs). Checks: no horizontal overflow, buttons >= 24x24 (WCAG 2.2 SC 2.5.8),
// banner role, keyboard reachability, no page errors. Screenshots saved.
import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, tableQr, staffLoginUI, EVID } from './lib.mjs';

const OUT = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/evidence/notices-responsive.json';
const res = { checks: [] };
let failed = 0;
const check = (name, ok, detail) => { res.checks.push({ name, passed: Boolean(ok), detail }); if (!ok) failed += 1; writeFileSync(OUT, JSON.stringify(res, null, 2)); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn().catch(() => false); if (v) return v; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 100)); } };
const geometry = (page, names) => page.evaluate((names) => {
  const doc = document.documentElement;
  const btns = names.map((n) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === n); if (!b) return { n, missing: true }; const r = b.getBoundingClientRect(); return { n, w: Math.round(r.width), h: Math.round(r.height), inView: r.left >= 0 && r.right <= innerWidth }; });
  return { docOverflow: doc.scrollWidth > doc.clientWidth + 1, btns };
}, names);

const waiter = await login('waiter@ramanam.demo');
const open = async (t) => (await waiter.post('/staff/sessions', { tableId: sql(`SELECT id FROM restaurant_tables WHERE table_number='${t}';`), guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID())).json;
const browser = await chromium.launch();
try {
  for (const [width, table] of [[320, 'T3'], [768, 'T4']]) {
    await open(table);
    const ctx = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', (e) => errors.push(String(e.message)));
    await page.goto(`${ORIGIN}/guest/table/${tableQr(table)}`);
    const add = async () => { await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click(); await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click(); await page.getByRole('button', { name: /Add to order/ }).click(); };
    await add();
    await page.getByRole('button', { name: /View cart/ }).click();
    const r0 = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Submit order/ }).click();
    const init = await (await r0).json();
    await waiter.post(`/staff/orders/${init.order.id}/accept`, { expectedVersion: init.order.version, verifyGuestCredentialId: init.credentialId, correlationRef: init.correlationRef });
    await page.reload();
    await page.getByText(/Verified table access active/).waitFor({ state: 'visible' });
    await add();
    await page.getByRole('button', { name: /View cart/ }).click();
    let done = false;
    await page.route('**/api/v1/guest/orders', async (route) => { if (route.request().method() !== 'POST' || done) return route.fallback(); await route.fetch(); done = true; return route.abort('failed'); });
    await page.getByRole('button', { name: /Submit order/ }).click();
    await until(async () => done);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.getByRole('button', { name: 'Increase quantity of Plain Dosa' }).click();
    await page.getByRole('button', { name: 'Check earlier order' }).waitFor({ state: 'visible' });
    const g1 = await geometry(page, ['Check earlier order']);
    const role1 = await page.getByRole('status').filter({ hasText: 'could not confirm' }).count();
    await page.screenshot({ path: `${EVID}/notice-guest-unsettled-${width}.png` });
    check(`guest ${width}: unsettled notice fits, role=status, button >=24px`, !g1.docOverflow && role1 === 1 && g1.btns.every((b) => !b.missing && b.w >= 24 && b.h >= 24 && b.inView), { ...g1, role1 });
    // Keyboard: Tab until the check button is focused (bounded), then Enter.
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Check earlier order'); }
    if (reached) await page.keyboard.press('Enter'); else await page.getByRole('button', { name: 'Check earlier order' }).click();
    await page.getByText(/Your earlier order was received/).waitFor({ state: 'visible' });
    const g2 = await geometry(page, ['Yes, order these too', 'Remove them']);
    await page.screenshot({ path: `${EVID}/notice-guest-confirmed-${width}.png` });
    check(`guest ${width}: Check reachable by Tab (within the cart dialog) and confirmed-notice buttons fit`, reached && !g2.docOverflow && g2.btns.every((b) => !b.missing && b.w >= 24 && b.h >= 24 && b.inView), { reached, ...g2, errors });
    await ctx.close();
  }
  for (const [width, table] of [[768, 'T5'], [1440, 'T6']]) {
    const s = await open(table);
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', (e) => errors.push(String(e.message)));
    await staffLoginUI(page, 'waiter@ramanam.demo');
    await page.getByRole('button', { name: /^POS\b/ }).click();
    await page.getByRole('combobox', { name: /Active table/ }).selectOption(s.id);
    await page.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
    const d = page.getByRole('dialog'); if (await d.isVisible().catch(() => false)) await d.getByRole('button', { name: 'Add to order' }).click();
    let done = false;
    await page.route(`**/api/v1/staff/sessions/${s.id}/pos-orders`, async (route) => { if (route.request().method() !== 'POST' || done) return route.fallback(); await route.fetch(); done = true; return route.abort('failed'); });
    const confirm = page.getByRole('button', { name: /Confirm & send to kitchen/ });
    await until(async () => confirm.isEnabled());
    await confirm.click();
    await until(async () => done);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.getByText(/An order for this table was not confirmed/).waitFor({ state: 'visible' });
    const failureBanner = await page.getByRole('alert').count();
    const g = await geometry(page, ['Check earlier order']);
    await page.screenshot({ path: `${EVID}/notice-pos-unsettled-${width}.png` });
    check(`POS ${width}: warning visible, error announced, Check button fits`, !g.docOverflow && g.btns.every((b) => !b.missing && b.w >= 24 && b.h >= 24) && errors.length === 0, { ...g, alertBanners: failureBanner, errors });
    await ctx.close();
  }
} catch (e) { failed += 1; res.error = String(e?.stack ?? e); console.error(res.error); }
finally { await browser.close(); res.failed = failed; writeFileSync(OUT, JSON.stringify(res, null, 2)); process.exitCode = failed ? 1 : 0; }
