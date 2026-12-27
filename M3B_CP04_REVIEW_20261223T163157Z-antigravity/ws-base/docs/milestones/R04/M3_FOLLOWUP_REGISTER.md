# R04 to M3 targeted follow-up register

**Status:** REGISTERED by owner decision (2026-12-23) for targeted M3 follow-up. **Not authorized for
implementation** until M3 begins. Source: the independent acceptance of `469ebadd5271a622ea0c83f8c7517f015b1380f7`,
package `F:\DineFlow-Review-Packages\R04_I_CLAUDE_20261223T060253Z-independent` (`FINDINGS_LEDGER.md`).
R04F-A13 was added by owner decision at the R04 freeze (2026-12-23) from the final acceptance package
`F:\DineFlow-Review-Packages\R04_FINAL_CLAUDE_20261223T082505Z-acceptance` (`A13_DIAGNOSIS.md`).
None of these findings is material to R04 acceptance. Their findings, severity and evidence are preserved as
recorded.

| ID | Title | Severity | Origin |
|---|---|---|---|
| R04I-C-02 | Order display number can collide | P2 reliability | Pre-existing since M2C `1b89385` |
| R04I-C-01 | Staff POS warning can be off-screen; disabled Confirm unexplained | P3 usability | Introduced with R04 POS reconciliation |
| R04I-C-04 | Staff POS success handler can trim another table's cart after a table switch | P3 edge case | Pre-existing; narrowed by R04 |
| R04F-A13 | Staff sign-out triggers bounded 401 requests from still-mounted views | P3 noise, non-blocking | Present in the R04 candidate; observed in Skydive |

---

## R04I-C-02: Order display number can collide
- **Finding:** `generateOrderDisplayNumber` (`apps/api/src/modules/orders/order-acceptance.service.ts:32-38`) returns
  `ORD-HHMMSS-<100..999>` from the UTC time of day only. `orders` has `@@unique([restaurantId, displayNumber])`
  (`apps/api/prisma/schema.prisma:670`), and none of the three create paths (`orders.service.ts:354`, `:549`,
  `order-acceptance.service.ts:298`) retries on a unique violation (P2002). The key space is 86 400 x 900 per
  restaurant and repeats daily.
- **Evidence:** source review. One unexplained `500` on `POST /staff/sessions/:id/pos-orders` was recorded in a
  concurrent review run (`R04_K_20261223T053812Z-codex/api-reconciliation-int.log`). A collision is the most plausible
  cause but is **unconfirmed**: the server error was not logged. Two fresh full integration runs passed 69/69.
- **Impact:** a submission occasionally fails with `500`. Across about 10 000 orders per restaurant a collision becomes
  likely (birthday bound); the per-submission risk is small. Since R04 the client treats the `500` as "unknown",
  checks, receives `NOT_COMMITTED` and resends. That costs one extra step and creates no duplicate.
- **Proposed correction:** derive the number from a per-restaurant sequence, or retry generation on P2002 within the
  transaction.
- **Proposed acceptance criteria:**
  1. A unit or integration test that forces a display-number collision shows the create succeeds with a distinct
     number, or that collisions are impossible by construction.
  2. Display numbers remain unique per restaurant across day boundaries (a test with a fixed clock spanning two days).
  3. `reconciliation.int.test.ts`, `idempotency.int.test.ts` and the full integration suite pass. The official gate
     passes, with the financial proof unchanged.

## R04I-C-01: Staff POS warning can be off-screen; disabled Confirm unexplained
- **Finding:** after a lost POS answer, the "An order for this table was not confirmed…" warning and the
  **Check earlier order** button render at the top of the POS page
  (`apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx`, above the panel). When the menu is scrolled, the
  sticky "Current order" panel stays in view without them. After the order is changed, **Confirm & send to kitchen**
  is disabled (`WaiterPosPanel.tsx:534`) with no reason beside it.
- **Evidence:** `evidence/browser/notice-pos-unsettled-1440.png` in the acceptance package. Behaviour is otherwise
  correct: `pos-switch-independent.mjs` 5/5 and `notices-responsive.mjs` POS 768/1440 PASS.
