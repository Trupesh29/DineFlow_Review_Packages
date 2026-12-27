// R04-H UI verification: W01, G01, G02, G03, K01, M01, STATUS-01, owner save/reload, guest and error states.
// Usage: node verify-ui.mjs [section,...]   sections: w01,g01,g03,k01,m01,status,owner,guest
import { writeFileSync } from 'node:fs';
import { chromium, EVID, expect, loadResults, log, login, newPage, ORIGIN, record, shot, sql, staffLoginUI, tableQr } from './lib.mjs';

loadResults();
const only = new Set((process.argv[2] ?? 'w01,g01,g03,k01,m01,status,owner,guest').split(','));
const browser = await chromium.launch();
const allConsole = [];
const failures = [];
const WIDTHS = [320, 390, 767, 768, 769, 1023, 1024, 1440];

// Control probe: prove the console listener is live (not a vacuous empty array).
{
  const { ctx, page, consoleErrors } = await newPage(browser, { label: 'listener-control' });
  await page.goto(`${ORIGIN}/ops/login`);
  await page.evaluate(() => console.error('R04H_LISTENER_CONTROL'));
  await page.waitForTimeout(50);
  record('console', 'listenerControlCaptured', consoleErrors.some((e) => e.text.includes('R04H_LISTENER_CONTROL')));
  await ctx.close();
}

async function navGeometry(page) {
  return page.evaluate(() => {
    const mobile = document.querySelector('nav[aria-label="Mobile workspace navigation"]');
    const side = [...document.querySelectorAll('aside nav')].find((n) => n.getBoundingClientRect().width > 0);
    const nav = mobile && mobile.getBoundingClientRect().width > 0 ? mobile : side;
    if (!nav) return null;
    const items = [...nav.querySelectorAll('button')].map((b) => {
      const r = b.getBoundingClientRect();
      return { label: b.textContent.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height, current: b.getAttribute('aria-current') };
    });
    const overlap = items.some((a, i) => items.some((b, j) => j > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5));
    const offscreen = items.some((i) => i.left < -0.5 || i.right > innerWidth + 0.5);
    return { kind: nav === mobile ? 'bottom' : 'sidebar', items, overlap, offscreen, docOverflow: document.documentElement.scrollWidth > innerWidth };
  });
}

