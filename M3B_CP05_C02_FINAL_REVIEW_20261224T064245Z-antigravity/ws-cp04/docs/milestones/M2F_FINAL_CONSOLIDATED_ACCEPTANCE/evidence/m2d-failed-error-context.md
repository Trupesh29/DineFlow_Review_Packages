# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2d-operations.spec.ts >> M2D Ramanam — Kitchen Preparation, Serving, Service Requests & Connected Operations >> Full Ramanam M2D lifecycle: M2C ₹745.50 setup, station KDS, live Socket.IO updates, serving, water request, BILL -> CLOSING, and responsive checks
- Location: tests\e2e\m2d-operations.spec.ts:9:3

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('button', { name: 'Mark served' })
Expected: 1
Received: 2
Timeout:  10000ms

Call log:
  - Expect "toHaveCount" getByRole('button', { name: 'Mark served' }) with timeout 10000ms
  - waiting for getByRole('button', { name: 'Mark served' })
    23 × locator resolved to 2 elements
       - unexpected value "2"

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]:
        - generic [ref=e7]: D
        - generic [ref=e8]: DineFlow
      - paragraph [ref=e9]: Waiter workspace
      - navigation "Waiter workspace navigation" [ref=e10]:
        - button "Live floor M2B" [ref=e11]:
          - generic [ref=e12]: Live floor
          - generic [ref=e13]: M2B
        - button "Orders M2C" [ref=e14]:
          - generic [ref=e15]: Orders
          - generic [ref=e16]: M2C
        - button "POS M2C" [ref=e17]:
          - generic [ref=e18]: POS
          - generic [ref=e19]: M2C
        - button "Serving (2)" [ref=e20]
        - button "Requests M2D" [ref=e22]:
          - generic [ref=e23]: Requests
          - generic [ref=e24]: M2D
    - generic [ref=e25]:
      - paragraph [ref=e26]: Ramanam
      - paragraph [ref=e27]: Authentic South Indian
      - paragraph [ref=e28]: Rahul Verma · WAITER
  - generic [ref=e29]:
    - banner [ref=e30]:
      - generic [ref=e31]:
        - paragraph [ref=e32]: Ramanam · Waiter workspace
        - heading "Ready to serve" [level=1] [ref=e33]
      - generic [ref=e34]:
        - generic [ref=e35]: Rahul Verma
        - button "Sign out" [ref=e36]
    - main [ref=e40]:
      - generic [ref=e41]:
        - generic [ref=e42]:
          - generic [ref=e43]:
            - paragraph [ref=e44]: Collect ready dishes from kitchen stations and confirm table delivery.
            - generic [ref=e45]: Authorized
          - status [ref=e47]:
            - generic [ref=e51]: Authenticated waiter workspace · Actor verified by server
        - generic [ref=e52]:
          - status [ref=e53]:
            - generic [ref=e57]: Dish marked as served.
          - generic [ref=e58]:
            - generic [ref=e59]:
              - generic [ref=e60]:
                - generic [ref=e61]:
                  - paragraph [ref=e62]: Table T1 · Main Hall
                  - paragraph [ref=e63]: "ORD-095546-382 · Beverages · Waiter: Rahul Verma"
                - generic [ref=e64]: Ready to serve
              - paragraph [ref=e66]: 1 × South Indian Filter Coffee
              - generic [ref=e67]:
                - generic [ref=e68]: Ready at 03:25 PM
                - button "Mark served" [disabled] [ref=e69]
            - generic [ref=e70]:
              - generic [ref=e71]:
                - generic [ref=e72]:
                  - paragraph [ref=e73]: Table T1 · Main Hall
                  - paragraph [ref=e74]: "ORD-095547-946 · Idli & Steaming · Waiter: Rahul Verma"
                - generic [ref=e75]: Ready to serve
              - paragraph [ref=e77]: 1 × Thatte Idli
              - generic [ref=e78]:
                - generic [ref=e79]: Ready at 03:25 PM
                - button "Mark served" [disabled] [ref=e80]