- **Impact:** usability only. The design is fail-safe: no duplicate order, no financial effect.
- **Proposed correction:** render the existing warning (or a short reason with the **Check earlier order** action)
  inside the "Current order" panel, or tie it to the disabled button with `aria-describedby`. Wording and design tokens
  are unchanged; no redesign.
- **Proposed acceptance criteria:**
  1. At 768, 1024 and 1440 widths, with the menu scrolled to its end, the reason and the **Check earlier order** action
     are visible within the viewport next to the disabled Confirm.
  2. The disabled Confirm exposes its reason to assistive technology (`aria-describedby` or an equivalent accessible
     description).
  3. `WaiterPosPanel.lostAnswer.test.tsx` and the POS browser checks (lost answer, larger re-entry blocked, table
     switch and back, Send these too / Remove them) pass, with exact order and bill counts unchanged.

## R04I-C-04: Staff POS success handler can trim another table's cart after a table switch
- **Finding:** `submitPosMutation.onSuccess` subtracts the sent lines from whatever cart is current
  (`setCart((current) => withoutSent(current, lines))` in `WaiterPosPanel.tsx`). The **Active table** selector stays
  enabled while a send is in flight. If a waiter switches table mid-send and adds the same dish, that quantity could be
  reduced when the earlier answer arrives. Before R04 the handler cleared the whole cart.
- **Evidence:** source review only; not browser-reproduced.
- **Impact:** under-ordering the waiter can see; never a duplicate or financial overcharge.
- **Proposed correction:** ignore a success whose `sessionId` no longer equals the active session (keeping the
  success message for the original table), or disable the selector while a send is pending.
- **Proposed acceptance criteria:**
  1. A unit test: send on table A with its answer held, switch to table B, add the same dish, release A's answer.
     B's cart is unchanged, and A's order is reported for table A.
  2. A browser check of the same sequence shows exact order counts: A 1, B 0 until B is sent.
  3. Existing POS lost-answer tests and browser checks still pass.

## R04F-A13: Staff sign-out triggers bounded 401 requests from still-mounted views
- **Finding:** at staff sign-out, the server revokes the session and emits `staff.revoked` to that session's sockets
  before the logout response reaches the client. The handler in `apps/operations/src/lib/realtime.ts` invalidates
  `['auth','me']` and removes the `kitchen`/`service`/`staff`/`billing` queries while workspace views are still
  mounted. Each mounted protected query refetches once and is refused with `401`:
  - two requests for a manager on the billing view (`/auth/me`, `/billing/bills`);
  - up to four for a waiter.

  `logout()` in `apps/operations/src/features/auth/context/AuthContext.tsx` then clears the cache, and the route guard
  navigates to `/login`.
- **Evidence:** real-browser probes against an owned, disposable loopback runtime (`evidence/a13-probe.json` and
  `evidence/a13-deeplink.json` in the package above).
  - The 401s start 6–7 ms before the logout response, and within 1 ms of the `staff.revoked` frame.
  - The Skydive API log shows the same pattern after all 17 sign-outs, for every role.
  - The cause is inferred from code and timing; it was not stack-traced.
- **Impact:** console and network noise only. Verified:
  - no protected `2xx` after logout, and no bill data in the DOM after sign-out;
  - no retry loop and no uncaught exception;
  - no stale data for the next account in the same tab (kitchen, cashier);
  - Back and deep-link navigation stay safe;
  - the old cookie is refused server-side.
- **Proposed correction:** on a self-initiated logout, either:
  - cancel or disable protected queries before the logout POST, for example `queryClient.cancelQueries` plus an
    "ending session" flag checked by `enabled`; or
  - ignore `staff.revoked` for the session the client is itself ending.
- **Proposed acceptance criteria:**
  1. A real-browser sign-out from each workspace (waiter, kitchen, cashier, owner/manager billing) issues no
     protected request after the logout POST starts. The bootstrap `/auth/me` on `/login` is the only request allowed.
  2. All A13 safety checks above still pass. A server-initiated revocation (another device or an admin revoke)
     still clears the workspace and returns to `/login`.
