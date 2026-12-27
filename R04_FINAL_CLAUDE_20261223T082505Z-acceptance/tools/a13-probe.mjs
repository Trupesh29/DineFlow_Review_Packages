// A13: what the operations app requests during and after staff sign-out, and whether anything private
// survives it. Real Chromium against the owned loopback runtime. No code changes, no sleeps used as fixes:
// fixed observation windows are measurement only. Cookies/CSRF are never recorded.
import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, STAFF_PASS } from './lib.mjs';

const OUT = 'F:/DineFlow-Review-Packages/R04_FINAL_CLAUDE_20261223T082505Z-acceptance/evidence/a13-probe.json';
const res = { candidate: '469ebadd5271a622ea0c83f8c7517f015b1380f7', startedAt: new Date().toISOString(), scenarios: {}, checks: [] };
let failed = 0;
const save = () => writeFileSync(OUT, JSON.stringify(res, null, 2));
const check = (name, ok, detail) => { res.checks.push({ name, passed: Boolean(ok), detail }); if (!ok) failed++; save(); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail).slice(0, 600)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn().catch(() => false); if (v) return v; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 50)); } };
const observe = (ms) => new Promise((r) => setTimeout(r, ms)); // measurement window only

function instrument(page, t0) {
  const log = [];
  const rel = () => Date.now() - t0;
  const byReq = new Map();
  page.on('request', (r) => { const u = new URL(r.url()); if (!u.pathname.startsWith('/api/')) return; const e = { m: r.method(), p: u.pathname + (u.search ? '?…' : ''), start: rel(), end: null, status: null }; byReq.set(r, e); log.push(e); });
  page.on('response', (r) => { const e = byReq.get(r.request()); if (e) e.status = r.status(); });
  page.on('requestfinished', (r) => { const e = byReq.get(r); if (e) e.end = rel(); });
  page.on('requestfailed', (r) => { const e = byReq.get(r); if (e) { e.end = rel(); e.failed = r.failure()?.errorText ?? 'failed'; } });
  const events = [];
  page.on('websocket', (ws) => ws.on('framereceived', (f) => { const s = String(f.payload); const m = s.match(/"(staff\.revoked|staff\.stations_updated|df:invalidation)"/); if (m) events.push({ at: rel(), event: m[1] }); }));
  const errors = [];
  page.on('pageerror', (e) => errors.push({ at: rel(), text: String(e.message).slice(0, 200) }));
  page.on('console', (m) => { if (m.type() === 'error') errors.push({ at: rel(), console: m.text().slice(0, 160) }); });
  return { log, events, errors, rel };
}

async function uiLogin(page, who) {
  await page.goto(`${ORIGIN}/ops/login`);
  await page.getByLabel('Email').fill(who);
  await page.getByLabel('Password', { exact: true }).fill(STAFF_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/ops\/(waiter|kitchen|cashier|owner)/, { timeout: 15000 });
}
const bodyText = (page) => page.evaluate(() => document.body.innerText);
let BILL_MARKERS = [];
const ONLY = process.argv[2] ?? 'S1,S2,S3';
const PROTECTED = /^\/api\/v1\/(billing|staff|kitchen|service|admin)\//;

