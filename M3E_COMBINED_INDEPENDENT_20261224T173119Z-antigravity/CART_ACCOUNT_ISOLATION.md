# IR03 & IR04 — Visit-Scoped Carts, Account Isolation & Logout Review

## Assessment: ACCEPTED
- Draft storage key format: `dineflow-pos-cart-v1:${restaurantId}:${staffId}:${sessionId}` — strictly scoped to restaurant, staff member, and visit (never table number).
- `claimPosCarts(who)` clears any carts belonging to a different staff/restaurant and rotates the in-memory `epoch`.
- `releasePosCarts()` on explicit sign-out clears all unsent drafts while preserving unanswered submission records (`dineflow-pos-submission-v1:*`).
- `withoutSent()` removes only exact sent `lineId`/quantities; newly added dishes remain untouched and trigger `review: true` when an earlier submission settles.
- **Verified:**
  - `pos-carts.spec.ts`: `@late` (A→B→A late response retains new dish), `@keep` (reload, multi-tab, expired cookie, logout), `@account` (staff isolation), `@turnover` (closed visit read-only), `@closing` (checkout read-only until reopen), `@unknown` (floor 503 & sold-out) — **6/6 PASS**.
  - `WaiterPosPanel.visitCarts.test.tsx`: **18/18 PASS**.
  - `posCarts.test.ts`: **24/24 PASS**.