// ---------------- W01 ----------------
if (only.has('w01')) {
  log('W01');
  const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 844, label: 'waiter' });
  await staffLoginUI(page, 'waiter@ramanam.demo');
  // Make a Requests count exist: open T6 with a guest WATER request via API.
  const waiter = await login('waiter@ramanam.demo');
  const { guestVisit } = await import('./flows.mjs');
  const openReqs = sql(`SELECT count(*) FROM service_requests WHERE status IN ('OPEN','ACKNOWLEDGED');`);
  if (openReqs === '0') {
    const free = sql(`SELECT table_number FROM restaurant_tables WHERE operational_status='AVAILABLE' AND active ORDER BY table_number DESC LIMIT 1;`);
    const v = await guestVisit(free, waiter);
    await v.guest.post('/guest/service-requests', { requestType: 'WATER' }, crypto.randomUUID());
  }
  record('W01', 'openRequestsBefore', sql(`SELECT count(*) FROM service_requests WHERE status IN ('OPEN','ACKNOWLEDGED');`));
  await page.reload();
  const perWidth = {};
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.getByText('Authorized').first().waitFor();
    const nav = page.locator(w < 1024 ? 'nav[aria-label="Mobile workspace navigation"]' : 'aside nav').first();
    const req = nav.getByRole('button', { name: /^Requests/ });
    await req.click();
    await page.getByText('Acknowledge, complete, or dismiss guest assistance and bill requests.').waitFor({ timeout: 5000 });
    const g = await navGeometry(page);
    // Keyboard: from Live floor, Tab forward to Requests, Enter.
    await nav.getByRole('button', { name: /^Live floor/ }).click();
    await nav.getByRole('button', { name: /^Live floor/ }).focus();
    let reached = false;
    for (let i = 0; i < 6 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => /^Requests/.test(document.activeElement?.textContent?.trim() ?? ''));
    }
    if (reached) await page.keyboard.press('Enter');
    const kbOk = reached && (await page.getByText('Acknowledge, complete, or dismiss guest assistance and bill requests.').isVisible());
    // Occlusion: scroll to bottom, last main content must end above the fixed bottom bar.
    const occl = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const nav = document.querySelector('nav[aria-label="Mobile workspace navigation"]');
      const content = document.querySelector('main > div');
      const navTop = nav && nav.getBoundingClientRect().width > 0 ? nav.getBoundingClientRect().top : innerHeight;
      return { contentBottom: Math.round(content.getBoundingClientRect().bottom), navTop: Math.round(navTop) };
    });
    await shot(page, `w01-waiter-requests-${w}`);
    perWidth[w] = { navKind: g.kind, count: g.items.length, labels: g.items.map((i) => i.label), requestsCurrent: g.items.find((i) => /^Requests/.test(i.label))?.current, minTarget: Math.min(...g.items.map((i) => Math.min(i.w, i.h))).toFixed(1), overlap: g.overlap, offscreen: g.offscreen, docOverflow: g.docOverflow, keyboard: kbOk, occlusion: occl };
    expect(g.items.length === 5 && g.items.some((i) => /^Requests \(\d+\)/.test(i.label)), `W01 ${w}: five items incl. Requests count`, failures);
    expect(!g.overlap && !g.offscreen && !g.docOverflow, `W01 ${w}: no overlap/offscreen/overflow`, failures);
    expect(perWidth[w].requestsCurrent === 'page', `W01 ${w}: Requests marked aria-current`, failures);
    expect(kbOk, `W01 ${w}: keyboard reaches and activates Requests`, failures);
    expect(occl.contentBottom <= occl.navTop + 1, `W01 ${w}: content not occluded by bottom nav`, failures);
  }
  // Resize from Requests (1440 -> 768), navigate away and back.
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.locator('aside nav').first().getByRole('button', { name: /^Requests/ }).click();
  await page.setViewportSize({ width: 768, height: 844 });
  const bottom = page.locator('nav[aria-label="Mobile workspace navigation"]');
  const stillActive = await bottom.getByRole('button', { name: /^Requests/ }).getAttribute('aria-current');
  await bottom.getByRole('button', { name: /^Serving/ }).click();
  await bottom.getByRole('button', { name: /^Requests/ }).click();
  const back = await page.getByText('Acknowledge, complete, or dismiss guest assistance and bill requests.').isVisible();
  record('W01', 'resizeFromRequests', { stillActiveAfterResize: stillActive, navigatedAwayAndBack: back });
  expect(stillActive === 'page' && back, 'W01 resize from Requests then away/back', failures);
  record('W01', 'perWidth', perWidth);
  allConsole.push(...consoleErrors);
  await ctx.close();

  // Other roles: Owner five interactive items, Manager single Billing item; cashier/kitchen have no shell bottom nav.
  const roles = {};
  for (const [login_, expectCount] of [['owner@ramanam.demo', 5], ['manager@ramanam.demo', 1], ['cashier@ramanam.demo', 0], ['kitchen@ramanam.demo', 0]]) {
    const o = await newPage(browser, { width: 768, height: 844, label: login_ });
    await staffLoginUI(o.page, login_);
    await o.page.waitForTimeout(300);
    const g = await o.page.evaluate(() => {
      const n = document.querySelector('nav[aria-label="Mobile workspace navigation"]');
      return n ? [...n.querySelectorAll('button')].map((b) => b.textContent.trim()) : [];
    });
    await shot(o.page, `w01-${login_.split('@')[0]}-768`);
    roles[login_] = g;
    expect(g.length === expectCount, `W01 ${login_} bottom nav count ${g.length} == ${expectCount}`, failures);
    allConsole.push(...o.consoleErrors);
    await o.ctx.close();
  }
  record('W01', 'otherRoles768', roles);
}