const browser = await chromium.launch();
try {
  // Fixture: an accepted POS order on T1 so the manager's billing queue holds private data.
  const waiter = await login('waiter@ramanam.demo');
  const t1 = sql("SELECT id FROM restaurant_tables WHERE table_number='T1';");
  const s = (await waiter.post('/staff/sessions', { tableId: t1, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID())).json;
  const [itemId, pv] = sql("SELECT id||'|'||pricing_version FROM menu_items WHERE name='Plain Dosa' LIMIT 1;").split('|');
  const pos = await waiter.post(`/staff/sessions/${s.id}/pos-orders`, { items: [{ menuItemId: itemId, quantity: 1, expectedPricingVersion: Number(pv) }] }, crypto.randomUUID());
  const marker = pos.json.displayNumber;
  check('fixture: T1 visit with accepted POS order', pos.status === 201, { marker });

  // ---------- S1: normal manager sign-out from the billing view ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const t0 = Date.now();
    const ins = instrument(page, t0);
    await uiLogin(page, 'manager@ramanam.demo');
    const visible = await until(async () => (await bodyText(page)).includes('T1'), 15000);
    const before = await bodyText(page);
    const markers = ['T1', marker, '₹130', '136.50', '130.00'].filter((m) => before.includes(m));
    BILL_MARKERS = ['136.50', '130.00', marker].filter((m) => before.includes(m));
    res.billMarkers = BILL_MARKERS;
    check('S1 manager sees private billing data before sign-out', visible && markers.length > 0, { markers });
    await observe(1500);
    const click = ins.rel();
    await page.getByRole('button', { name: /Sign out/ }).click();
    await page.waitForURL(/\/ops\/login/, { timeout: 15000 });
    const atLogin = ins.rel();
    await page.getByLabel('Email').waitFor({ state: 'visible' });
    await observe(6000);
    const after = await bodyText(page);
    const logoutReq = ins.log.find((e) => e.p === '/api/v1/auth/logout');
    const post = ins.log.filter((e) => e.start >= click);
    res.scenarios.S1 = { click, atLogin, logout: logoutReq, socketEvents: ins.events.filter((e) => e.at >= click - 50), requestsFromClick: post, errors: ins.errors };
    const unauthorized = post.filter((e) => e.status === 401);
    const protected2xx = post.filter((e) => PROTECTED.test(e.p) && e.status >= 200 && e.status < 300 && e.start > (logoutReq?.end ?? click));
    const lateRequests = post.filter((e) => e.start > atLogin + 1000 && e.p !== '/api/v1/auth/me');
    check('S1 logout POST succeeds', logoutReq?.status && logoutReq.status < 300, logoutReq);
    check('S1 reaches /login; no private data left in the DOM', BILL_MARKERS.length > 0 && markers.every((m) => !after.includes(m)), { billMarkers: BILL_MARKERS, leftover: markers.filter((m) => after.includes(m)) });
    check('S1 no protected 2xx response for a request started after logout completed', protected2xx.length === 0, protected2xx);
    check('S1 no retry loop: no protected request starts >1s after reaching /login', lateRequests.length === 0, lateRequests);
    check('S1 401 count is bounded (<= 4) and classified', unauthorized.length <= 4, unauthorized.map((e) => ({ p: e.p, start: e.start, end: e.end, vsLogoutEnd: logoutReq ? e.start - logoutReq.end : null })));
    check('S1 no uncaught page exception', !ins.errors.some((e) => e.text), ins.errors);
    // Back navigation after sign-out.
    const backStart = ins.rel();
    await page.goBack().catch(() => {});
    await observe(3000);
    const backReqs = ins.log.filter((e) => e.start >= backStart);
    const backText = await bodyText(page);
    check('S1 browser Back after sign-out shows no private data and gets no protected 2xx', !backText.includes(marker) && !backReqs.some((e) => PROTECTED.test(e.p) && e.status >= 200 && e.status < 300), { url: page.url(), backReqs });
    await ctx.close();
  }

  // ---------- S2: billing GET answered by the server before logout but delivered after it; then account switch ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const t0 = Date.now();
    const ins = instrument(page, t0);
    await uiLogin(page, 'manager@ramanam.demo');
    await until(async () => (await bodyText(page)).includes('T1'), 15000);
    let release; let held = 0; const heldStatuses = [];
    const gate = new Promise((r) => { release = r; });
    await page.route('**/api/v1/billing/bills', async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      held++;
      const resp = await route.fetch(); // reaches the server while the session is still valid
      heldStatuses.push(resp.status());
      await gate;
      return route.fulfill({ response: resp }).catch(() => {});
    });
    await page.reload();
    await until(async () => held >= 1, 10000);
    await until(async () => heldStatuses.length >= 1, 10000);
    const click = ins.rel();
    await page.getByRole('button', { name: /Sign out/ }).click();
    await page.waitForURL(/\/ops\/login/, { timeout: 15000 });
    const atLogin = ins.rel();
    release();
    await observe(3000);
    const afterRelease = await bodyText(page);
    check('S2 delayed 200 billing response (server answered before logout) delivered after sign-out does not reappear', heldStatuses[0] === 200 && !BILL_MARKERS.some((m) => afterRelease.includes(m)) && page.url().includes('/login'), { heldStatuses, held, onLogin: page.url().includes('/login'), leaked: BILL_MARKERS.filter((m) => afterRelease.includes(m)) });
    // Switch to a role without billing permission in the same tab.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const kStart = ins.rel();
    await page.getByLabel('Email').fill('kitchen@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(STAFF_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/ops\/kitchen/, { timeout: 15000 });
    await observe(2500);
    const kText = await bodyText(page);
    const kReqs = ins.log.filter((e) => e.start >= kStart);
    check('S2 kitchen account after manager sign-out: no manager billing data shown, no billing read', !BILL_MARKERS.some((m) => kText.includes(m)) && !kReqs.some((e) => e.p.startsWith('/api/v1/billing') && e.status === 200), { billingCalls: kReqs.filter((e) => e.p.startsWith('/api/v1/billing')) });
    await page.goto(`${ORIGIN}/ops/owner`);
    await observe(1500);
    check('S2 kitchen cannot open the owner/manager workspace', !page.url().includes('/ops/owner') || !(await bodyText(page)).includes(marker), { url: page.url() });
    // Kitchen signs out; cashier signs in while its own billing read is held: nothing stale may render meanwhile.
    await page.goto(`${ORIGIN}/ops/kitchen`);
    await page.getByRole('button', { name: /Sign out/ }).click();
    await page.waitForURL(/\/ops\/login/);
    let cashierHeld = false; let release2;
    const gate2 = new Promise((r) => { release2 = r; });
    await page.route('**/api/v1/billing/bills', async (route) => { cashierHeld = true; await gate2; return route.fallback().catch(() => {}); });
    await page.getByLabel('Email').fill('cashier@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(STAFF_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/ops\/cashier/, { timeout: 15000 });
    await until(async () => cashierHeld, 10000);
    await observe(1500);
    const whileHeld = await bodyText(page);
    release2();
    const fresh = await until(async () => BILL_MARKERS.length > 0 && (await bodyText(page)).includes(BILL_MARKERS[0]), 15000);
    check('S2 cashier: no stale billing data before its own read completes; fresh data afterwards', cashierHeld && !BILL_MARKERS.some((m) => whileHeld.includes(m)) && fresh, { cashierHeld, staleShown: BILL_MARKERS.filter((m) => whileHeld.includes(m)), fresh: Boolean(fresh) });
    res.scenarios.S2 = { click, atLogin, heldStatuses, requests: ins.log, socketEvents: ins.events, errors: ins.errors };
    check('S2 no uncaught page exception', !ins.errors.some((e) => e.text), ins.errors.filter((e) => e.text));
    await ctx.close();
  }

  // ---------- S3: server-side authorization after sign-out (API, no browser) ----------
  {
    const m = await login('manager@ramanam.demo');
    const ok = await m.get('/billing/bills');
    const out = await m.post('/auth/logout', {});
    const replay = await m.get('/billing/bills');
    const me = await m.get('/auth/me');
    check('S3 old manager cookie is refused after logout (no authorization weakening)', ok.status === 200 && out.status < 300 && replay.status === 401 && me.status === 401, { before: ok.status, logout: out.status, replayBills: replay.status, replayMe: me.status });
  }
} catch (e) { failed++; res.error = String(e?.stack ?? e).slice(0, 2000); console.error(res.error); }
finally { await browser.close(); res.failed = failed; res.completedAt = new Date().toISOString(); save(); process.exitCode = failed ? 1 : 0; }
