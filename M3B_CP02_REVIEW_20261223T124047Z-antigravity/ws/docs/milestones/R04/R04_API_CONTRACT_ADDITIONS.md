# R04 API contract additions: unanswered order submission reconciliation

**Status:** APPROVED by the owner as an official R04 API-contract addition (2026-12-23), following independent
technical acceptance of application candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7`
(`fix/r04-h-correction`). Independent acceptance package (owner-only, outside the repository):
`F:\DineFlow-Review-Packages\R04_I_CLAUDE_20261223T060253Z-independent` (finding R04I-C-03).

This document records an **addition**. It amends neither the historical blueprint
(`docs/blueprint/v0.2/API_CONTRACTS.md`) nor any frozen M2 record. Every existing route and DTO is unchanged.
The implementation is `apps/api/src/modules/orders/orders.controller.ts`, `orders.service.ts`,
`apps/api/src/common/idempotency/find-idempotency-record.ts` and `packages/contracts/src/orders/index.ts`, all at the
accepted candidate.

## Purpose
When a client sent an order but never saw the answer, it must learn what became of that exact submission before
sending anything different. Each route settles one `Idempotency-Key` exactly once. If the order was committed, the
route reports it as it now stands. If it was not, the route **voids** the key, so the original request can never
commit later.

## Common contract
- **Method / prefix:** `POST /api/v1/...`. Response header `Cache-Control: no-store` on the guest routes.
- **Key:** header `Idempotency-Key` (the key of the unanswered submission). If it is missing: `400 IDEMPOTENCY_KEY_REQUIRED`.
- **200 response** (`OrderReconciliationDto`):
  - `{ "outcome": "COMMITTED", "order": OrderDto }`: the order exists. `order` is its current state, not the
    original response.
  - `{ "outcome": "NOT_COMMITTED" }`: no order exists under this key, and the key is now void.
- **Voiding:** stored as an ordinary `idempotency_records` row (`request_hash = 'VOIDED'`, `response_status = 409`,
  one-hour expiry), with no schema or migration change. A later submit with a voided key returns
  `409 SUBMISSION_VOIDED` ("This order was checked and had not been received. Please submit it again."). Repeating a
  reconcile with a voided key returns `NOT_COMMITTED` again.
- **Concurrency:** the route takes the same per-key transaction advisory lock as the corresponding submit route
  (`findIdempotencyRecord`). An in-flight original therefore either commits first (the reconcile reports
  `COMMITTED`) or finds the tombstone (it is refused). The two can never both "win".
- **Scope:** a key is settled only within the actor scope and operation the submit used. Another actor checking the
  same key value voids only its own scope; it learns nothing and cannot void the original sender's key.
- **Side effects:** `NOT_COMMITTED` writes the tombstone. `COMMITTED` performs the same pending-order expiry pass
  that guest order reads already perform. Neither outcome creates orders, lines, kitchen tasks, bill lines,
  payments, audit rows or outbox events (verified: zero row change across 14 tables).

## Routes
| Route | Authorization (same as the submit route) | Body (strict) | Scope / operation | Route-specific errors |
|---|---|---|---|---|
| `POST /guest/orders/initial/reconcile` | Public. Bootstrap cookie `df_guest_bootstrap` + `X-CSRF-Token` of that bootstrap | `{ "observedSessionId": uuid }` | `bootstrap:<bootstrapId>` / `guest.orders.initial` | `401 BOOTSTRAP_REQUIRED`, `401 BOOTSTRAP_EXPIRED`, `403 CSRF_INVALID`, `409 STALE_VISIT_CONTEXT` (visit not found or CLOSED) |
| `POST /guest/orders/reconcile` | `GuestAuth('APPROVED')`: approved guest credential + CSRF | `{ "observedSessionId": uuid }` | `guest:<credentialId>` / `guest.orders.create` | `401` (no or revoked credential), `403` (CSRF), `409 STALE_VISIT_CONTEXT` (session mismatch) |
| `POST /staff/sessions/:id/pos-orders/reconcile` | Staff session with `ORDERS_CONFIRM` | `{}` | `staff:<staffId>` / `staff.pos_orders.create:<sessionId>` | `401` / `403` per staff auth (for example, the kitchen role gets `403`) |

The `COMMITTED` order lookup is always restricted to the caller's restaurant and dining session.

## Client obligations (accepted behaviour)
- Keep one unanswered attempt per table visit (key + exact payload). An **unchanged** cart may repeat the same key.
  A **changed** cart (edit, add, remove, empty) must reconcile first.
- On `COMMITTED`, show the order's number and lines. Remove the sent quantities from the cart and send the remainder
  only after an explicit guest or staff decision ("Yes, order these too" / "Send these too").
- On `NOT_COMMITTED`, tell the user the order was not received. They may then submit under a **new** key.
- If the outcome cannot be checked (expired bootstrap or credential, replaced bootstrap), refer the guest to staff and
  never resubmit automatically.

## Verification references
`apps/api/src/modules/orders/tests/reconciliation.int.test.ts` (part of the 69-test integration suite);
independent browser checks and gate run `20261223T062045Z-6d4ad1f4` are recorded in the acceptance package above.