// ---------------- G01 ----------------
async function openGuestMenu(page, table) {
  await page.goto(`${ORIGIN}/guest/table/${tableQr(table)}`);
  await page.getByRole('heading', { name: 'Explore our menu' }).waitFor({ timeout: 15000 });
}
if (only.has('g01') || only.has('g03')) {
  const waiter = await login('waiter@ramanam.demo');
  const open = sql(`SELECT count(*) FROM dining_sessions s JOIN restaurant_tables t ON t.id=s.table_id WHERE t.table_number='T5' AND s.status<>'CLOSED';`);
  if (open === '0') {
    const tableId = sql(`SELECT id FROM restaurant_tables WHERE table_number='T5';`);
    await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  }
}
if (only.has('g01')) {
  log('G01');
  // Owner marks one image item sold out (authorized save), to cover sold-out cards; restored afterwards.
  const owner = await login('owner@ramanam.demo');
  const [soldId, soldVer, soldName] = sql(`SELECT id||'|'||version||'|'||name FROM menu_items WHERE image_key IS NOT NULL AND pricing_status='FIXED' ORDER BY name LIMIT 1;`).split('|');
  const toggle = await owner.post(`/admin/menu/items/${soldId}/availability`, { available: false, reason: 'R04-H sold-out geometry case', expectedVersion: Number(soldVer) });
  record('G01', 'soldOutToggle', { item: soldName, status: toggle.status });
  const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: 'guest-g01' });
  await openGuestMenu(page, 'T5');
  const perWidth = {};
  for (const w of [320, 390, 767, 768, 769, 1024, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const names = [...document.querySelectorAll('section[aria-label="Explore our menu"] h3.leading-snug')];
      const cards = names.map((h3) => {
        const row = h3.closest('div.flex.items-start');
        const kids = [...row.children];
        const img = row.querySelector('img');
        const text = kids.find((k) => k.contains(h3));
        const price = kids[kids.length - 1];
        const rt = text.getBoundingClientRect(); const rp = price.getBoundingClientRect(); const rh = h3.getBoundingClientRect(); const rr = row.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(h3).lineHeight) || 22;
        return {
          name: h3.textContent.trim(), image: Boolean(img && img.style.display !== 'none'), priceText: price.textContent.trim(),
          soldOut: row.textContent.includes('Sold out'), cardW: Math.round(rr.width), textW: Math.round(rt.width), nameLines: Math.round(rh.height / lh),
          overlap: rt.right > rp.left + 0.5 || (img ? img.getBoundingClientRect().right > rt.left + 0.5 : false), outside: rp.right > rr.right + 0.5,
        };
      });
      // Intra-word break detector: any word in a card's text column rendered across more than one line box.
      const splitWords = [];
      for (const h3 of names) {
        const col = h3.closest('div.min-w-0');
        const walker = document.createTreeWalker(col, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const re = /[^\s\-/]+/g; let m; // hyphen and slash are legitimate break opportunities
          while ((m = re.exec(n.data))) {
            const range = document.createRange(); range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
            const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
            if (tops.size > 1) splitWords.push({ card: h3.textContent.trim(), word: m[0] });
          }
        }
      }
      const grid = document.querySelector('section[aria-label="Explore our menu"] .grid');
      const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0;
      return { cols, cards, splitWords, docOverflow: document.documentElement.scrollWidth > innerWidth };
    });
    const minText = Math.min(...m.cards.map((c) => c.textW));
    const worst = m.cards.reduce((a, c) => (c.textW < a.textW ? c : a), m.cards[0]);
    const longest = m.cards.reduce((a, c) => (c.name.length > a.name.length ? c : a), m.cards[0]);
    const cases = {
      image: m.cards.find((c) => c.image), noImage: m.cards.find((c) => !c.image), longest, priceRequired: m.cards.find((c) => c.priceText.startsWith('MRP')), soldOut: m.cards.find((c) => c.soldOut),
    };
    perWidth[w] = { splitWords: m.splitWords, columns: m.cols, cards: m.cards.length, minTextWidth: minText, narrowest: worst, anyOverlap: m.cards.some((c) => c.overlap), anyOutside: m.cards.some((c) => c.outside), docOverflow: m.docOverflow, maxNameLines: Math.max(...m.cards.map((c) => c.nameLines)), cases };
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, `g01-guest-menu-${w}`);
    await page.getByText(longest.name, { exact: true }).first().scrollIntoViewIfNeeded();
    await shot(page, `g01-guest-menu-longest-${w}`);
    const casesPresent = Object.values(cases).every(Boolean);
    expect(casesPresent, `G01 ${w}: all card cases present`, failures);
    expect(!perWidth[w].anyOverlap && !perWidth[w].anyOutside && !m.docOverflow, `G01 ${w}: no overlap/overflow`, failures);
    expect(m.splitWords.length === 0, `G01 ${w}: no intra-word breaks (${m.splitWords.length}; min text column ${minText}px)`, failures);
  }
  record('G01', 'perWidth', perWidth);
  const ver = sql(`SELECT version FROM menu_items WHERE id='${soldId}';`);
  const restore = await owner.post(`/admin/menu/items/${soldId}/availability`, { available: true, reason: 'R04-H restore', expectedVersion: Number(ver) });
  record('G01', 'soldOutRestore', restore.status);
  allConsole.push(...consoleErrors);
  await ctx.close();
}

