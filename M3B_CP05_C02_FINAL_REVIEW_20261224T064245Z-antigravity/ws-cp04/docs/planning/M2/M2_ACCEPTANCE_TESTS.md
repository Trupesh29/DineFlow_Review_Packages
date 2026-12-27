# DineFlow — M2 Acceptance Tests & Verification Strategy

**Harness Rule:** Reuse and extend `scripts/verification/harness-lib.mjs` and `scripts/verification/verify-m1.mjs`. Retain `pnpm verify:m1` as a permanent regression command. Add `pnpm verify:m2` writing isolated evidence to `docs/evidence/verification-runs/M2/<run-id>/` using run-owned disposable PostgreSQL databases (`dineflow_verify_m2_*`).

---

## 1. Unit Verification (`pnpm test`)

- **Currency & Tax Calculator (`G04-REQ-05..07`):** Integer paise bounds, half-up rounding (`250 bps CGST + 250 bps SGST`) on edge values (e.g., `S = 100` → `CGST = 3`, `SGST = 3`; `S = 199` → `CGST = 5`, `SGST = 5`), negative rejection.
- **Quotation Validation (`G04-REQ-03`):** Variant + modifier summation, `pricingVersion` mismatch detection, unavailable item rejection.
- **State Machine Guards:** All invalid transitions across Table, Session, GuestCredential, Order, KitchenTask, ServiceRequest, Bill/Payment.
- **Permission Policy (`M2_PERMISSION_MATRIX.md`):** Automated `DiscoveryService` check verifying every controller route has `@Public()`, `@AuthenticatedOnly()`, `@RequirePermissions(...)`, or `@GuestAuth(...)`.
- **Credential Expiration & Idempotency:** 15-min provisional TTL, 8-hour absolute approved TTL, promotion replay rejection, idempotency payload-hash conflict (`409`).

---

## 2. Live PostgreSQL Integration (`pnpm test:int` on port `5435`)

- Active-session uniqueness (`one_active_visit_per_table`) under concurrent `POST /staff/sessions`.
- Approved-credential uniqueness (`one_approved_credential_per_session`) & atomic replacement.
- `F-03` same-restaurant station assignment rejection at both service and DB constraint levels.
- Guest isolation (`PROVISIONAL` cannot read other orders/bill; stale `observedSessionId` rejected).
- Cross-restaurant & cross-station scope rejection (`403`/`404`).
- Order acceptance atomicity (`OrderItem` snapshot + `KitchenTask` + `BillItem` + `Bill` totals + `OperationalEvent` + `EventOutbox`).
- Immutable pricing (menu price update after acceptance never mutates `BillItem`).
- Financial adjustments (`BillAdjustment` uniqueness per `BillItem`, tax recalculation).
- Concurrent state transitions (accept vs. begin-checkout, cancel vs. start prep, dual settlement).
- Settlement & reversal uniqueness (`one_effective_payment_per_bill`, `one_uncertain_payment_per_bill`).
- Transactional outbox persistence, lease claim, backoff retry, and restart recovery.
- Revocation, session closure, and API restart persistence.

---

## 3. Browser End-to-End Acceptance Scenarios (`tests/e2e/m2-*.spec.ts`)

| ID | Scenario | Key Assertions |
| --- | --- | --- |
| **AT-01** | Successful complete family visit | Open table → QR scan → submit order → waiter verify & accept → kitchen start & ready → waiter serve → request bill → cashier finalize & settle `CASH` → receipt → close → clean → `AVAILABLE`. |
| **AT-02** | QR & waiter POS orders in one bill | Guest QR order + Waiter POS order both appear on same `Bill` with accurate 5% Demo CGST/SGST. |
| **AT-03** | Copied QR attempting private session access | Second phone scanning QR while `APPROVED` exists cannot read orders/bill or submit ordinary order (`403`/`409`). |
| **AT-04** | Guest-browser replacement & revocation | Second phone requests replacement → waiter verifies ref → second phone promotes to `APPROVED`; first phone immediately gets `401` and loses Socket.IO access. |
| **AT-05** | Rejection due to unavailable food or price change | Item marked sold out or price updated before accept → `409` conflict; guest cart preserved; zero tasks/charges created. |
| **AT-06** | Cancellation before preparation | Waiter cancels `QUEUED` line with reason → task `CANCELLED`, `BillAdjustment` recorded, tax recalculated. |
| **AT-07** | Manager-approved cancellation during preparation | Waiter blocked (`403`); Manager cancels `PREPARING` line with reason → task `CANCELLED`, adjustment recorded. |
| **AT-08** | Checkout reopening & finalized unpaid bill revision | Cashier begins checkout & finalizes → Manager reopens (`SUPERSEDED` revision) → POS item added → re-finalized with new `BillRevision` → settled. |
| **AT-09** | Payment uncertainty followed by resolution | Cashier records `UPI_EXTERNAL` `UNCERTAIN` → second settlement blocked → resolved as `CONFIRMED` → `EFFECTIVE` payment + `Receipt`. |
| **AT-10** | Erroneous settlement reversal | Manager reverses `EFFECTIVE` settlement → `Receipt` marked `REVERSED`, bill unpaid (`PAYMENT_REVERSED`), re-settled cleanly. |
| **AT-11** | No-charge departure | Guest departs before accepted orders (or all waived) → pending expired/withdrawn, no fake ₹0 payment, closed `NO_CHARGE`, table `CLEANING`. |
| **AT-12** | Unpaid departure followed by new visit | Manager closes unpaid visit (`UNPAID_EXCEPTION`) → table `CLEANING` → `AVAILABLE` → new family opens fresh session with zero old bill access; Manager later settles historical bill. |
| **AT-13** | Realtime reconnect & authoritative refetch | Disconnect Socket.IO during kitchen/waiter updates → reconnect triggers REST refetch and converges to authoritative state. |
| **AT-14** | HTTP/HTTPS auth & responsive regression | Same-origin Nginx HTTP (`:8080`) & HTTPS (`:8443`) with `Secure` cookies, CSRF, and responsive checks at `320`/`390`/`768`/`1440` px. |
