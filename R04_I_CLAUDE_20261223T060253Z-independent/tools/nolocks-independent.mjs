// R04_I_CLAUDE independent probe: two tabs of one browser WITHOUT Web Locks (navigator.locks removed,
// as on plain HTTP over a LAN address). Holds are explicit and released by the script, never timers.
// A: tab 1's order is held before reaching the server; tab 2 submits the same cart -> same key, one order.
// B: tab 1's order is held before reaching the server; tab 2 checks it -> key voided; tab 2 resends;
//    tab 1's late original is refused -> exactly one order.
import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, tableQr } from './lib.mjs';

const OUT = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/evidence/nolocks-independent.json';
const res = { checks: [] };
let failed = 0;
const check = (name, ok, detail) => { res.checks.push({ name, passed: Boolean(ok), detail }); if (!ok) failed += 1; writeFileSync(OUT, JSON.stringify(res, null, 2)); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn().catch(() => false); if (v) return v; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 100)); } };

const waiter = await login('waiter@ramanam.demo');
const browser = await chromium.launch();
try {
  for (const [scenario, table] of [['A', 'T5'], ['B', 'T6']]) {
    const tableId = sql(`SELECT id FROM restaurant_tables WHERE table_number='${table}';`);
    const s = await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
    const sid = s.json.id;
    const orders = () => Number(sql(`SELECT count(*) FROM orders WHERE session_id='${sid}';`));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined, configurable: true }); });
    const t1 = await ctx.newPage();
    const url = `${ORIGIN}/guest/table/${tableQr(table)}`;
    await t1.goto(url);
    const noLocks = await t1.evaluate(() => navigator.locks === undefined);
    // Approved visit first (initial order accepted) so the held order is an ADDITIONAL one.
    const add = async (p) => { await p.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click(); await p.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click(); await p.getByRole('button', { name: /Add to order/ }).click(); };
    await add(t1);
    await t1.getByRole('button', { name: /View cart/ }).click();
    const r0 = t1.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
    await t1.getByRole('button', { name: /Submit order/ }).click();
    const init = await (await r0).json();
    await waiter.post(`/staff/orders/${init.order.id}/accept`, { expectedVersion: init.order.version, verifyGuestCredentialId: init.credentialId, correlationRef: init.correlationRef });
    await t1.reload();
    await t1.getByText(/Verified table access active/).waitFor({ state: 'visible' });
    await add(t1);
    await t1.getByRole('button', { name: /View cart/ }).click();
    const t2 = await ctx.newPage();
    await t2.goto(url);
    await t2.getByText(/Verified table access active/).waitFor({ state: 'visible' });

    let releaseHeld; let heldKey = null; let lateAnswer = null;
    const gate = new Promise((r) => { releaseHeld = r; });
    const heldSeen = new Promise((resolve) => {
      t1.route('**/api/v1/guest/orders', async (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        heldKey = route.request().headers()['idempotency-key'];
        resolve();
        await gate;
        const resp = await route.fetch();
        lateAnswer = { status: resp.status(), body: await resp.json().catch(() => null) };
        return route.fulfill({ response: resp });
      });
    });
    const before = orders();
    await t1.getByRole('button', { name: /Submit order/ }).click();
    await heldSeen;
    await t2.getByRole('button', { name: /View cart|Review order/ }).click();
    const t2Keys = [];
    t2.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/guest/orders')) t2Keys.push(r.headers()['idempotency-key']); });

    if (scenario === 'A') {
      // Same cart in tab 2: Submit is allowed only as a repeat of tab 1's request.
      const submit = t2.getByRole('button', { name: /Submit order/ });
      const visible = await until(async () => (await submit.count()) > 0 && submit.isEnabled(), 8000);
      if (visible) {
        const resp = t2.waitForResponse((r) => r.url().endsWith('/guest/orders') && r.request().method() === 'POST');
        await submit.click();
        await resp;
      }
      releaseHeld();
      await until(async () => lateAnswer !== null);
      await until(async () => orders() === before + 1, 5000);
      check(`A no-locks (${noLocks}): tab 2 resends the same cart under tab 1's key, one order`, noLocks && t2Keys.every((k) => k === heldKey) && orders() === before + 1,
        { noLocks, tab2SentSameKey: t2Keys.length ? t2Keys.every((k) => k === heldKey) : 'not sent', ordersAdded: orders() - before, lateStatus: lateAnswer?.status });
    } else {
      // Tab 2 checks the in-flight order before it reaches the server -> voided.
      const checkBtn = t2.getByRole('button', { name: 'Check earlier order' });
      await until(async () => checkBtn.isVisible(), 8000);
      const rec = t2.waitForResponse((r) => r.url().endsWith('/guest/orders/reconcile'));
      await checkBtn.click();
      const recBody = await (await rec).json();
      await until(async () => t2.getByText(/was not received and will not be placed/).isVisible(), 8000);
      const submit = t2.getByRole('button', { name: /Submit order/ });
      await until(async () => submit.isEnabled(), 8000);
      const resp = t2.waitForResponse((r) => r.url().endsWith('/guest/orders') && r.request().method() === 'POST');
      await submit.click();
      const sent = await resp;
      releaseHeld();
      await until(async () => lateAnswer !== null);
      await t1.waitForTimeout(500);
      check(`B no-locks (${noLocks}): check voids the in-flight key, late original refused, one order`,
        noLocks && recBody.outcome === 'NOT_COMMITTED' && sent.status() === 201 && t2Keys[0] !== heldKey && lateAnswer.status === 409 && lateAnswer.body?.error?.code === 'SUBMISSION_VOIDED' && orders() === before + 1,
        { noLocks, outcome: recBody.outcome, resent: sent.status(), newKey: t2Keys[0] !== heldKey, late: lateAnswer, ordersAdded: orders() - before });
      const t1State = await t1.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('dineflow-guest-submission-v1:')).map(([, v]) => JSON.parse(v).state));
      check('B tab 1 does not resend after its late refusal', orders() === before + 1, { t1State, ordersAdded: orders() - before });
    }
    await ctx.close();
  }
} catch (e) { failed += 1; res.error = String(e?.stack ?? e); console.error(res.error); }
finally { await browser.close(); res.failed = failed; writeFileSync(OUT, JSON.stringify(res, null, 2)); process.exitCode = failed ? 1 : 0; }
