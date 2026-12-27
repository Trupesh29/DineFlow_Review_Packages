# Waiter Concurrency and Responsive Proof — Final

Accepted source SHA: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`.

## Confirmed cache defect and correction

The prior independent audit proved that accepting an order could leave it in a filtered PENDING query result while the pending count stayed stale. The specific cause of the earlier missing T6 card was not proven. The correction updates affected waiter cache projections coherently, cancels stale order-list requests, and refetches authoritative data. The staff order-list API now marks responses no-store. Acceptance idempotency and version checks remain unchanged.

The component regression holds the post-accept GET at a controlled promise barrier. It verifies that the accepted order immediately leaves PENDING, the count changes once, unrelated cards remain actionable, and a later authoritative response adds a new T6 pending order and restores the count. It tests the confirmed stale projection and a delayed overlapping read; it does not claim to reproduce the original unexplained T6 trigger or cover every possible network schedule.

The Rasam exception action was also narrowed to the Rasam card. An earlier master test clicked another blocked card and received its expected 409; the corrected test now asserts Rasam's own unblock state and action.

## Concurrent and affected-path evidence

- Exact-source M2G master `20261218T083600Z-ae57ae37`: CP01–CP09 PASS; CP03 accepted orders on T1–T7; CP04 Rasam block/unblock passed; zero page errors, unexpected console errors or HTTP 5xx; cleanup true.
- Exact-source M2G responsive `20261218T100224Z-dfcdad96`: 24/24 role/viewport checks; Guest navigation, Waiter table selection, Kitchen station selection and Cashier checkout-queue navigation passed; no page/console errors or HTTP 5xx.
- Exact-source M2D `20261218T095134Z-51cc592f`: kitchen, serving, waiter service-request and bill-to-closing lifecycle passed; database totals matched.
- Exact-source M2E `20261218T095645Z-559b7afd`: cashier settlement, payment/receipt evidence, change amount and seven viewport checks passed.
- Exact-source M2F `20261218T095220Z-15528263`: 4/4 browser cases passed, including waiter cancellation, kitchen unblock, manager waiver, payment reversal/re-settlement, closure, stale-state fencing and guest revocation.
- Exact-source alternate integration `20261218T095829Z-770ad459`: 56/56 tests passed in reversed file order, including M2C orders and realtime auth/revocation.

## Responsive matrix

All 24 approved role/viewport pairs passed: Guest 320/390/768; Waiter 320/390/768/1024/1440; Kitchen 768/1024/1440/1920; Cashier 390/768/1024/1440; Manager 390/768/1440; Owner 390/768/1024/1440/1920. The report records representative actions and the complete matrix. Eleven representative screenshots from the accepted-source run are copied into `screenshots/`; source runner evidence remains in the run directory.

One earlier post-correction master recorded a single proxy 504 at CP09. Two sequential later masters, including the exact-source final run, passed without HTTP 5xx. The proxy event's initiating cause remains unproven and is retained in the limitations and command ledger.
