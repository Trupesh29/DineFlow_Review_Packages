# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\sign-out.spec.ts >> @answer MF-26, MF-27: the server did it, but its answer is lost
- Location: tests\e2e\m3f\sign-out.spec.ts:88:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "Failed to fetch",
+ ]
```

# Page snapshot

```yaml
- main [ref=f2e3]:
  - generic [ref=f2e4]:
    - generic [ref=f2e5]:
      - generic [ref=f2e6]:
        - generic [ref=f2e7]:
          - generic [ref=f2e8]: D
          - generic [ref=f2e9]: DineFlow
        - heading "One connected restaurant." [level=1] [ref=f2e10]
        - paragraph [ref=f2e11]: Access your authorized operations workspace.
        - generic [ref=f2e12]:
          - generic [ref=f2e13]:
            - generic [ref=f2e14]: T01
            - paragraph [ref=f2e16]: Available
            - paragraph [ref=f2e17]: Available · 4 seats
          - generic [ref=f2e18]:
            - generic [ref=f2e19]: T02
            - paragraph [ref=f2e21]: Preparing
            - paragraph [ref=f2e22]: Occupied · 3 guests
          - generic [ref=f2e23]:
            - generic [ref=f2e24]: T03
            - paragraph [ref=f2e29]: Dining
            - paragraph [ref=f2e30]: Occupied · 3 guests
          - generic [ref=f2e31]:
            - generic [ref=f2e32]: T04
            - paragraph [ref=f2e34]: Available
            - paragraph [ref=f2e35]: Available · 6 seats
      - paragraph [ref=f2e36]: Illustrative product preview
    - generic [ref=f2e37]:
      - paragraph [ref=f2e38]: Staff Access
      - heading "Sign in to DineFlow" [level=2] [ref=f2e39]
      - paragraph [ref=f2e40]: Use your restaurant staff credentials.
      - generic [ref=f2e41]:
        - generic [ref=f2e42]:
          - generic [ref=f2e43]: Email
          - textbox "Email" [required] [ref=f2e44]:
            - /placeholder: staff@ramanam.demo
        - generic [ref=f2e45]:
          - generic [ref=f2e46]: Password
          - generic [ref=f2e47]:
            - textbox "Password" [required] [ref=f2e48]:
              - /placeholder: ••••••••
            - button "Show password" [ref=f2e49]
        - button "Sign in" [ref=f2e53]
      - paragraph [ref=f2e54]: Role home determined by server authorization.
```

# Test source

```ts
  1  | /** M3F browser tests: the staff-order support of M3E, and a phone at the table. */
  2  | import { expect, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test';
  3  | import { BASE, sql } from '../m3e/pos-support.ts';
  4  | 
  5  | export * from '../m3e/pos-support.ts';
  6  | 
  7  | /** Page errors and server errors of every page opened here. An empty list only counts together with `answers`. */
  8  | export const seen = { problems: [] as string[], answers: 0 };
  9  | export function watch(context: BrowserContext) {
  10 |   context.on('weberror', (e) => seen.problems.push(e.error().message));
  11 |   context.on('response', (r) => {
  12 |     if (!r.url().includes('/api/')) return;
  13 |     seen.answers += 1;
  14 |     if (r.status() >= 500) seen.problems.push(`${r.status()} ${r.url()}`);
  15 |   });
  16 | }
  17 | export function expectNoProblems() {
  18 |   expect(seen.answers, 'answers were really watched').toBeGreaterThan(5);
> 19 |   expect(seen.problems).toEqual([]);
     |                         ^ Error: expect(received).toEqual(expected) // deep equality
  20 | }
  21 | export async function newPage(browser: Browser, width = 1280, height = 900) {
  22 |   const context = await browser.newContext({ viewport: { width, height } });
  23 |   watch(context);
  24 |   return context.newPage();
  25 | }
  26 | export const tableAddress = (table: string) => `${BASE}/guest/table/${sql(`SELECT qr_identifier FROM restaurant_tables WHERE table_number = '${table}'`)}`;
  27 | export async function startOrdering(page: Page) {
  28 |   await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  29 |   await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  30 | }
  31 | export async function phoneAt(browser: Browser, table: string) {
  32 |   const page = await newPage(browser, 390, 844);
  33 |   await page.goto(tableAddress(table));
  34 |   await startOrdering(page);
  35 |   return page;
  36 | }
  37 | export async function putInCart(page: Page, dish: string) {
  38 |   await page.getByPlaceholder(/Search/).first().fill(dish);
  39 |   await page.getByRole('button', { name: `Customize and add ${dish}`, exact: true }).click();
  40 |   await page.getByRole('button', { name: /Add to order/ }).click();
  41 | }
  42 | export const openCart = (page: Page) => page.getByRole('button', { name: /View cart/ }).click();
  43 | export const submitOrder = (page: Page) => page.getByRole('button', { name: /Submit order/ });
  44 | 
  45 | /** Requests wait before they reach the server, or their answers wait on the way back, until `release`. */
  46 | export async function hold(page: Page, url: string | RegExp, where: 'before the server' | 'before the page', method = 'POST') {
  47 |   const held: Array<() => Promise<unknown>> = [];
  48 |   const texts: string[] = [];
  49 |   let open = false; // removing the route instead would let go of what it holds
  50 |   await page.route(url, async (route: Route) => {
  51 |     if (open || route.request().method() !== method) return route.fallback();
  52 |     if (where === 'before the server') {
  53 |       held.push(() => route.continue());
  54 |       return;
  55 |     }
  56 |     const response = await route.fetch();
  57 |     texts.push(await response.text());
  58 |     held.push(() => route.fulfill({ response }));
  59 |   });
  60 |   return {
  61 |     arrived: (n = 1) => expect.poll(() => held.length).toBeGreaterThanOrEqual(n),
  62 |     count: () => held.length,
  63 |     /** What the held answers say. */
  64 |     texts,
  65 |     async release() {
  66 |       open = true;
  67 |       for (const go of held.splice(0)) await go();
  68 |     },
  69 |   };
  70 | }
  71 | 
```