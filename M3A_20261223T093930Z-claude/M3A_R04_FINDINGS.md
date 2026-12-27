# M3A: R04 findings and new findings (A10)

Everything here comes from reading source. **No probe was run.** Reproductions are designs for later, in owned disposable environments only. Prefixes are defined in [M3A_SOURCE_AUDIT.md](M3A_SOURCE_AUDIT.md).

## Deferred R04 findings

### R04I-C-02 (P2, M3D): order display number can collide

- **Fact:** the number is UTC time plus a random value from 100 to 999 (`api:orders/order-acceptance.service.ts:32-38`). It is unique per restaurant in the database. Three create sites use it without handling a duplicate: `api:orders/orders.service.ts:354`, `api:orders/orders.service.ts:549`, `api:orders/order-acceptance.service.ts:298`.
- **Hypothesis:** the single unexplained 500 recorded in an R04 review run was such a collision. The server error was not logged, so this stays unproven.
- **Reproduction:** fix the clock and the random source in an integration test, then create two orders. The second fails with a unique violation.
- **Correction:** a database sequence. See [M3A_DATABASE_MIGRATION_PLAN.md](M3A_DATABASE_MIGRATION_PLAN.md).
- **Regression assertions:** the same forced clock and random source give two orders with different numbers; numbers stay unique across two days; old numbers are unchanged; reconciliation and idempotency suites pass. Tests M3-S12 and M3-I-MIG-02.

### R04I-C-01 (P3, M3E): POS warning off screen, disabled Confirm unexplained

- **Fact:** the warning and **Check earlier order** render above the page panels (`ops:features/waiter-pos/WaiterPosPanel.tsx:308-328`). Only the order panel is sticky, and only on wide screens (`ops:features/waiter-pos/WaiterPosPanel.tsx:446`). Confirm is disabled with no reason (`ops:features/waiter-pos/WaiterPosPanel.tsx:531-543`).
- **Reproduction:** hold a POS response after commit, change the cart, scroll the menu to its end at 1440 wide. Confirm is visible and disabled; the reason is not.
- **Correction:** show the reason and the check action inside the order panel and link it to the button with `aria-describedby`.
- **Regression assertions:** at 390, 768, 1024 and 1440 the reason and action are in view beside Confirm, and the button has an accessible description. Test M3-E-POS-03.

### R04I-C-04 (P3, M3E): a POS success can trim another table's cart

- **Fact:** the success handler subtracts the sent lines from whatever cart is current (`ops:features/waiter-pos/WaiterPosPanel.tsx:145-146`). The table selector stays enabled while sending (`ops:features/waiter-pos/WaiterPosPanel.tsx:358-366`). The check handler has the same weakness (`ops:features/waiter-pos/WaiterPosPanel.tsx:175-177`).
- **Not proven:** it has never been reproduced in a browser.
- **Reproduction:** hold table A's response with route interception, switch to table B, add the same dish, release the response. B loses that quantity.
- **Correction:** carts keyed by visit; each callback writes only to the visit it was sent for.
- **Regression assertions:** B's cart is unchanged, the message names table A, and the database has one order for A and none for B. Test M3-S16.

### R04F-A13 (P3, M3F): sign-out triggers protected requests that fail with 401

- **Fact:** the server revokes the session and signals the socket before it answers the logout (`repo:apps/api/src/modules/auth/auth.service.ts:221-226`). The client then drops queries while screens are still mounted (`ops:lib/realtime.ts:68-75`) and clears its state only after the logout request ends (`ops:features/auth/context/AuthContext.tsx:48-55`).
- **From R04 evidence, not repeated here:** 401s start 6 to 7 ms before the logout response. No data leaked and there was no retry loop.
- **Reproduction:** open each workspace, record requests, sign out, list protected requests started after the logout POST.
- **Correction:** set an "ending session" state before the POST that disables protected queries and ignores the revocation signal for this client's own sign-out. If the POST fails, leave that state and show the error.
- **Regression assertions:** no protected request starts after the logout POST, except the login page's `/auth/me`; revocation from elsewhere still clears the screen. Tests M3-E-SEC-02 and M3-E-SEC-03.

## New findings with reproduction designs

| ID | Severity | Reproduction design | Regression assertion |
|---|---|---|---|
| F-NEW-01 POS cart moves to another table | P1, provisional | Fill a cart for the selected table T5. Begin checkout for T5 by API. Refresh the floor. Read the header and press Confirm | Confirm is disabled with a reason; no order on any other table; cart stays with T5 (M3-E-POS-02) |
| F-NEW-02 Replacement cannot be completed | P2 | Approve browser A. Browser B requests a replacement. Look for B's code on every waiter screen | A waiter can release A from the table view; B then claims (M3-T03) |
| F-NEW-03 Pending order stranded | P2 | Approved guest submits; staff revoke the device by API; waiter accepts the order | Today `409 GUEST_CREDENTIAL_INVALID`. After the fix it is accepted once, with tasks and bill lines (M3-I-ACC-09) |
| F-NEW-04 Deadlock on shared dishes | P2 | Dishes A and B, with A's id lower. In a disposable database, a temporary insert trigger waits on a test lock for the A line. Visit 1 submits B then A and pauses holding B. Visit 2 confirms A and B, holds A and waits for B. Release the test lock | Both orders commit; the database logs no deadlock (M3-S02) |
| F-NEW-05 Rotation breaks a visit | P2 | Guest claims, owner rotates the QR, guest submits | Today `409 STALE_VISIT_CONTEXT`. After the fix, rotation is refused and the guest is unaffected (M3-I-QR-02) |
| F-NEW-07 Expired order accepted | P3 | A test transaction holds the menu row, so acceptance pauses after its status check. Set the order's expiry to the past, read the guest's orders, release | The order ends in one state and has tasks only if accepted (M3-I-SYNC-03) |
| F-NEW-08 Receipt number collision | P3 | Fix the random bytes, settle two bills on one day | Both settle, with different numbers (M3-S13 variant) |

**F-NEW-08 detail:** receipt numbers use 24 random bits per day (`api:billing/billing.service.ts:59-63`). At 100 receipts a day the daily chance of a collision is about 0.03%. The settlement would roll back completely, so no money record is lost.

**F-NEW-01** is the only one that can produce a wrong, charged order that looks normal to everyone. It was first rated P2. The owner now treats it as a provisional P1. The reproduction and minimal correction are in the [POS safety plan](M3B_POS_SAFETY_PLAN.md).