```

# Test source

```ts
  84  | 
  85  |     await guestPage.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  86  |     await guestPage.getByRole('button', { name: 'Increase quantity' }).click();
  87  |     await guestPage.getByRole('button', { name: /Add to order · ₹340/ }).click();
  88  | 
  89  |     await guestPage.getByRole('button', { name: 'Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)' }).click();
  90  |     await guestPage.getByRole('dialog').getByRole('radio', { name: /Sweet/ }).check();
  91  |     await guestPage.getByRole('button', { name: /Add to order · ₹80/ }).click();
  92  | 
  93  |     await guestPage.getByRole('button', { name: /View cart/ }).click();
  94  |     await guestPage.getByRole('button', { name: /Submit order · ₹441\.00/ }).click();
  95  |     await expect(guestPage.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10000 });
  96  | 
  97  |     // Waiter accepts QR Order 1
  98  |     await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
  99  |     await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  100 |     await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
  101 | 
  102 |     // Guest completes promotion
  103 |     await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
  104 | 
  105 |     // 5. Waiter places Staff POS order (South Indian Filter Coffee ₹80)
  106 |     await waiterPage.getByRole('button', { name: /^POS\b/ }).first().click();
  107 |     await waiterPage.getByLabel('Search POS menu').fill('South Indian Filter Coffee');
  108 |     await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
  109 |     await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
  110 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
  111 |     await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });
  112 | 
  113 |     // 6. Approved guest submits Additional QR Order (1 x Thatte Idli ₹210)
  114 |     await guestPage.getByRole('button', { name: /^Menu$/ }).click();
  115 |     await guestPage.getByRole('button', { name: 'Customize and add Thatte Idli' }).click();
  116 |     await guestPage.getByRole('button', { name: /Add to order · ₹210/ }).click();
  117 |     await guestPage.getByRole('button', { name: /View cart/ }).click();
  118 |     await guestPage.getByRole('button', { name: /Submit order/ }).click();
  119 |     await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
  120 | 
  121 |     await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
  122 |     await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
  123 |     await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
  124 | 
  125 |     // 7. Kitchen sees tasks via Socket.IO / station tabs -> captures desktop & mobile screenshots
  126 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  127 |     await expect(kitchenPage.getByText(/2 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
  128 |     await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-desktop-1440.png`, fullPage: false });
  129 | 
  130 |     await kitchenPage.setViewportSize({ width: 390, height: 844 });
  131 |     await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-mobile-390.png`, fullPage: false });
  132 |     const touchStartButton = kitchenPage.getByRole('button', { name: 'Start preparing' }).first();
  133 |     const touchStartBounds = await touchStartButton.boundingBox();
  134 |     expect(touchStartBounds?.width).toBeGreaterThanOrEqual(44);
  135 |     expect(touchStartBounds?.height).toBeGreaterThanOrEqual(44);
  136 |     await touchStartButton.tap();
  137 |     await kitchenPage.setViewportSize({ width: 1440, height: 900 });
  138 | 
  139 |     // 8. Kitchen starts Masala Dosa -> Guest sees "Being prepared · Dosa" via Socket.IO without reload
  140 |     await expect(guestPage.getByText(/Being prepared · Dosa/)).toBeVisible({ timeout: 10000 });
  141 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-preparing-390.png`, fullPage: false });
  142 | 
  143 |     // Kitchen marks Masala Dosa ready -> Guest sees "Ready for serving · Dosa"
  144 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  145 |     await expect(guestPage.getByText(/Ready for serving · Dosa/)).toBeVisible({ timeout: 10000 });
  146 |     await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2d-kitchen-ready-1440.png`, fullPage: false });
  147 | 
  148 |     // Kitchen prepares & marks ready Beverages (Fresh Lime Soda + Filter Coffee) and Idli & Steaming (Thatte Idli)
  149 |     await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
  150 |     await expect(kitchenPage.getByText(/Fresh Lime Soda/).first()).toBeVisible({ timeout: 10000 });
  151 |     for (let i = 0; i < 2; i++) {
  152 |       await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  153 |       await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  154 |     }
  155 | 
  156 |     await kitchenPage.getByRole('tab', { name: /^Idli & Steaming\b/ }).click();
  157 |     await expect(kitchenPage.getByText(/Thatte Idli/).first()).toBeVisible({ timeout: 10000 });
  158 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  159 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  160 | 
  161 |     // 9. Waiter opens Serving tab -> sees all 4 ready items -> serves all 4
  162 |     await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
  163 |     await expect(waiterPage.getByText(/2 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
  164 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-serving-1440.png`, fullPage: false });
  165 | 
  166 |     await waiterPage.setViewportSize({ width: 390, height: 844 });
  167 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-serving-390.png`, fullPage: false });
  168 |     await waiterPage.setViewportSize({ width: 1440, height: 900 });
  169 | 
  170 |     const serveBtns = waiterPage.getByRole('button', { name: 'Mark served' });
  171 |     await expect(serveBtns).toHaveCount(4, { timeout: 10000 });
  172 | 
  173 |     // Serve first item (Masala Dosa) -> Guest sees "Served · Dosa"
  174 |     await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
  175 |     await serveBtns.first().click();
  176 |     await expect(serveBtns).toHaveCount(3, { timeout: 10000 });
  177 |     await expect(guestPage.getByText(/Served · Dosa/)).toBeVisible({ timeout: 10000 });
  178 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-served-390.png`, fullPage: false });
  179 | 
  180 |     // Serve remaining 3 items
  181 |     for (let remaining = 2; remaining >= 0; remaining--) {
  182 |       await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
  183 |       await serveBtns.first().click();
> 184 |       await expect(serveBtns).toHaveCount(remaining, { timeout: 10000 });
      |                               ^ Error: expect(locator).toHaveCount(expected) failed
  185 |     }
  186 |     await expect(waiterPage.getByText('No ready dishes awaiting serving right now.')).toBeVisible({ timeout: 10000 });
  187 | 
  188 |     // 10. Guest Service Requests -> WATER -> Waiter acknowledges & completes -> BILL -> CLOSING
  189 |     await guestPage.getByRole('button', { name: /^Service$/ }).click();
  190 |     await expect(guestPage.getByText('Table assistance')).toBeVisible({ timeout: 10000 });
  191 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-service-390.png`, fullPage: false });
  192 | 
  193 |     await guestPage.getByRole('button', { name: 'Request', exact: true }).first().click();
  194 |     await expect(guestPage.getByText('Requested').first()).toBeVisible({ timeout: 10000 });
  195 | 
  196 |     await waiterPage.getByRole('button', { name: /^Requests/ }).first().click();
  197 |     await expect(waiterPage.getByText(/Table T1 · Water/)).toBeVisible({ timeout: 10000 });
  198 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-requests-1440.png`, fullPage: false });
  199 | 
  200 |     await waiterPage.getByRole('button', { name: 'Acknowledge' }).first().click();
  201 |     await expect(guestPage.getByText('Acknowledged').first()).toBeVisible({ timeout: 10000 });
  202 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-request-ack-390.png`, fullPage: false });
  203 | 
  204 |     await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
  205 |     await expect(guestPage.getByText('Completed').first()).toBeVisible({ timeout: 10000 });
  206 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-request-done-390.png`, fullPage: false });
  207 | 
  208 |     // Guest requests BILL -> session transitions to CLOSING
  209 |     await guestPage.getByRole('button', { name: 'Request bill' }).click();
  210 |     await expect(guestPage.getByText(/Bill preparation is underway/i)).toBeVisible({ timeout: 10000 });
  211 |     await expect(guestPage.getByText(/Verified table access active/i)).toHaveCount(0);
  212 |     await expect(guestPage.getByText(/Your bill is being prepared/i)).toBeVisible({ timeout: 10000 });
  213 |     await guestPage.screenshot({ path: `${SHOT_DIR}/m2d-guest-bill-closing-390.png`, fullPage: false });
  214 | 
  215 |     // Waiter sees outstanding BILL request without generic Complete or Dismiss actions
  216 |     await expect(waiterPage.getByText(/Table T1 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
  217 |     await expect(waiterPage.getByText('Bill requested — awaiting cashier.')).toBeVisible({ timeout: 10000 });
  218 |     await expect(waiterPage.getByRole('button', { name: 'Complete' })).toHaveCount(0);
  219 |     await expect(waiterPage.getByRole('button', { name: 'Dismiss' })).toHaveCount(0);
  220 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2d-waiter-bill-request-1440.png`, fullPage: false });
  221 | 
  222 |     // 11. T1 is CLOSING, but T2 remains independently usable and bills independently.
  223 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  224 |     await waiterPage.getByRole('button', { name: /^T2\b/ }).click();
  225 |     await waiterPage.getByLabel('Number of guests').fill('1');
  226 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  227 |     await expect(waiterPage.getByText(/Table T2 activated/)).toBeVisible({ timeout: 10000 });
  228 | 
  229 |     await guestT2Page.goto(`${ORIGIN}/guest/table/${t2.qrIdentifier}`);
  230 |     await expect(guestT2Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
  231 |     await guestT2Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  232 |     await guestT2Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
  233 |     await guestT2Page.getByRole('button', { name: /View cart/ }).click();
  234 |     await guestT2Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
  235 |     await expect(guestT2Page.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10000 });
  236 | 
  237 |     await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
  238 |     await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  239 |     await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
  240 |     await expect(guestT2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
  241 | 
  242 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  243 |     await expect(kitchenPage.getByText(/1 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
  244 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  245 |     await expect(guestT2Page.getByText(/Being prepared · Dosa/)).toBeVisible({ timeout: 10000 });
  246 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  247 |     await expect(guestT2Page.getByText(/Ready for serving · Dosa/)).toBeVisible({ timeout: 10000 });
  248 | 
  249 |     await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
  250 |     await expect(waiterPage.getByText(/1 × Masala Dosa/)).toBeVisible({ timeout: 10000 });
  251 |     await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  252 |     await expect(guestT2Page.getByText(/Served · Dosa/)).toBeVisible({ timeout: 10000 });
  253 |     await guestT2Page.screenshot({ path: `${SHOT_DIR}/m2d-t2-served-390.png`, fullPage: false });
  254 | 
  255 |     await guestT2Page.getByRole('button', { name: /^Service$/ }).click();
  256 |     await guestT2Page.getByRole('button', { name: 'Request bill' }).click();
  257 |     await expect(guestT2Page.getByText(/Your bill is being prepared/i)).toBeVisible({ timeout: 10000 });
  258 |     await waiterPage.getByRole('button', { name: /^Requests/ }).first().click();
  259 |     await expect(waiterPage.getByText(/Table T1 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
  260 |     await expect(waiterPage.getByText(/Table T2 · Bill \/ Checkout/)).toBeVisible({ timeout: 10000 });
  261 |     await guestT2Page.screenshot({ path: `${SHOT_DIR}/m2d-t2-bill-closing-390.png`, fullPage: false });
  262 | 
  263 |     // 12. Responsive horizontal-overflow check across 320, 390, 768, 1024, 1440, 1920
  264 |     for (const vp of [
  265 |       { width: 320, height: 640 },
  266 |       { width: 390, height: 844 },
  267 |       { width: 768, height: 1024 },
  268 |       { width: 1024, height: 768 },
  269 |       { width: 1440, height: 900 },
  270 |       { width: 1920, height: 1080 },
  271 |     ]) {
  272 |       for (const p of [guestPage, guestT2Page, waiterPage, kitchenPage]) {
  273 |         await p.setViewportSize(vp);
  274 |         const noOverflow = await p.evaluate(
  275 |           () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  276 |         );
  277 |         expect(noOverflow).toBe(true);
  278 |       }
  279 |     }
  280 | 
  281 |     expect(socketTrace.waiter.connected).toBe(true);
  282 |     expect(socketTrace.kitchen.connected).toBe(true);
  283 |     expect(socketTrace.guestT1.connected).toBe(true);
  284 |     expect(socketTrace.guestT2.connected).toBe(true);
```