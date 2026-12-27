# G05 Policy Reconciliation (A03 & A08)

## A03 — Historical Reversal & Re-Settlement on `CLOSED` Visits
- **Governing References:** `docs/decisions/G05_EXCEPTION_POLICY.md` (`G05-REQ-09`), `docs/planning/M2/M2_STATE_MACHINES.md` (`PAYMENT_REVERSED -> SETTLED`).
- **Implemented Invariants:**
  - `CLOSED` sessions never reopen to `OPEN` or `CLOSING` through financial recovery.
  - All `GuestCredential`s and `GuestBootstrap`s remain `REVOKED`.
  - Physical table occupancy and subsequent dining parties remain completely isolated.
  - Historical settlement (`billing:settle_historical`) and reversal (`billing:reverse_settlement`) require Manager or Owner authority (`403` for Cashier).
- **Pending Owner Confirmation:** Confirm whether `G05-REQ-09` formally authorizes reversal + re-settlement on already-`SETTLED` `CLOSED` visits or only initial historical settlement of `UNPAID_EXCEPTION` closed visits.

## A08 — `BILL` ServiceRequest Handling During Checkout Reopening
- **Current Behavior:** When `begin-checkout` starts or `reopenBill` reopens an eligible `CLOSING + DRAFT` / `FINALIZED` visit, outstanding `OPEN`/`ACKNOWLEDGED` `BILL` `ServiceRequest`s are marked `COMPLETED` in the same transaction so no obsolete `BILL` request blocks a subsequent checkout, while preserving historical `ServiceRequest` rows and keeping generic waiter `BILL` completion/dismissal (`M2D-A01`) blocked.
- **Pending Owner Confirmation:** Confirm whether reopened `BILL` requests should remain `COMPLETED` (historical checkout attempt) or use `DISMISSED` with a `CHECKOUT_REOPENED` reason.