// ---------------- G03 + G02 ----------------
async function inDialog(page) {
  return page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return { inside: Boolean(d && d.contains(document.activeElement)), active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 40) || document.activeElement?.tagName };
  });
}
async function lockState(page) {
  return page.evaluate(() => ({ overflow: document.body.style.overflow, inert: document.querySelectorAll('[inert]').length, dialogs: document.querySelectorAll('[role="dialog"]').length, activeConnected: document.activeElement?.isConnected ?? false, active: document.activeElement?.textContent?.trim().slice(0, 40) ?? null }));
}
if (only.has('g03')) {
  log('G03/G02');
  const g03 = {};
  const g02 = {};
  for (const w of [390, 768, 1440]) {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: w, height: 844, label: `guest-g03-${w}` });
    await openGuestMenu(page, 'T5');
    const r = {};
    const addBtn = page.getByRole('button', { name: 'Customize and add Plain Dosa' });
    await addBtn.focus();
    await addBtn.press('Enter');
    await page.getByRole('dialog', { name: /Plain Dosa/ }).waitFor();
    r.detailInitialFocus = await inDialog(page);
    r.detailLockOpen = await lockState(page);
    await page.keyboard.press('Escape');
    r.detailEscapeReturn = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    r.detailLockClosed = await lockState(page);
    await addBtn.click();
    await page.getByRole('button', { name: /Add to order/ }).click();
    const viewCart = page.getByRole('button', { name: /View cart/ });
    await viewCart.focus();
    await viewCart.press('Enter');
    await page.getByRole('dialog', { name: 'Your order' }).waitFor();
    await page.getByRole('button', { name: /Submit order ·/ }).waitFor({ timeout: 10000 });
    r.cartInitialFocus = await inDialog(page);
    r.cartLockOpen = await lockState(page);
    const fwd = []; for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); fwd.push((await inDialog(page)).inside); }
    const back = []; for (let i = 0; i < 14; i++) { await page.keyboard.press('Shift+Tab'); back.push((await inDialog(page)).inside); }
    r.tabContained = fwd.every(Boolean); r.shiftTabContained = back.every(Boolean);
    // Escape from each focusable control closes and returns focus to the View cart opener.
    const labels = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] button:not([disabled])')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()));
    r.escapeFromEach = {};
    for (const label of labels) {
      if (!(await page.getByRole('dialog').count())) { await viewCart.focus(); await viewCart.press('Enter'); await page.getByRole('dialog', { name: 'Your order' }).waitFor(); }
      const target = page.getByRole('dialog').getByRole('button', { name: label, exact: true }).first();
      if (!(await target.count())) continue;
      await target.focus();
      await page.keyboard.press('Escape');
      const after = await lockState(page);
      const focusBack = await page.evaluate(() => /View cart/.test(document.activeElement?.textContent ?? ''));
      r.escapeFromEach[label] = after.dialogs === 0 && focusBack && after.overflow === '' && after.inert === 0;
    }
    // Background click is blocked while open (inert); pointer on backdrop closes.
    await viewCart.focus(); await viewCart.press('Enter'); await page.getByRole('dialog', { name: 'Your order' }).waitFor();
    // G02: rendered target geometry.
    g02[w] = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      const pick = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: +r.width.toFixed(1), h: +r.height.toFixed(1), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
      const els = {
        close: d.querySelector('[aria-label="Close cart"]'), decrease: d.querySelector('[aria-label^="Decrease quantity"]'), increase: d.querySelector('[aria-label^="Increase quantity"]'),
        edit: [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Edit'), remove: [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Remove'),
      };
      const rects = Object.fromEntries(Object.entries(els).map(([k, el]) => [k, el ? pick(el) : null]));
      const all = Object.entries(rects).filter(([, r]) => r);
      // WCAG 2.2 SC 2.5.8: >=24x24, or the 24px-diameter circle centred on an undersized target does not intersect another target or its circle.
      const verdict = {};
      for (const [k, r] of all) {
        const big = r.w >= 24 && r.h >= 24;
        let spacingOk = true;
        for (const [k2, r2] of all) {
          if (k2 === k) continue;
          const dx = Math.max(r2.x - r.cx, 0, r.cx - (r2.x + r2.w)); const dy = Math.max(r2.y - r.cy, 0, r.cy - (r2.y + r2.h));
          const distRect = Math.hypot(dx, dy); const distCentres = Math.hypot(r.cx - r2.cx, r.cy - r2.cy);
          const r2Small = !(r2.w >= 24 && r2.h >= 24);
          if (distRect < 12 || (r2Small && distCentres < 24)) spacingOk = false;
        }
        verdict[k] = { ...r, size24: big, spacingException: !big && spacingOk, pass: big || spacingOk };
      }
      return verdict;
    });
    // Cart -> Edit -> detail transition.
    await page.getByRole('dialog').getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('dialog', { name: /Plain Dosa/ }).waitFor();
    r.editTransition = { focus: await inDialog(page), lock: await lockState(page) };
    await page.keyboard.press('Escape');
    r.editClosed = await lockState(page);
    // Error path: quote failure shows banner, containment and Escape still work.
    await page.route('**/api/v1/guest/orders/quote', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Simulated quote failure (R04-H)' } }) }));
    await viewCart.focus(); await viewCart.press('Enter'); await page.getByRole('dialog', { name: 'Your order' }).waitFor();
    await page.getByText('Simulated quote failure (R04-H)').waitFor({ timeout: 10000 });
    await shot(page, `g03-cart-error-${w}`);
    r.errorState = { focus: await inDialog(page) };
    await page.keyboard.press('Escape');
    r.errorClosed = await lockState(page);
    await page.unroute('**/api/v1/guest/orders/quote');
    // Submission path (390 only — mutates the visit): lock and focus released without stale node.
    if (w === 390) {
      await viewCart.focus(); await viewCart.press('Enter'); await page.getByRole('dialog', { name: 'Your order' }).waitFor();
      await shot(page, `g03-cart-open-${w}`);
      await page.getByRole('button', { name: /Submit order ·/ }).click();
      await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 15000 });
      r.afterSubmit = await lockState(page);
      await shot(page, `g03-after-submit-${w}`);
    } else {
      await viewCart.focus(); await viewCart.press('Enter'); await page.getByRole('dialog', { name: 'Your order' }).waitFor();
      await shot(page, `g03-cart-open-${w}`);
      await page.keyboard.press('Escape');
    }
    g03[w] = r;
    const ok = r.detailInitialFocus.inside && r.detailEscapeReturn === 'Customize and add Plain Dosa' && r.detailLockOpen.overflow === 'hidden' && r.detailLockOpen.inert > 0 &&
      r.detailLockClosed.overflow === '' && r.detailLockClosed.inert === 0 && r.cartInitialFocus.inside && r.tabContained && r.shiftTabContained &&
      Object.values(r.escapeFromEach).every(Boolean) && Object.keys(r.escapeFromEach).length >= 4 && r.editTransition.focus.inside && r.editClosed.dialogs === 0 && r.editClosed.overflow === '' &&
      r.errorState.focus.inside && r.errorClosed.dialogs === 0 && (!r.afterSubmit || (r.afterSubmit.overflow === '' && r.afterSubmit.inert === 0 && r.afterSubmit.dialogs === 0));
    expect(ok, `G03 ${w}: modal focus lifecycle`, failures);
    allConsole.push(...consoleErrors);
    await ctx.close();
  }
  record('G03', 'perWidth', g03);
  record('G02', 'targets', g02);
}

