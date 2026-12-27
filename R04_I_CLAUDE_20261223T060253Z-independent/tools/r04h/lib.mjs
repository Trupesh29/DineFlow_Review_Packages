import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export const PKG = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent';
export const RUNTIME = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/runtime';
export const ORIGIN = 'http://127.0.0.1:8108';
export const API = `${ORIGIN}/api/v1`;
export const EVID = `${PKG}/evidence/r04h-browser`;
mkdirSync(EVID, { recursive: true });

const req = createRequire('F:/DineFlow/package.json');
export const { chromium } = req('@playwright/test');
export const { io } = createRequire('F:/DineFlow/apps/api/package.json')('socket.io-client');

const secrets = JSON.parse(readFileSync(`${RUNTIME}/secrets.json`, 'utf8'));
export const STAFF_PASS = secrets.staff;

export function sql(query) {
  return execFileSync(
    'docker',
    ['exec', '-i', '-e', `PGPASSWORD=${secrets.role}`, 'dineflow-r04ic-pg-0615', 'psql', '-X', '-q', '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-U', 'dineflow_r04ic_rt', '-d', 'dineflow_verify_r04ic_0615'],
    { input: query, encoding: 'utf8' },
  ).trim();
}

function cookiesFrom(res) {
  return (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]);
}

export class Actor {
  constructor(label) { this.label = label; this.jar = new Map(); this.csrf = ''; }
  cookie() { return [...this.jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '); }
  absorb(res) { for (const c of cookiesFrom(res)) { const i = c.indexOf('='); this.jar.set(c.slice(0, i), c.slice(i + 1)); } }
  async call(method, p, body, extra = {}) {
    const res = await fetch(`${API}${p}`, {
      method,
      headers: { origin: ORIGIN, 'content-type': 'application/json', cookie: this.cookie(), ...(this.csrf ? { 'x-csrf-token': this.csrf } : {}), ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.absorb(res);
    let json = null;
    try { json = await res.json(); } catch { /* empty */ }
    return { status: res.status, json, requestId: res.headers.get('x-request-id') };
  }
  post(p, body, idem) { return this.call('POST', p, body, idem ? { 'idempotency-key': idem } : {}); }
  get(p) { return this.call('GET', p); }
}

export async function login(login, label = login) {
  const a = new Actor(label);
  const r = await a.post('/auth/login', { login, password: STAFF_PASS });
  if (r.status !== 200) throw new Error(`login ${login} -> ${r.status} ${JSON.stringify(r.json)}`);
  a.csrf = r.json.csrfToken; a.user = r.json.user;
  return a;
}

export const results = {};
export function record(section, key, value) {
  results[section] ??= {};
  results[section][key] = value;
  writeFileSync(`${EVID}/results.json`, JSON.stringify(results, null, 2));
}
export function loadResults() {
  try { Object.assign(results, JSON.parse(readFileSync(`${EVID}/results.json`, 'utf8'))); } catch { /* first run */ }
}
export function log(line) { appendFileSync(`${EVID}/run.log`, `${new Date().toISOString()} ${line}\n`); console.log(line); }

export function expect(cond, msg, failures) { if (!cond) { failures.push(msg); log(`  FAIL: ${msg}`); } }

/** Browser context per actor with a real console/pageerror listener (verified by a control probe). */
export async function newPage(browser, { width = 1440, height = 900, label }) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push({ label, text: m.text().slice(0, 300), url: page.url() }); });
  page.on('pageerror', (e) => consoleErrors.push({ label, text: `pageerror: ${String(e.message).slice(0, 300)}`, url: page.url() }));
  return { ctx, page, consoleErrors };
}

export async function staffLoginUI(page, loginName) {
  await page.goto(`${ORIGIN}/ops/login`);
  await page.getByLabel('Email').fill(loginName);
  await page.getByLabel('Password', { exact: true }).fill(STAFF_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/ops\/(waiter|kitchen|cashier|owner)/, { timeout: 15000 });
}

export function shot(page, name) { return page.screenshot({ path: `${EVID}/${name}.png`, fullPage: false }); }

export function tableQr(tableNumber) {
  return sql(`SELECT qr_identifier FROM restaurant_tables WHERE table_number='${tableNumber}';`);
}

