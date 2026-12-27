// R04_I_CLAUDE independent probe: Staff POS lost answer, then switch to another table's tab and back.
// Expect: the other table is not blocked and can order normally; returning to the first table still
// blocks a re-entered order until it is checked; nothing is sent twice. Tablet width 1024x768.
import { writeFileSync } from 'node:fs';
import { chromium, login, sql, staffLoginUI } from './lib.mjs';

const OUT = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/evidence/pos-switch-independent.json';
const res = { checks: [] };
let failed = 0;
const check = (name, ok, detail) => { res.checks.push({ name, passed: Boolean(ok), detail }); if (!ok) failed += 1; writeFileSync(OUT, JSON.stringify(res, null, 2)); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn().catch(() => false); if (v) return v; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 100)); } };

const waiter = await login('waiter@ramanam.demo');
const open = async (t) => (await waiter.post('/staff/sessions', { tableId: sql(`SELECT id FROM restaurant_tables WHERE table_number='${t}';`), guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID())).json;
const a = await open('T7');
const b = await open('T8');
const count = (sid) => ({ orders: Number(sql(`SELECT count(*) FROM orders WHERE session_id='${sid}';`)), qty: Number(sql(`SELECT coalesce(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sid}';`)), subtotal: Number(sql(`SELECT subtotal_minor FROM bills WHERE session_id='${sid}';`) || 0) });
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await staffLoginUI(page, 'waiter@ramanam.demo');
  await page.getByRole('button', { name: /^POS\b/ }).click();
  const table = page.getByRole('combobox', { name: /Active table/ });
  const add = async () => { await page.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click(); const d = page.getByRole('dialog'); if (await d.isVisible().catch(() => false)) await d.getByRole('button', { name: 'Add to order' }).click(); };
  const confirm = page.getByRole('button', { name: /Confirm & send to kitchen/ });

  await table.selectOption(a.id);
  await add();
  let lost = null;
  await page.route(`**/api/v1/staff/sessions/${a.id}/pos-orders`, async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    const r = await route.fetch(); lost = r.status(); return route.abort('failed');
  });
  await until(async () => confirm.isEnabled());
  await confirm.click();
  await until(async () => lost !== null);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  check('T7 POS order committed, answer lost', lost === 201 && count(a.id).orders === 1, { lost, t7: count(a.id) });

  await table.selectOption(b.id);
  const warnOnB = await page.getByText(/An order for this table was not confirmed/).isVisible();
  await add();
  await until(async () => confirm.isEnabled(), 8000);
  const bEnabled = await confirm.isEnabled();
  await confirm.click();
  await until(async () => count(b.id).orders === 1);
  check('T8 is not blocked by T7 and orders normally', !warnOnB && bEnabled && count(b.id).orders === 1 && count(a.id).orders === 1, { warnOnB, bEnabled, t8: count(b.id), t7: count(a.id) });

  await table.selectOption(a.id);
  const warnBack = await until(async () => page.getByText(/An order for this table was not confirmed/).isVisible(), 5000);
  await add();
  await page.getByRole('button', { name: '+', exact: true }).click();
  check('back on T7: warning shown, re-entered larger order cannot be sent', Boolean(warnBack) && (await confirm.isDisabled()) && count(a.id).orders === 1, { warnBack, disabled: await confirm.isDisabled(), t7: count(a.id) });
  await page.getByRole('button', { name: 'Check earlier order', exact: true }).click();
  await until(async () => page.getByText(/was received and is with the kitchen/).isVisible());
  const leftover = await page.getByText(/What is left in the current order has not been sent/).isVisible();
  check('check reports T7 order received and asks about the remainder, no mutation', leftover && count(a.id).orders === 1 && count(a.id).qty === 1, { leftover, t7: count(a.id) });
  await page.getByRole('button', { name: 'Remove them', exact: true }).click();
  check('Remove them leaves T7 with exactly the one order (13000) and T8 with one (13000)', count(a.id).orders === 1 && count(a.id).subtotal === 13000 && count(b.id).subtotal === 13000 && errors.length === 0, { t7: count(a.id), t8: count(b.id), errors });
  await ctx.close();
} catch (e) { failed += 1; res.error = String(e?.stack ?? e); console.error(res.error); }
finally { await browser.close(); res.failed = failed; writeFileSync(OUT, JSON.stringify(res, null, 2)); process.exitCode = failed ? 1 : 0; }
