# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\sign-out.spec.ts >> @payment MF-29: signing out while a payment is on its way: it is stored once, or not at all, and the bill says which
- Location: tests\e2e\m3f\sign-out.spec.ts:188:1

# Error details

```
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 1
Received:    0

Call Log:
- Timeout 5000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - banner [ref=e5]:
    - generic [ref=e6]:
      - paragraph [ref=e7]: Ramanam · Cashier workspace
      - heading "Checkout command center" [level=1] [ref=e8]
    - generic [ref=e9]:
      - generic [ref=e10]: Meera Nair
      - button "Sign out" [ref=e11]
  - main [ref=e15]:
    - generic [ref=e16]:
      - generic [ref=e17]:
        - generic [ref=e18]:
          - paragraph [ref=e19]: Review visits, finalize bills, and record verified payments.
          - generic [ref=e20]: Authorized
        - status [ref=e22]:
          - generic [ref=e26]: Authenticated cashier workspace · Actor verified by server
      - generic [ref=e27]:
        - generic [ref=e28]:
          - generic [ref=e29]:
            - paragraph [ref=e30]: Bill requests
            - paragraph [ref=e31]: "0"
          - generic [ref=e32]:
            - paragraph [ref=e33]: Outstanding (1)
            - paragraph [ref=e34]: ₹168.00
          - generic [ref=e35]:
            - paragraph [ref=e36]: Collected (0)
            - paragraph [ref=e37]: ₹0.00
        - generic [ref=e38]:
          - tablist "Cashier views" [ref=e39]:
            - tab "Checkout queue (1)" [selected] [ref=e40]
            - tab "Transactions (0)" [ref=e41]
          - button "Refresh billing data" [ref=e42]: Refresh
        - generic [ref=e48]:
          - button "Select Table T2 bill" [ref=e50]:
            - generic [ref=e51]:
              - generic [ref=e52]:
                - paragraph [ref=e53]: Table T2
                - paragraph [ref=e54]: Main Hall · 1 order
              - generic [ref=e55]: FINALIZED
            - generic [ref=e56]:
              - generic [ref=e57]: ₹168.00
              - generic [ref=e58]: Ready
          - generic [ref=e60]:
            - generic [ref=e61]:
              - generic [ref=e62]:
                - paragraph [ref=e63]: Table T2 · Main Hall
                - heading "Table T2 — Bill review" [level=2] [ref=e64]
                - paragraph [ref=e65]: "1 accepted order · Visit CLOSING · Revision #1"
              - generic [ref=e66]: FINALIZED
            - generic [ref=e69]:
              - generic [ref=e70]:
                - paragraph [ref=e71]: 1 × Rasam
                - paragraph [ref=e72]: ORD-000001 · Main Kitchen · Served
              - generic [ref=e73]: ₹160.00
            - generic [ref=e75]:
              - generic [ref=e76]:
                - generic [ref=e77]: Food subtotal
                - generic [ref=e78]: ₹160.00
              - generic [ref=e79]:
                - generic [ref=e80]: Demo CGST (2.5%)
                - generic [ref=e81]: ₹4.00
              - generic [ref=e82]:
                - generic [ref=e83]: Demo SGST (2.5%)
                - generic [ref=e84]: ₹4.00
              - generic [ref=e85]:
                - generic [ref=e86]: Total payable
                - generic [ref=e87]: ₹168.00
              - paragraph [ref=e88]: Demonstration tax (Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy) — not a statutory tax invoice.
            - generic [ref=e89]:
              - heading "Record verified full settlement" [level=3] [ref=e93]
              - radiogroup "Payment method" [ref=e94]:
                - button "Cash" [ref=e95]
                - button "External UPI" [ref=e96]
                - button "External Card" [ref=e97]
              - generic [ref=e98]:
                - status [ref=e99]:
                  - generic [ref=e102]: Verify the full payment on the restaurant's external terminal/app before recording. Do not rely on a guest screenshot alone.
                - generic [ref=e103]:
                  - text: External reference (optional)
                  - textbox "External reference (optional)" [ref=e104]:
                    - /placeholder: UPI transaction reference
                - generic [ref=e105]:
                  - button "Verified" [ref=e106]
                  - button "Uncertain" [ref=e107]
                  - button "Failed" [ref=e108]
                - generic [ref=e109] [cursor=pointer]:
                  - checkbox "I have verified full payment receipt on the external terminal/app." [checked] [ref=e110]
                  - generic [ref=e111]: I have verified full payment receipt on the external terminal/app.
              - generic [ref=e112]:
                - paragraph [ref=e113]: Confirm settlement — Table T2
                - paragraph [ref=e114]:
                  - text: "Method:"
                  - strong [ref=e115]: External UPI
                  - text: "· Payable:"
                  - strong [ref=e116]: ₹168.00
                - generic [ref=e117]:
                  - button "Cancel" [ref=e118]
                  - button "Confirm & issue receipt" [active] [ref=e119]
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
  19 |   expect(seen.problems).toEqual([]);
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
> 61 |     arrived: (n = 1) => expect.poll(() => held.length).toBeGreaterThanOrEqual(n),
     |                                                        ^ Error: expect(received).toBeGreaterThanOrEqual(expected)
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