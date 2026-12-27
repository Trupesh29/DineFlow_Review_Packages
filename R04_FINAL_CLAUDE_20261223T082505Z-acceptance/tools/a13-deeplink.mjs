// A13 S4: after manager sign-out, deep-link / history-forward to the protected workspace.
import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, STAFF_PASS } from './lib.mjs';
const OUT = 'F:/DineFlow-Review-Packages/R04_FINAL_CLAUDE_20261223T082505Z-acceptance/evidence/a13-deeplink.json';
const b = await chromium.launch(); const res = { checks: [] }; let failed = 0;
const check = (n, ok, d) => { res.checks.push({ name: n, passed: Boolean(ok), detail: d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(d).slice(0, 500)}`); };
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const t0 = Date.now(); const log = [];
  page.on('response', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) log.push({ at: Date.now() - t0, m: r.request().method(), p: u.pathname, s: r.status() }); });
  await page.goto(`${ORIGIN}/ops/login`);
  await page.getByLabel('Email').fill('manager@ramanam.demo'); await page.getByLabel('Password', { exact: true }).fill(STAFF_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL(/\/ops\/owner/);
  await page.getByText('136.50').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /Sign out/ }).click(); await page.waitForURL(/\/ops\/login/);
  const mark = Date.now() - t0;
  await page.goto(`${ORIGIN}/ops/owner`);
  await page.waitForURL(/\/ops\/login/, { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 2000)); // measurement window
  const text = await page.evaluate(() => document.body.innerText);
  const after = log.filter((e) => e.at > mark);
  check('S4 deep link to /ops/owner after sign-out lands on /login with no private data and no protected 2xx', page.url().includes('/ops/login') && !text.includes('136.50') && !after.some((e) => /\/(billing|staff|kitchen|service|admin)\//.test(e.p) && e.s < 300), { url: page.url(), after });
  await page.goBack(); await new Promise((r) => setTimeout(r, 1500));
  const t2 = await page.evaluate(() => document.body.innerText);
  check('S4 history Back from there shows no private data', !t2.includes('136.50'), { url: page.url() });
} catch (e) { failed++; res.error = String(e?.stack ?? e).slice(0, 1500); console.error(res.error); }
finally { await b.close(); res.failed = failed; writeFileSync(OUT, JSON.stringify(res, null, 2)); process.exitCode = failed ? 1 : 0; }