// ---------------- K01 ----------------
async function watchPills(page) {
  await page.addInitScript(() => {
    window.__pills = [];
    const rec = () => { for (const el of document.querySelectorAll('span')) { const t = el.textContent?.trim(); if (t === 'Denied' || t === 'Authorized' || t === 'Verifying' || t === 'No station' || t === 'Error') { const last = window.__pills[window.__pills.length - 1]; if (last !== t) window.__pills.push(t); } } };
    new MutationObserver(rec).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
if (only.has('k01')) {
  log('K01');
  const k = {};
  const run = async (name, loginName, routeFn) => {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: `k01-${name}` });
    await watchPills(page);
    if (routeFn) await routeFn(page);
    await staffLoginUI(page, loginName);
    try {
      await page.waitForFunction(() => (Array.isArray(window.__pills) && window.__pills.length > 0 && ['Authorized', 'Denied', 'No station', 'Error'].includes(window.__pills[window.__pills.length - 1])) || document.body.innerText.includes('Kitchen station workspace'), null, { timeout: 20000 });
    } catch (e) {
      console.log('K01 wait timeout', name, page.url(), JSON.stringify(await page.evaluate(() => window.__pills)), (await page.locator('body').innerText()).slice(0, 400));
      throw e;
    }
    const seq = await page.evaluate(() => window.__pills);
    const banner = (await page.locator('[role="status"], [role="alert"]').allTextContents()).join(' | ');
    const emptyPanel = await page.getByRole('heading', { name: 'Kitchen station workspace' }).isVisible().catch(() => false);
    await shot(page, `k01-${name}`);
    k[name] = { pillSequence: seq, banner, emptyPanel, consoleErrors: consoleErrors.filter((e) => !/401 \(Unauthorized\)/.test(e.text) || !e.url.endsWith('/ops/login')) };
    allConsole.push(...consoleErrors);
    await ctx.close();
  };
  await run('first-login-kitchen', 'kitchen@ramanam.demo');
  await run('first-login-dosa-chef', 'kitchen-dosa@ramanam.demo');
  await run('slow-stations', 'kitchen@ramanam.demo', (p) => p.route('**/api/v1/kitchen/stations', async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); }));
  await run('empty-assignment-simulated', 'kitchen@ramanam.demo', (p) => p.route('**/api/v1/kitchen/stations', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ stations: [] }) })));
  await run('genuine-denial-simulated', 'kitchen@ramanam.demo', (p) => p.route('**/api/v1/kitchen/stations', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Missing kitchen permission.' } }) })));
  await run('server-error-simulated', 'kitchen@ramanam.demo', (p) => p.route('**/api/v1/kitchen/stations', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Simulated outage' } }) })));
  // Role switch in one context: waiter -> sign out -> kitchen.
  {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: 'k01-role-switch' });
    await watchPills(page);
    await staffLoginUI(page, 'waiter@ramanam.demo');
    await page.getByText('Authorized').waitFor();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL(/\/ops\/login/);
    await page.evaluate(() => { window.__pills = []; });
    await staffLoginUI(page, 'kitchen-dosa@ramanam.demo');
    await page.getByText('Authorized').waitFor({ timeout: 20000 });
    k['role-switch'] = { pillSequence: await page.evaluate(() => window.__pills), consoleErrors };
    allConsole.push(...consoleErrors);
    await ctx.close();
  }
  // Direct unauthorized station probe by the Dosa-only chef.
  const chef = await login('kitchen-dosa@ramanam.demo');
  const otherStation = sql(`SELECT id FROM kitchen_stations WHERE name<>'Dosa' AND active ORDER BY name LIMIT 1;`);
  const ownStation = sql(`SELECT id FROM kitchen_stations WHERE name='Dosa';`);
  k.directProbe = { other: (await chef.get(`/ops/workspace/kitchen/stations/${otherStation}`)).status, own: (await chef.get(`/ops/workspace/kitchen/stations/${ownStation}`)).status };
  record('K01', 'results', k);
  for (const n of ['first-login-kitchen', 'first-login-dosa-chef', 'slow-stations', 'role-switch']) {
    expect(!k[n].pillSequence.includes('Denied') && k[n].pillSequence.at(-1) === 'Authorized', `K01 ${n}: no false Denied, ends Authorized (${k[n].pillSequence.join('>')})`, failures);
  }
  expect(k['empty-assignment-simulated'].emptyPanel && !k['empty-assignment-simulated'].pillSequence.includes('Denied'), 'K01 empty assignment distinct (dedicated panel, no Denied)', failures);
  expect(k['genuine-denial-simulated'].pillSequence.at(-1) === 'Denied', 'K01 genuine denial still Denied', failures);
  expect(k['server-error-simulated'].pillSequence.at(-1) === 'Error', 'K01 server error distinct', failures);
  expect(k.directProbe.other === 403 && k.directProbe.own === 200, 'K01 unauthorized station probe 403, own 200', failures);
}

// ---------------- M01 ----------------
if (only.has('m01')) {
  log('M01');
  const m = {};
  for (const who of ['manager', 'owner']) {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: 768, height: 844, label: `m01-${who}` });
    await staffLoginUI(page, `${who}@ramanam.demo`);
    await page.getByText('Authorized').waitFor({ timeout: 15000 });
    m[who] = {
      title: await page.title(),
      header: await page.locator('header p').first().textContent(),
      banner: await page.getByText(/^Authenticated .* workspace/).textContent(),
      subtitle: await page.locator('main p.text-sm').first().textContent(),
    };
    await shot(page, `m01-${who}-768`);
    allConsole.push(...consoleErrors);
    await ctx.close();
  }
  const mgr = await login('manager@ramanam.demo');
  const own = await login('owner@ramanam.demo');
  m.api = { managerAdminConfig: (await mgr.get('/admin/config')).status, managerBilling: (await mgr.get('/billing/bills')).status, ownerAdminConfig: (await own.get('/admin/config')).status };
  record('M01', 'results', m);
  expect(/Manager workspace/.test(m.manager.title) && /manager workspace/.test(m.manager.banner) && !/configuration ·/.test(m.manager.subtitle), 'M01 manager copy role-accurate', failures);
  expect(/Owner & Manager workspace/.test(m.owner.title) && /owner workspace/.test(m.owner.banner), 'M01 owner copy unchanged', failures);
  expect(m.api.managerAdminConfig === 403 && m.api.managerBilling === 200 && m.api.ownerAdminConfig === 200, 'M01 permissions unchanged', failures);
}

