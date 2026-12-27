# Checkout & Finalization Verification

## Flow Verified

1. **Begin Checkout (`POST /api/v1/billing/sessions/:id/begin-checkout`)**:
   - Locks `DiningSession` row (`FOR UPDATE`).
   - Transitions `OPEN -> CLOSING` (`checkoutStartedAt` recorded) or preserves existing `CLOSING`.
   - Completes any outstanding `OPEN` or `ACKNOWLEDGED` `BILL` `ServiceRequest` (`status = COMPLETED`), preventing generic waiter completion bypass (M2D-A01 preserved).
   - Blocks subsequent QR and Staff POS order placement/acceptance.
2. **Blocker Evaluation & Finalization (`POST /api/v1/billing/bills/:id/finalize`)**:
   - Rejects (`409`) if `PENDING` orders remain, unserved non-cancelled/non-blocked `KitchenTask`s remain, or `BILL` request is still `OPEN`/`ACKNOWLEDGED`.
   - Once all 6 tasks across `Beverages`, `Dosa`, and `Idli & Steaming` are `READY -> servedAt != null`, finalization succeeds atomically: creates `BillRevision` (`revisionNumber = 1`, `status = CURRENT`), sets `Bill.currentRevisionId`, transitions `Bill` `DRAFT -> FINALIZED`.
   - Verified in `m2e.int.test.ts` and live browser run `20261214T190502Z-ab65960a` (`m2e-cashier-blockers-1440.png` -> `m2e-cashier-bill-review-1440.png` -> `m2e-cashier-finalized-1440.png`).
