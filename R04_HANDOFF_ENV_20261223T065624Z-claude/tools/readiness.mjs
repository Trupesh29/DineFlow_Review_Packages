// R04 handoff environment readiness probe (loopback only; no LAN exposure).
// 1 listeners bound to 127.0.0.1 only; 2 health over HTTP and HTTPS; 3 sign-in for all 6 synthetic accounts;
// 4 secure context: HTTPS gives crypto.randomUUID + Web Locks; plain HTTP on a non-loopback host name does NOT
//   (simulated with Chromium host-resolver mapping, still 127.0.0.1, no LAN); 5 HTTPS end-to-end smoke on T8:
//   guest first order, waiter accepts, guest becomes verified. The caller restores the seed baseline afterwards.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const PKG = 'F:/DineFlow-Review-Packages/R04_HANDOFF_ENV_20261223T065624Z-claude';
const OUT = `${PKG}/evidence/readiness.json`;
const { chromium } = createRequire('F:/DineFlow/package.json')('@playwright/test');
const s = JSON.parse(readFileSync(`${PKG}/runtime/secrets.json`, 'utf8'));
const HTTP = 'http://127.0.0.1:8118';
const HTTPS = 'https://127.0.0.1:8463';
const res = { checks: [] };
let failed = 0;
const check = (name, ok, detail) => { res.checks.push({ name, passed: Boolean(ok), detail }); if (!ok) failed += 1; writeFileSync(OUT, JSON.stringify(res, null, 2)); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const sql = (q) => execFileSync('docker', ['exec', '-i', '-e', `PGPASSWORD=${s.role}`, 'dineflow-r04env-pg-0656', 'psql', '-X', '-q', '-A', '-t', '-F', '|', '-h', '127.0.0.1', '-U', 'dineflow_r04env_rt', '-d', 'dineflow_verify_r04env_0656'], { input: q, encoding: 'utf8' }).trim();

try {
  const listen = execFileSync('powershell', ['-NoProfile', '-c', 'Get-NetTCPConnection -State Listen | ? { $_.LocalPort -in 5468,3068,8118,8463 } | % { "$($_.LocalAddress):$($_.LocalPort)" } | Sort-Object -Unique'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  check('all four ports bound to 127.0.0.1 only', listen.length === 4 && listen.every((l) => l.startsWith('127.0.0.1:')), listen);

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // self-signed disposable cert, loopback probe only
  const h1 = await fetch(`${HTTP}/api/v1/health/ready`);
  const h2 = await fetch(`${HTTPS}/api/v1/health/ready`);
  check('health ready over HTTP and HTTPS', h1.ok && h2.ok, { http: h1.status, https: h2.status });

  const accounts = ['owner', 'manager', 'waiter', 'cashier', 'kitchen', 'kitchen-dosa'].map((a) => `${a}@ramanam.demo`);
  const logins = {};
  let waiter = null;
  for (const login of accounts) {
    const r = await fetch(`${HTTPS}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: HTTPS }, body: JSON.stringify({ login, password: s.staff }) });
    const j = await r.json().catch(() => ({}));
    logins[login] = `${r.status}${j.user?.roles ? ' ' + JSON.stringify(j.user.roles) : ''}`;
    if (login.startsWith('waiter')) waiter = { csrf: j.csrfToken, cookie: (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; '), id: j.user?.id };
  }
  check('all six synthetic accounts sign in over HTTPS', Object.values(logins).every((v) => v.startsWith('200')), logins);

  const qr = Object.fromEntries(sql("SELECT table_number||'|'||qr_identifier FROM restaurant_tables ORDER BY table_number;").split(/\r?\n/).map((l) => l.split('|')));
  res.tables = qr;

  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP dineflow-lan.test 127.0.0.1'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${HTTPS}/guest/table/${qr.T8}`);
  const secure = await page.evaluate(() => ({ isSecureContext, randomUUID: typeof crypto.randomUUID, locks: typeof navigator.locks }));
  check('HTTPS guest page is a secure context (randomUUID + Web Locks available)', secure.isSecureContext && secure.randomUUID === 'function' && secure.locks === 'object', secure);
  const p2 = await ctx.newPage();
  await p2.goto(`http://dineflow-lan.test:8118/guest/table/${qr.T8}`);
  const insecure = await p2.evaluate(() => ({ isSecureContext, randomUUID: typeof crypto.randomUUID, locks: typeof navigator.locks }));
  check('plain HTTP on a non-loopback host is NOT a secure context (randomUUID missing): LAN must use HTTPS', !insecure.isSecureContext && insecure.randomUUID === 'undefined', insecure);
  await p2.close();

  // HTTPS end-to-end smoke on T8.
  const open = await fetch(`${HTTPS}/api/v1/staff/sessions`, { method: 'POST', headers: { 'content-type': 'application/json', origin: HTTPS, cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify({ tableId: sql("SELECT id FROM restaurant_tables WHERE table_number='T8';"), guestCount: 2, primaryWaiterId: waiter.id }) });
  check('waiter opens T8 over HTTPS', open.status === 201, { status: open.status });
  await page.reload();
  await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click();
  await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click();
  await page.getByRole('button', { name: /Add to order/ }).click();
  await page.getByRole('button', { name: /View cart/ }).click();
  const r0 = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Submit order/ }).click();
  const init = await r0;
  const body = await init.json();
  const acc = await fetch(`${HTTPS}/api/v1/staff/orders/${body.order.id}/accept`, { method: 'POST', headers: { 'content-type': 'application/json', origin: HTTPS, cookie: waiter.cookie, 'x-csrf-token': waiter.csrf }, body: JSON.stringify({ expectedVersion: body.order.version, verifyGuestCredentialId: body.credentialId, correlationRef: body.correlationRef }) });
  await page.getByText(/Verified table access active/).waitFor({ state: 'visible', timeout: 20000 });
  check('HTTPS guest order 201, waiter accept 200, phone becomes verified via realtime', init.status() === 201 && acc.status === 200, { order: init.status(), accept: acc.status });
  await browser.close();
} catch (e) { failed += 1; res.error = String(e?.stack ?? e).replace(s.staff, '<redacted>'); console.error(res.error); }
res.failed = failed;
writeFileSync(OUT, JSON.stringify(res, null, 2));
process.exitCode = failed ? 1 : 0;