// ---------------- STATUS-01 ----------------
if (only.has('status')) {
  log('STATUS-01');
  const pills = {};
  for (const [who, path_] of [['owner', 'owner'], ['waiter', 'waiter']]) {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: `status-${who}` });
    await staffLoginUI(page, `${who}@ramanam.demo`);
    await page.getByText('Authorized').waitFor();
    await page.waitForTimeout(400);
    pills[who] = await page.evaluate(() => {
      const out = {};
      for (const el of document.querySelectorAll('span')) {
        const t = el.textContent?.trim();
        if (['AVAILABLE', 'OCCUPIED', 'CLEANING', 'DISABLED'].includes(t) && el.classList.contains('rounded-full') && el.style.backgroundColor) {
          const cs = getComputedStyle(el);
          out[t] ??= { color: cs.color, bg: cs.backgroundColor };
        }
      }
      return out;
    });
    await shot(page, `status-${who}-1440`);
    allConsole.push(...consoleErrors);
    await ctx.close();
  }
  record('STATUS-01', 'pills', pills);
  for (const s of Object.keys(pills.owner)) {
    if (pills.waiter[s]) expect(JSON.stringify(pills.owner[s]) === JSON.stringify(pills.waiter[s]), `STATUS-01 ${s} same tone owner/waiter`, failures);
  }
  expect(Boolean(pills.owner.OCCUPIED && pills.waiter.OCCUPIED), 'STATUS-01 OCCUPIED present in both', failures);
}

