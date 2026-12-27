# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3d\guest-visit.spec.ts >> @notes a note goes from the phone to the right station only, as plain text, and the guest can read it back
- Location: tests\e2e\m3d\guest-visit.spec.ts:123:1

# Error details

```
Error: expect(locator).toHaveAccessibleDescription(expected) failed

Locator: getByLabel(/Kitchen note/)
Expected pattern: /A note is a request to the kitchen, not an allergy guarantee/
Received string:  ""
Timeout: 5000ms

Call log:
  - Expect "toHaveAccessibleDescription" getByLabel(/Kitchen note/) with timeout 5000ms
  - waiting for getByLabel(/Kitchen note/)
    14 × locator resolved to <input value="" type="text" maxlength="240" placeholder="e.g., less spicy, extra chutney" class="mt-1 w-full rounded-xl border px-3 py-2 text-sm"/>
       - unexpected value ""

```

```yaml
- textbox "Kitchen note (optional)":
  - /placeholder: e.g., less spicy, extra chutney
```

# Test source

```ts
  32  |   const login = await fetch(`${BASE}/api/v1/auth/login`, {
  33  |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  34  |   });
  35  |   const cookies = login.headers.getSetCookie().map((c) => c.split(';')[0]!);
  36  |   const opened = await fetch(`${BASE}/api/v1/staff/sessions`, {
  37  |     method: 'POST',
  38  |     headers: {
  39  |       'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'idempotency-key': crypto.randomUUID(),
  40  |       'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)),
  41  |     },
  42  |     body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) }),
  43  |   });
  44  |   expect(opened.status).toBe(201);
  45  | });
  46  | test.afterEach(() => expect(problems, 'page errors, console errors and server errors').toEqual([]));
  47  | 
  48  | async function newPage(browser: Browser, width: number) {
  49  |   const context = await browser.newContext({ viewport: { width, height: 900 } });
  50  |   const page = await context.newPage();
  51  |   context.on('weberror', (e) => problems.push(e.error().message));
  52  |   context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  53  |   // A page asks once who is signed in; the browser itself logs that 401.
  54  |   page.on('console', (m) => m.type() === 'error' && !/status of 401/.test(m.text()) && problems.push(m.text()));
  55  |   return page;
  56  | }
  57  | async function staff(browser: Browser, role: string, width = 1280) {
  58  |   const page = await newPage(browser, width);
  59  |   await page.goto(`${BASE}/ops/login`);
  60  |   await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  61  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  62  |   await page.getByRole('button', { name: 'Sign in' }).click();
  63  |   await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
  64  |   return page;
  65  | }
  66  | async function phone(browser: Browser, width = 375) {
  67  |   const page = await newPage(browser, width);
  68  |   await page.goto(`${BASE}/guest/table/${table.qr}`);
  69  |   await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  70  |   await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  71  |   return page;
  72  | }
  73  | async function add(page: Page, dish: string) {
  74  |   await page.getByPlaceholder(/Search/).first().fill(dish);
  75  |   await page.getByRole('button', { name: `Customize and add ${dish}`, exact: true }).click();
  76  |   await page.getByRole('button', { name: /Add to order/ }).click();
  77  | }
  78  | const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  79  | const shot = (page: Page, name: string) => page.screenshot({ path: path.join(REPORT, `${name}.png`), fullPage: true });
  80  | 
  81  | test('@number one order number, the same on the phone and on every staff screen, also with more than six digits', async ({ browser }) => {
  82  |   test.setTimeout(90_000);
  83  |   psql(`SELECT setval('public.order_display_number_seq', 1234566)`); // this disposable database only, and only forward
  84  |   const number = 'ORD-1234567';
  85  |   const guest = await phone(browser);
  86  |   await add(guest, 'Rasam');
  87  |   await guest.getByRole('button', { name: /View cart/ }).click();
  88  |   await guest.getByRole('button', { name: /Submit order/ }).click();
  89  |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  90  |   await expect(guest.getByText(new RegExp(`${number}\\b`)).first()).toBeVisible();
  91  |   expect(sql(`SELECT display_number FROM orders`)).toBe(number);
  92  |   expect(await fits(guest)).toBe(true);
  93  | 
  94  |   const waiter = await staff(browser, 'waiter', 375);
  95  |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  96  |   await expect(waiter.getByText(new RegExp(`QR order · ${number}\\b`))).toBeVisible();
  97  |   expect(await fits(waiter)).toBe(true);
  98  |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
  99  |   await expect(waiter.getByText(new RegExp(`Order ${number} for Table T5 accepted`))).toBeVisible();
  100 | 
  101 |   const kitchen = await staff(browser, 'kitchen', 768);
  102 |   await kitchen.getByRole('tab', { name: sql(`SELECT s.name FROM menu_items i JOIN kitchen_stations s ON s.id = i.station_id WHERE i.name = 'Rasam'`) }).click();
  103 |   await expect(kitchen.getByText(number, { exact: true })).toBeVisible();
  104 |   await kitchen.getByRole('button', { name: 'Start preparing' }).click();
  105 |   await kitchen.getByRole('button', { name: 'Mark ready' }).click();
  106 |   expect(await fits(kitchen)).toBe(true);
  107 |   await shot(kitchen, 'number-kitchen');
  108 | 
  109 |   await waiter.getByRole('button', { name: /^Serving\b/ }).first().click();
  110 |   await expect(waiter.getByText(new RegExp(`${number} ·`))).toBeVisible();
  111 |   await waiter.getByRole('button', { name: 'Mark served' }).click();
  112 |   const cashier = await staff(browser, 'cashier');
  113 |   await cashier.getByRole('button', { name: 'Select Table T5 bill' }).first().click();
  114 |   await expect(cashier.getByText(new RegExp(`${number} · .* · Served`))).toBeVisible();
  115 |   await shot(cashier, 'number-cashier');
  116 |   await expect(guest.getByText('ACCEPTED').first()).toBeVisible();
  117 |   expect(sql(`SELECT total_minor FROM bills`)).toBe('16800');
  118 | });
  119 | 
  120 | const NOTICE = /A note is a request to the kitchen, not an allergy guarantee/;
  121 | const station = (dish: string) => sql(`SELECT s.name FROM menu_items i JOIN kitchen_stations s ON s.id = i.station_id WHERE i.name = '${dish}'`);
  122 | 
  123 | test('@notes a note goes from the phone to the right station only, as plain text, and the guest can read it back', async ({ browser }) => {
  124 |   test.setTimeout(90_000);
  125 |   const markup = '<img src=x onerror="document.title=1"> less salt';
  126 |   const guest = await phone(browser);
  127 |   const title = await guest.title();
  128 |   const write = async (dish: string, note: string) => {
  129 |     await guest.getByPlaceholder(/Search/).first().fill(dish);
  130 |     await guest.getByRole('button', { name: `Customize and add ${dish}`, exact: true }).click();
  131 |     const field = guest.getByLabel(/Kitchen note/);
> 132 |     await expect(field).toHaveAccessibleDescription(NOTICE);
      |                         ^ Error: expect(locator).toHaveAccessibleDescription(expected) failed
  133 |     await expect(guest.getByText(NOTICE)).toBeVisible();
  134 |     await field.fill(note);
  135 |     return field;
  136 |   };
  137 |   const field = await write('Rasam', 'x'.repeat(300));
  138 |   await expect(field).toHaveValue('x'.repeat(240));
  139 |   await field.fill(`  ${markup}  `);
  140 |   await shot(guest, 'notes-field-375');
  141 |   await field.press('Tab');
  142 |   await guest.getByRole('button', { name: /Add to order/ }).click();
  143 |   await write('Rasam', 'no garlic');
  144 |   await guest.getByRole('button', { name: /Add to order/ }).click();
  145 |   await write('Plain Dosa', 'क्‍रिस्पी, crisp');
  146 |   await guest.getByRole('button', { name: /Add to order/ }).click();
  147 |   await guest.getByRole('button', { name: /View cart/ }).click();
  148 |   await expect(guest.getByText(`Note: ${markup}`)).toBeVisible();
  149 |   await expect(guest.getByText('Note: no garlic')).toBeVisible();
  150 |   await expect(guest.getByText(NOTICE)).toBeVisible();
  151 |   await shot(guest, 'notes-cart-375');
  152 |   await guest.getByRole('button', { name: /Submit order/ }).click();
  153 |   await expect(guest.getByText('Waiting for confirmation').first()).toBeVisible();
  154 |   for (const note of [markup, 'no garlic', 'क्‍रिस्पी, crisp']) await expect(guest.getByText(`Your note: ${note}`)).toBeVisible();
  155 |   expect(await fits(guest)).toBe(true);
  156 |   await shot(guest, 'notes-orders-375');
  157 |   expect(sql(`SELECT count(*) FROM kitchen_tasks`), 'nothing reaches the kitchen before staff accept').toBe('0');
  158 | 
  159 |   const waiter = await staff(browser, 'waiter');
  160 |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  161 |   await expect(waiter.getByText(`Note: ${markup}`)).toBeVisible();
  162 |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
  163 |   await expect(guest.getByText('ACCEPTED').first()).toBeVisible();
  164 | 
  165 |   const kitchen = await staff(browser, 'kitchen', 768);
  166 |   await kitchen.getByRole('tab', { name: station('Rasam') }).click();
  167 |   await expect(kitchen.getByText(`Note: ${markup}`)).toBeVisible();
  168 |   await expect(kitchen.getByText('Note: no garlic')).toBeVisible();
  169 |   await expect(kitchen.getByText(/crisp/)).toHaveCount(0);
  170 |   await kitchen.getByRole('tab', { name: station('Plain Dosa') }).click();
  171 |   await expect(kitchen.getByText('Note: क्‍रिस्पी, crisp')).toBeVisible();
  172 |   await expect(kitchen.getByText('Note: no garlic')).toHaveCount(0);
  173 |   await shot(kitchen, 'notes-kitchen-768');
  174 |   for (const page of [guest, waiter, kitchen]) expect(await page.locator('img[src="x"]').count()).toBe(0);
  175 |   expect(await guest.title()).toBe(title);
  176 |   // Two Rasam and one Plain Dosa, whatever the notes say.
  177 |   expect(sql(`SELECT subtotal_minor = (SELECT 2 * a.base_price_minor + b.base_price_minor FROM menu_items a, menu_items b WHERE a.name = 'Rasam' AND b.name = 'Plain Dosa') FROM bills`)).toBe('t');
  178 | });
  179 | 
  180 | test('@states the phone shows what became of every order, by itself and after a lost connection', async ({ browser }) => {
  181 |   test.setTimeout(90_000);
  182 |   const guest = await phone(browser);
  183 |   await expect(guest.getByText('Ask staff for price').first()).toBeVisible();
  184 |   const noPrice = sql(`SELECT name FROM menu_items WHERE pricing_status = 'PRICE_REQUIRED' ORDER BY name LIMIT 1`);
  185 |   await guest.getByPlaceholder(/Search/).first().fill(noPrice);
  186 |   await expect(guest.getByRole('heading', { name: noPrice })).toBeVisible();
  187 |   await expect(guest.getByRole('button', { name: `Customize and add ${noPrice}`, exact: true })).toHaveCount(0);
  188 |   const send = async () => {
  189 |     await guest.getByRole('button', { name: /^Menu/ }).first().click();
  190 |     await add(guest, 'Rasam');
  191 |     await guest.getByRole('button', { name: /View cart/ }).click();
  192 |     await guest.getByRole('button', { name: /Submit order/ }).click();
  193 |     await expect(guest.getByText('Waiting for confirmation')).toHaveCount(1);
  194 |   };
  195 |   await send();
  196 |   await guest.getByRole('button', { name: 'Withdraw order' }).click();
  197 |   await expect(guest.getByText('WITHDRAWN')).toBeVisible();
  198 | 
  199 |   await send();
  200 |   const waiter = await staff(browser, 'waiter');
  201 |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  202 |   await waiter.getByRole('button', { name: /^Reject/ }).first().click();
  203 |   await waiter.getByRole('textbox').last().fill('Rasam is finished for today');
  204 |   await waiter.getByRole('button', { name: /Confirm reject/i }).click();
  205 |   await expect(guest.getByText('REJECTED')).toBeVisible();
  206 |   await expect(guest.getByText(/Rasam is finished for today/)).toBeVisible();
  207 |   expect(sql(`SELECT (SELECT count(*) FROM kitchen_tasks) || ' ' || (SELECT count(*) FROM bill_items)`)).toBe('0 0');
  208 | 
  209 |   // The phone is out of reach while staff accept and the kitchen begins; afterwards it is right without a reload.
  210 |   await send();
  211 |   await guest.context().setOffline(true);
  212 |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
  213 |   await expect(waiter.getByText(/accepted and queued for kitchen/)).toBeVisible();
  214 |   const kitchen = await staff(browser, 'kitchen', 1280);
  215 |   await kitchen.getByRole('tab', { name: station('Rasam') }).click();
  216 |   await kitchen.getByRole('button', { name: 'Start preparing' }).click();
  217 |   await kitchen.getByRole('button', { name: 'Mark ready' }).click();
  218 |   await expect(guest.getByText('Waiting for confirmation')).toHaveCount(1);
  219 |   problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED/.test(p)));
  220 |   await guest.context().setOffline(false);
  221 |   await expect(guest.getByText(/Ready for serving/)).toBeVisible({ timeout: 15_000 });
  222 |   await expect(guest.getByText(/^Served/)).toHaveCount(0);
  223 |   await waiter.getByRole('button', { name: /^Serving\b/ }).first().click();
  224 |   await waiter.getByRole('button', { name: 'Mark served' }).click();
  225 |   await expect(guest.getByText(/^Served/)).toBeVisible();
  226 |   for (const text of ['WITHDRAWN', 'REJECTED', 'ACCEPTED']) await expect(guest.getByText(text)).toBeVisible();
  227 |   await shot(guest, 'states-375');
  228 |   problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED/.test(p)));
  229 | });
  230 | 
```