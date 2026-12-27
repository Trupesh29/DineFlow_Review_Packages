# A10 Extended Guest Browser Privacy Proof

**Source:** `tests/e2e/m2f-exceptions-recovery-closure.spec.ts` (`A10 Extended` test) + `apps/guest/src/lib/guestPrivacy.ts`, `apps/guest/src/lib/realtime.ts`, `apps/guest/src/features/bill/GuestBillView.tsx`, `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx`  
**Verified Run:** `pnpm verify:m2f:ramanam` run `20261217T064332Z-df733c68` (`4 passed (27.4s)`)

## Populated Private State Prior to Closure (`Table T6`)

1. **Orders:** Submitted QR order for `South Indian Filter Coffee` (₹80 + 5% tax = ₹84.00); Waiter accepted (`Verified table access active`), Kitchen prepared/ready, Waiter served (`Orders` tab visible & populated).
2. **Service Requests:** Requested `WATER`, Waiter completed (`Water · Completed` visible).
3. **Cart (`localStorage`):** Added `Plain Dosa` to `dineflow-guest-cart-v1` prior to checkout.
4. **Bill & Settled Receipt:** Requested `BILL`, Cashier ran `Begin checkout` -> `Finalize bill` -> `Cash` exact `84.00` -> `Confirm & issue receipt`; Guest Bill view displayed `Payment recorded` and `Receipt RCP-...`.
5. **Live Query Cache Verification:** `#root` React 19 Fiber tree inspection (`QueryClientProvider.memoizedProps.client.getQueryCache().getAll()`) confirmed >= 4 populated private queries (`orders`, `service-requests`, `bill`, `receipt`) containing `"South Indian Filter Coffee"` and `"RCP-"` without adding any public production debug API.

## Revocation, In-Flight Race, History, Reconnect & Responsive Assertions

- **In-flight stale `GET /guest/orders` race:** Captured a genuine pre-closure `200 OK` response before `SETTLED` closure, closed `T6`, confirmed immediate DOM/cache/cart erasure (`Plain Dosa` absent from `localStorage`, `Payment recorded` / `Receipt RCP-` / `Verified table access active` / `South Indian Filter Coffee` absent from DOM), then released the held `200 OK` response—epoch guard (`guestPrivacyEpoch`) discarded the stale payload with zero retained private queries in `QueryCache` and zero DOM repopulation.
- **Forced WebSocket reconnect:** Positive pre-closure raw WebSocket probe received `df:ready`; post-closure probe with revoked browser cookies closed cleanly with `ready === false` and `closed === true`.
- **Browser Back / Forward & `pageshow`:** Navigated `guestPageA` -> `/guest/table/demo-table-05` -> `goBack()` -> `goForward()` -> `goBack()`; confirmed `QueryCache` contained zero private query data, `localStorage` contained no `Plain Dosa`, `sessionStorage.length === 0`, and direct `fetch` calls to `/api/v1/guest/{orders,bill,receipt,service-requests}` returned `[401, 401, 401, 401]`.
- **Mobile Viewports (`390px` & `320px`) & Keyboard:** Zero horizontal overflow (`scrollWidth <= innerWidth`) verified at `390x844` and `320x640` with Tab traversal and clean Family B activation (`m2f-a10-revoked-390.png`, `m2f-a10-revoked-320.png`, `m2f-a10-family-b-clean-320.png`).