// ---------------- Owner save/reload ----------------
if (only.has('owner')) {
  log('OWNER');
  const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: 'owner-save' });
  const owner = await login('owner@ramanam.demo');
  const cfg = (await owner.get('/admin/config')).json;
  const t8 = cfg.tables.find((t) => t.tableNumber === 'T8');
  const newCap = t8.capacity === 6 ? 5 : 6;
  const save = await owner.call('PATCH', `/admin/tables/${t8.id}`, { capacity: newCap, expectedVersion: t8.version });
  await staffLoginUI(page, 'owner@ramanam.demo');
  await page.getByText('Authorized').waitFor();
  await page.reload();
  await page.getByRole('button', { name: /T8/ }).first().waitFor();
  const shown = await page.getByRole('button', { name: /T8/ }).first().textContent();
  await shot(page, 'owner-save-reload-1440');
  const restore = await owner.call('PATCH', `/admin/tables/${t8.id}`, { capacity: t8.capacity, expectedVersion: save.json?.version ?? t8.version + 1 });
  record('OWNER', 'saveReload', { saveStatus: save.status, shownAfterReload: shown, expected: `${newCap} seats`, restoreStatus: restore.status });
  expect(save.status === 200 && shown.includes(`${newCap} seats`) && restore.status === 200, 'Owner save persists across reload', failures);
  allConsole.push(...consoleErrors);
  await ctx.close();
}

