// Post-exposure check through the approved LAN origin (no data mutation except one staff sign-in).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import tls from 'node:tls';
import { createRequire } from 'node:module';

const PKG = 'F:/DineFlow-Review-Packages/R04_HANDOFF_ENV_20261223T065624Z-claude';
const IP = '10.214.128.35';
const ORIGIN = `https://${IP}:8463`;
const { chromium } = createRequire('F:/DineFlow/package.json')('@playwright/test');
const s = JSON.parse(readFileSync(`${PKG}/runtime/secrets.json`, 'utf8'));
const state = JSON.parse(readFileSync(`${PKG}/runtime/state.json`, 'utf8'));
const res = { at: new Date().toISOString(), checks: [] };
let failed = 0;
const check = (n, ok, d) => { res.checks.push({ name: n, passed: Boolean(ok), detail: d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(d)}`); };
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${what}`)), ms))]);

let browser;
try {
  const peer = await withTimeout(new Promise((resolve, reject) => {
    const sock = tls.connect({ host: IP, port: 8463, rejectUnauthorized: false, servername: undefined }, () => { const c = sock.getPeerCertificate(); sock.end(); resolve({ fp: c.fingerprint256, san: c.subjectaltname, validTo: c.valid_to }); });
    sock.on('error', reject);
  }), 10000, 'tls');
  check('LAN TLS certificate is the one issued for the approved IP', peer.fp === state.tls.lan.fingerprint256 && peer.san.includes(`IP Address:${IP}`), peer);

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  const h = await withTimeout(fetch(`${ORIGIN}/api/v1/health/ready`), 10000, 'health');
  check('health ready via LAN HTTPS', h.ok, { status: h.status });
  const login = await withTimeout(fetch(`${ORIGIN}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: s.staff }) }), 10000, 'login');
  check('staff sign-in accepted from the LAN origin (CORS/origin configured)', login.status === 200, { status: login.status });

  const closed = {};
  for (const [name, port] of [['api', 3068], ['postgres', 5468], ['http', 8118]]) {
    closed[name] = await new Promise((r) => { const sk = new (require_net())().connect(port, IP); sk.setTimeout(2000); sk.on('connect', () => { sk.destroy(); r('OPEN'); }); sk.on('error', () => r('closed')); sk.on('timeout', () => { sk.destroy(); r('closed'); }); });
  }
  check('API, Postgres and HTTP are not reachable on the LAN address', Object.values(closed).every((v) => v === 'closed'), closed);

  browser = await chromium.launch();
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  await withTimeout(page.goto(`${ORIGIN}/guest/table/tbl_YxDwwRub41swfZbc`), 20000, 'guest page');
  const sc = await page.evaluate(() => ({ isSecureContext, randomUUID: typeof crypto.randomUUID, locks: typeof navigator.locks }));
  await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).waitFor({ state: 'visible' });
  check('T3 guest page over LAN HTTPS is a secure context and the menu loads', sc.isSecureContext && sc.randomUUID === 'function', sc);
  const ops = await ctx.newPage();
  await withTimeout(ops.goto(`${ORIGIN}/ops/login`), 20000, 'ops page');
  check('staff login page loads over LAN HTTPS', await ops.getByLabel('Email').isVisible(), {});
} catch (e) { failed++; res.error = String(e?.message ?? e).replace(s.staff, '<redacted>'); console.error(res.error); }
finally { if (browser) await withTimeout(browser.close(), 10000, 'close').catch(() => {}); }
res.failed = failed;
writeFileSync(`${PKG}/evidence/lan-check.json`, JSON.stringify(res, null, 2));
process.exit(failed ? 1 : 0);

function require_net() { return createRequire(import.meta.url)('node:net').Socket; }
