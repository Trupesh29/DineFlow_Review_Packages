# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3d\guest-visit.spec.ts >> @soldout a cook takes a dish of their own station off the menu: phones, waiter and owner see it, orders under way go on
- Location: tests\e2e\m3d\guest-visit.spec.ts:301:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('ACCEPTED')
Expected: visible
Error: strict mode violation: getByText('ACCEPTED') resolved to 2 elements:
    1) <span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">…</span> aka getByText('ACCEPTED', { exact: true })
    2) <span>Accepted food subtotal</span> aka getByText('Accepted food subtotal')

Call log:
  - Expect "toBeVisible" getByText('ACCEPTED') with timeout 5000ms
  - waiting for getByText('ACCEPTED')

```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - paragraph [ref=e6]: WELCOME TO
      - heading "Ramanam" [level=1] [ref=e7]
      - paragraph [ref=e8]: Authentic South Indian
      - paragraph [ref=e9]: Table T5 · Main Hall
    - status [ref=e11]:
      - generic [ref=e15]: Verified table access active. Browse, order, and track your dishes below.
    - generic [ref=e16]:
      - button "Menu" [ref=e17]
      - button "Orders (1)" [ref=e18]
      - button "Service" [ref=e19]
      - button "Bill" [ref=e20]
    - generic [ref=e22]:
      - status [ref=e23]:
        - generic [ref=e27]: Verified table access active. You can track orders and submit additional orders anytime.
      - generic [ref=e29]:
        - generic [ref=e30]:
          - generic [ref=e31]:
            - paragraph [ref=e32]: ORD-000001 · QR Order
            - paragraph [ref=e33]: 07:25 PM
          - generic [ref=e34]: ACCEPTED
        - generic [ref=e36]:
          - generic [ref=e37]:
            - paragraph [ref=e38]: 1 × Plain Dosa
            - paragraph [ref=e39]: Order confirmed · Dosa
          - generic [ref=e40]: ₹130
        - generic [ref=e41]:
          - generic [ref=e42]: Accepted food subtotal
          - generic [ref=e43]: ₹130
    - generic [ref=e44]: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  217 |   await kitchen.getByRole('button', { name: 'Mark ready' }).click();
  218 |   await expect(guest.getByText('Waiting for confirmation')).toHaveCount(1);
  219 |   problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED/.test(p)));
  220 |   await guest.context().setOffline(false);
  221 |   await expect(guest.getByText(/Ready for serving/)).toBeVisible({ timeout: 15_000 });
  222 |   await expect(guest.getByText(/^Served/)).toHaveCount(0);
  223 |   await waiter.getByRole('button', { name: /^Serving\b/ }).first().click();
  224 |   await waiter.getByRole('button', { name: 'Mark served' }).click();
  225 |   await expect(guest.getByText(/^Served/)).toBeVisible();
  226 |   for (const text of ['WITHDRAWN', 'REJECTED', 'ACCEPTED']) await expect(guest.getByText(text, { exact: true })).toBeVisible();
  227 |   await shot(guest, 'states-375');
  228 |   problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED/.test(p)));
  229 | });
  230 | 
  231 | /** Staff work that is not what the test is about, done through the same API the screens use. */
  232 | async function staffApi(role: string) {
  233 |   const signIn = await fetch(`${BASE}/api/v1/auth/login`, {
  234 |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
  235 |   });
  236 |   const cookies = signIn.headers.getSetCookie().map((c) => c.split(';')[0]!);
  237 |   const csrf = decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8));
  238 |   return async (url: string, body: unknown) => {
  239 |     const res = await fetch(`${BASE}/api/v1${url}`, {
  240 |       method: 'POST', body: JSON.stringify(body),
  241 |       headers: { 'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'x-csrf-token': csrf, 'idempotency-key': crypto.randomUUID() },
  242 |     });
  243 |     expect(res.ok, `${url} ${res.status}`).toBe(true);
  244 |   };
  245 | }
  246 | const version = (from: string) => Number(sql(`SELECT version FROM ${from}`));
  247 | 
  248 | test('@menu menu, photos, service, bill and receipt of one visit', async ({ browser }) => {
  249 |   test.setTimeout(90_000);
  250 |   const [withPhoto, photo] = sql(`SELECT name || '|' || image_key FROM menu_items WHERE image_key IS NOT NULL AND available AND pricing_status = 'FIXED' ORDER BY name LIMIT 1`).split('|') as [string, string];
  251 |   const guest = await phone(browser);
  252 |   for (const tab of ['Menu', 'Orders', 'Service', 'Bill']) await expect(guest.getByRole('button', { name: new RegExp(`^${tab}`) }).first()).toBeVisible();
  253 |   const image = guest.getByRole('img', { name: withPhoto, exact: true });
  254 |   await guest.getByPlaceholder(/Search/).first().fill(withPhoto);
  255 |   await expect.poll(() => image.first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  256 |   await guest.getByRole('button', { name: `Customize and add ${withPhoto}`, exact: true }).click();
  257 |   await expect(guest.getByRole('dialog').getByRole('img', { name: withPhoto })).toBeVisible();
  258 |   await guest.keyboard.press('Escape');
  259 |   await expect(guest.getByRole('dialog')).toHaveCount(0);
  260 |   // Tags on the page are those of the database, no more.
  261 |   const tags = sql(`SELECT array_to_string(dietary_tags, ', ') FROM menu_items WHERE name = 'Rasam'`);
  262 |   await guest.getByPlaceholder(/Search/).first().fill('Rasam');
  263 |   await expect(guest.getByText(`Soups · ${tags}`).first()).toBeVisible();
  264 |   // The same menu with the photo missing: the dish stays, without a broken picture.
  265 |   const other = await newPage(browser, 1280);
  266 |   await other.route(`**${photo}`, (r) => r.fulfill({ status: 404, body: '' }));
  267 |   await other.goto(`${BASE}/guest/table/${table.qr}`);
  268 |   await other.getByRole('searchbox', { name: 'Search menu' }).fill(withPhoto);
  269 |   await expect(other.getByRole('heading', { name: withPhoto, exact: true })).toBeVisible();
  270 |   await expect(other.getByRole('img', { name: withPhoto, exact: true })).toHaveCount(0);
  271 |   await other.getByRole('searchbox', { name: 'Search menu' }).fill('');
  272 |   await other.getByRole('navigation', { name: 'Menu categories' }).getByRole('button', { name: /^Soups/ }).click();
  273 |   await expect(other.getByRole('heading', { level: 3 })).toHaveCount(Number(sql(`SELECT count(*) FROM menu_items i JOIN menu_categories c ON c.id = i.category_id WHERE c.name = 'Soups' AND i.archived_at IS NULL`)));
  274 |   expect(await fits(other)).toBe(true);
  275 |   problems.splice(0, problems.length, ...problems.filter((p) => !/status of 404/.test(p)));
  276 | 
  277 |   await add(guest, 'Rasam');
  278 |   await guest.getByRole('button', { name: /View cart/ }).click();
  279 |   await guest.getByRole('button', { name: /Submit order/ }).click();
  280 |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  281 |   await guest.getByRole('button', { name: /^Service/ }).first().click();
  282 |   const water = guest.getByRole('button', { name: /^Request$/ }).first();
  283 |   await water.dblclick();
  284 |   await expect.poll(() => sql(`SELECT count(*) FROM service_requests`)).toBe('1');
  285 |   const [waiter, kitchen, cashier] = [await staffApi('waiter'), await staffApi('kitchen'), await staffApi('cashier')];
  286 |   const id = (from: string) => sql(`SELECT id FROM ${from}`);
  287 |   await waiter(`/staff/orders/${id('orders')}/accept`, { expectedVersion: 1 });
  288 |   await kitchen(`/kitchen/tasks/${id('kitchen_tasks')}/start`, { expectedVersion: version('kitchen_tasks') });
  289 |   await kitchen(`/kitchen/tasks/${id('kitchen_tasks')}/ready`, { expectedVersion: version('kitchen_tasks') });
  290 |   await waiter(`/service/ready-items/${id('kitchen_tasks')}/serve`, { expectedVersion: version('kitchen_tasks') });
  291 |   await guest.getByRole('button', { name: /^Bill/ }).first().click();
  292 |   await expect(guest.getByText('₹168').first()).toBeVisible();
  293 |   await cashier(`/billing/sessions/${id('dining_sessions')}/begin-checkout`, { expectedVersion: version('dining_sessions') });
  294 |   await cashier(`/billing/bills/${id('bills')}/finalize`, { expectedVersion: version('bills') });
  295 |   await cashier(`/billing/bills/${id('bills')}/settle`, { billRevisionId: sql(`SELECT current_revision_id FROM bills`), method: 'CASH', amountMinor: '16800', cashTenderMinor: '20000', outcome: 'CONFIRMED' });
  296 |   await expect(guest.getByText(sql(`SELECT receipt_number FROM receipts`)).first()).toBeVisible();
  297 |   expect(await fits(guest)).toBe(true);
  298 |   await shot(guest, 'menu-receipt-375');
  299 | });
  300 | 
  301 | test('@soldout a cook takes a dish of their own station off the menu: phones, waiter and owner see it, orders under way go on', async ({ browser }) => {
  302 |   test.setTimeout(90_000);
  303 |   // A second cook, at the Dosa station; the seeded cook keeps the others.
  304 |   psql(`INSERT INTO users (id, restaurant_id, name, login, password_hash, active, version, created_at, updated_at) SELECT gen_random_uuid(), restaurant_id, 'Ananya Dosa Chef', 'kitchen-dosa@ramanam.demo', password_hash, true, 1, now(), now() FROM users WHERE login = 'kitchen@ramanam.demo';
  305 |     INSERT INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE u.login = 'kitchen-dosa@ramanam.demo' AND r.key = 'KITCHEN';
  306 |     UPDATE kitchen_staff_assignments k SET user_id = n.id FROM users n, users o, kitchen_stations s WHERE n.login = 'kitchen-dosa@ramanam.demo' AND o.login = 'kitchen@ramanam.demo' AND k.user_id = o.id AND s.id = k.station_id AND s.name = 'Dosa'`);
  307 |   expect(station('Plain Dosa')).toBe('Dosa');
  308 |   const dosa = sql(`SELECT id FROM menu_items WHERE name = 'Plain Dosa'`);
  309 |   const guest = await phone(browser);
  310 |   await add(guest, 'Plain Dosa');
  311 |   await guest.getByRole('button', { name: /View cart/ }).click();
  312 |   await guest.getByRole('button', { name: /Submit order/ }).click();
  313 |   await expect(guest.getByText('Waiting for confirmation')).toBeVisible();
  314 |   const waiter = await staff(browser, 'waiter');
  315 |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  316 |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
> 317 |   await expect(guest.getByText('ACCEPTED')).toBeVisible();
      |                                             ^ Error: expect(locator).toBeVisible() failed
  318 |   await guest.getByRole('button', { name: /^Menu/ }).first().click();
  319 |   await add(guest, 'Plain Dosa'); // the next round, still in the cart
  320 | 
  321 |   const other = await staff(browser, 'kitchen', 768);
  322 |   await other.getByRole('tab', { name: station('Rasam') }).click();
  323 |   await other.getByRole('button', { name: 'Sold out / available' }).click();
  324 |   await expect(other.getByText('Rasam', { exact: true })).toBeVisible();
  325 |   await expect(other.getByText('Plain Dosa', { exact: true })).toHaveCount(0);
  326 |   const refused = await other.evaluate(async ([id, version]) => {
  327 |     const csrf = decodeURIComponent(/df_csrf=([^;]+)/.exec(document.cookie)?.[1] ?? '');
  328 |     const res = await fetch(`/api/v1/kitchen/menu/items/${id}/availability`, {
  329 |       method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ available: false, expectedVersion: Number(version) }),
  330 |     });
  331 |     return [res.status, ((await res.json()) as { error: { code: string } }).error.code];
  332 |   }, [dosa, sql(`SELECT version FROM menu_items WHERE id = '${dosa}'`)] as const);
  333 |   expect(refused).toEqual([403, 'STATION_FORBIDDEN']);
  334 |   expect(sql(`SELECT available FROM menu_items WHERE id = '${dosa}'`)).toBe('t');
  335 |   problems.splice(0, problems.length, ...problems.filter((p) => !/status of 403/.test(p)));
  336 | 
  337 |   await waiter.getByRole('button', { name: /^POS\b/ }).first().click();
  338 |   const owner = await staff(browser, 'owner');
  339 |   const cook = await staff(browser, 'kitchen-dosa', 375);
  340 |   const ticket = cook.getByRole('region', { name: 'Queued tickets' });
  341 |   await expect(ticket.getByText(/1 × Plain Dosa/)).toBeVisible();
  342 |   await cook.getByRole('button', { name: 'Sold out / available' }).click();
  343 |   await cook.getByRole('searchbox', { name: 'Find a dish of Dosa' }).fill('plain dosa');
  344 |   const off = cook.getByRole('button', { name: 'Mark Plain Dosa sold out' });
  345 |   await off.focus();
  346 |   await cook.keyboard.press('Enter');
  347 |   await expect(cook.getByText('Plain Dosa is marked as sold out.')).toBeVisible();
  348 |   expect(await fits(cook)).toBe(true);
  349 |   await shot(cook, 'soldout-kitchen-375');
  350 |   await expect(ticket.getByText(/1 × Plain Dosa/), 'the ticket already there stays').toBeVisible();
  351 | 
  352 |   // The open phone learns of it by itself, on the menu and in the cart.
  353 |   await expect(guest.getByText('Sold out', { exact: true })).toBeVisible();
  354 |   await expect(guest.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true })).toHaveCount(0);
  355 |   await guest.getByRole('button', { name: /View cart/ }).click();
  356 |   await expect(guest.getByText('Currently unavailable — remove to continue')).toBeVisible();
  357 |   await expect(guest.getByRole('button', { name: /Submit order/ })).toBeDisabled();
  358 |   await shot(guest, 'soldout-cart-375');
  359 |   await waiter.getByPlaceholder(/Search/i).first().fill('Plain Dosa');
  360 |   await expect(waiter.getByRole('button', { name: 'Add Plain Dosa to POS order' })).toHaveCount(0);
  361 |   await owner.getByRole('button', { name: /^Menu/ }).first().click();
  362 |   expect(await owner.evaluate(async (id) => ((await (await fetch('/api/v1/admin/menu')).json()) as { items: Array<{ id: string; available: boolean }> }).items.find((i) => i.id === id)?.available, dosa)).toBe(false);
  363 | 
  364 |   // Put back while the phone is out of reach: it is right again after reconnecting, and the kept cart can be sent.
  365 |   await guest.context().setOffline(true);
  366 |   await cook.getByRole('button', { name: 'Make Plain Dosa available again' }).click();
  367 |   await expect(cook.getByText('Plain Dosa can be ordered again.')).toBeVisible();
  368 |   await guest.context().setOffline(false);
  369 |   await expect(guest.getByText('Currently unavailable — remove to continue')).toHaveCount(0, { timeout: 15_000 });
  370 |   await guest.getByRole('button', { name: /Submit order/ }).click();
  371 |   await expect(guest.getByText('Waiting for confirmation')).toBeVisible();
  372 |   await expect(waiter.getByRole('button', { name: 'Add Plain Dosa to POS order' })).toBeVisible();
  373 |   expect(sql(`SELECT count(*) || ' ' || (SELECT count(*) FROM bill_items WHERE voided_at IS NULL) FROM audit_logs WHERE action = 'kitchen.menu_item.availability_updated'`)).toBe('2 1');
  374 |   problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED|status of 409/.test(p)));
  375 | });
  376 | 
```