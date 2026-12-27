# T1 Recovery Proposal — already-settled stranded visits (DESIGN ONLY, NOT EXECUTED)

Run: `20261222T142458Z-r04h` · Status: **PROPOSAL — requires owner policy decision (escalation)**

## 1. Situation (read-only observation of the original R04 audit DB, port 5436)

| Field | Value |
|---|---|
| Visit | original R04 audit table T1 |
| Session | `CLOSING` |
| Bill | `SETTLED` — subtotal 19000, tax 475 + 475, total **19950** (₹199.50) |
| Lines | Plain Dosa 13000, Neer Mor 6000 |
| Service requests | WATER `COMPLETED`, **BILL `ACKNOWLEDGED`** |

The visit was finalized and settled while a guest BILL request was still active (L01 root cause:
finalize did not block on an active BILL request). After settlement, `begin-checkout` is no longer
valid (bill not DRAFT), generic BILL completion is forbidden (`BILL_CHECKOUT_REQUIRED`), and
session close fails with `OPEN_OPERATIONS_REMAIN`. No supported API path can complete the request,
so the visit and table T1 stay stranded.

R04-H prevents **new** occurrences: finalize now returns `409 BILL_REQUEST_REQUIRES_CHECKOUT` while
an OPEN/ACKNOWLEDGED BILL request exists. That is verified in integration and runtime evidence. It
does **not** repair visits stranded before the fix.

## 2. What was NOT done

- The original T1 visit (and T2–T8) were not restarted, mutated or repaired. The R04 audit DB was
  only read (fingerprints before and after match; see RESOURCE_RECONCILIATION.md).
- No SQL repair, no broad bypass of `BILL_CHECKOUT_REQUIRED`, and no new endpoint was implemented.
  A new recovery API is new functionality and a policy decision, so it is escalated, not built.

## 3. Proposed procedure (for owner approval, then a separately authorized milestone)

**Endpoint (proposed):** `POST /billing/bills/:billId/reconcile-stranded-bill-request`
Manager/Owner only (`billing.exception` permission). Idempotency key required.

**Preconditions, all checked inside one transaction holding session-then-bill `FOR UPDATE` locks
(the same canonical order as finalize and settle):**
1. Bill status is `SETTLED`, with a CURRENT revision whose total equals the sum of EFFECTIVE payments.
2. Session status is `CLOSING`.
3. The only remaining open operation is one or more BILL requests in OPEN/ACKNOWLEDGED. No pending
   orders, no active kitchen tasks, no other active service requests.
4. `expectedBillVersion` and `expectedSessionVersion` match (optimistic concurrency).
5. The request body carries a mandatory free-text `reason` (minimum 10 characters).

**Effects (atomic):**
- Each such BILL request moves to `COMPLETED` with `resolution = 'RECONCILED_AFTER_SETTLEMENT'`,
  `completedBy = actor`.
- An audit log entry `billing.stranded_bill_request.reconciled` records the actor, reason, bill and
  revision IDs, request IDs and before/after statuses.
- An `OperationalEvent` plus outbox row `service.request.completed` for realtime invalidation.
- No change to bill, revision, payment, receipt or any financial value. The session is **not**
  closed automatically; staff then use the normal close (SETTLED) and mark-clean path.

**Denials:** `409 BILL_NOT_SETTLED` (use Begin checkout instead), `409 OPEN_OPERATIONS_REMAIN` with
`details.blockers`, `403` for non-manager roles, `409 VERSION_CONFLICT`.

**Tests required before use:** a disposable-DB integration test that builds the exact stranded state
through the pre-fix path (direct seed of the request after settlement), runs reconcile, then close,
then mark-clean. It must also prove: idempotent replay, rejection for DRAFT/FINALIZED bills,
rejection when other work remains, and zero financial delta (bill, revision, payment, receipt hashes
unchanged).

## 4. Applying it to the original T1

> **Update:** the original R04 audit DB was permanently deleted at 14:28:51Z by an Antigravity agent
> (INCIDENT_R04_RUNTIME_REMOVAL.md). No backup exists, so the original T1 can no longer be recovered
> in place. This procedure remains the design for any future stranded visit.

Only after the owner approves both the policy and the milestone, and only as a separately
authorized, evidence-captured action on the R04 audit DB (or its successor environment). Expected
financial delta: **0**. Expected outcome: T1 session CLOSED/SETTLED, table CLEANING, then AVAILABLE.

## 5. Decision required from the owner

1. Is post-settlement reconciliation of a stranded BILL request an acceptable business policy?
2. Should it be Manager-or-Owner, or Owner-only?
3. Which milestone authorizes the endpoint (it is new functionality outside R04-H scope)?