// ---------------- Guest states ----------------
if (only.has('guest')) {
  log('GUEST');
  const out = {};
  for (const w of [390, 768, 1440]) {
    const { ctx, page, consoleErrors } = await newPage(browser, { width: w, height: 844, label: `guest-states-${w}` });
    // Network error state.
    await page.route('**/api/v1/guest/menu**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Simulated menu outage' } }) }));
    await page.goto(`${ORIGIN}/guest/table/${tableQr('T5')}`);
    await page.waitForTimeout(1500);
    await shot(page, `guest-menu-error-${w}`);
    out[`menuError-${w}`] = { overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), text: (await page.locator('[role="alert"], [role="status"]').allTextContents()).join(' | ').slice(0, 200) };
    await page.unroute('**/api/v1/guest/menu**');
    out[`console-${w}`] = consoleErrors.length;
    allConsole.push(...consoleErrors);
    await ctx.close();
  }
  record('GUEST', 'errorStates', out);
}

record('console', 'allErrors', allConsole);
record('ui', `failures-${[...only].join('-')}`, failures);
await browser.close();
log(`UI done (${[...only].join(',')}): ${failures.length ? failures.join('; ') : 'PASS'}`);
writeFileSync(`${EVID}/ui-${[...only].join('-')}.txt`, failures.length ? failures.join('\n') : 'PASS');
process.exit(failures.length ? 1 : 0);
