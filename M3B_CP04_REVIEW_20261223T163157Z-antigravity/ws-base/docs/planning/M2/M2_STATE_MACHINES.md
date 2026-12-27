# DineFlow — M2 State Machines

DineFlow strictly separates **8 independent business lifecycles**. No single enum may collapse table physical state, dining session phase, guest access, order decision, preparation, serving, service requests, and financial settlement.

---

## 1. Physical Table (`RestaurantTable.operationalStatus`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| `AVAILABLE` | `OCCUPIED` | Waiter/Mgr (`sessions:open`) | No active `OPEN`/`CLOSING` session; `table.active = true` | Atomic with `DiningSession` insert; `AuditLog`; `table.updated` | `409 TABLE_ALREADY_OCCUPIED` |
| `OCCUPIED` | `CLEANING` | Waiter/Mgr (`sessions:close` or `sessions:close_unpaid`) | `DiningSession` transitions to `CLOSED` | Atomic with session close & credential revocation; `table.updated` | `409 INVALID_TRANSITION` |
| `CLEANING` | `AVAILABLE` | Waiter/Mgr (`tables:mark_clean`) | `expectedVersion` matches; no active session | Increment `version`; `AuditLog`; `table.updated` | `409 STALE_VERSION` |
| `AVAILABLE` | `DISABLED` | Owner/Mgr (`admin:manage`) | No active `OPEN`/`CLOSING` session | `active = false`; `AuditLog`; `table.updated` | `409 SESSION_ACTIVE` |
| `DISABLED` | `AVAILABLE` | Owner/Mgr (`admin:manage`) | `table.active` restored | `active = true`; `AuditLog`; `table.updated` | `409 STALE_VERSION` |

---

## 2. Dining Session (`DiningSession.status` + `closureOutcome`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| *(none)* | `OPEN` | Waiter/Mgr (`sessions:open`) | `table.operationalStatus = AVAILABLE` | Create session + `WaiterAssignment` + `Bill(DRAFT)` + snapshot tax bps; table → `OCCUPIED`; `session.opened` | `Idempotency-Key`; `409 TABLE_ALREADY_OCCUPIED` |
| `OPEN` | `CLOSING` | Guest (`BILL` request via `POST /guest/service-requests`) OR Cashier/Mgr (`begin-checkout`) | `expectedVersion` matches; `OPEN` session | Set `checkoutStartedAt`, session → `CLOSING` (atomically blocks new order submissions); `BILL` request `OPEN`→`COMPLETED` on cashier acknowledge/begin-checkout; `session.closing` | `Idempotency-Key`; `409 STALE_VERSION` |
| `CLOSING` | `OPEN` | Cashier/Mgr (`billing:reopen_checkout`) or Mgr (`billing:reopen_finalized`) | Bill not `SETTLED`; if `FINALIZED`, requires Mgr perm | If `FINALIZED`, mark `BillRevision` `SUPERSEDED`, `Bill.status = DRAFT`; `AuditLog`; `session.reopened` | `409 BILL_ALREADY_SETTLED` |
| `OPEN`/`CLOSING` | `CLOSED` (`SETTLED`) | Waiter/Mgr/Owner (`sessions:close`) | `Bill.status = SETTLED`; `departureConfirmed = true`; no `PENDING` orders or active tasks/requests | Revoke all `GuestCredential`s; `table` → `CLEANING`; `session.closed` | `409 UNRESOLVED_WORK` |
| `OPEN`/`CLOSING` | `CLOSED` (`NO_CHARGE`) | Waiter/Mgr (`sessions:close`) | `departureConfirmed = true`; zero active chargeable lines (`Bill.totalMinor = 0`); `PENDING` orders resolved/expired | Revoke all `GuestCredential`s; `Bill.status = NO_CHARGE`; `table` → `CLEANING`; `session.closed` | `409 OUTSTANDING_BALANCE` |
| `OPEN`/`CLOSING` | `CLOSED` (`UNPAID_EXCEPTION`) | **Manager/Owner** (`sessions:close_unpaid`) | `departureConfirmed = true`; `closureReason` non-empty; `Bill.totalMinor > 0` unpaid; operational tasks resolved | Revoke all `GuestCredential`s; `Bill.status = UNPAID_EXCEPTION`; `ExceptionRecord`; `table` → `CLEANING`; `session.closed` | `403 FORBIDDEN` if non-Mgr |

---

## 3. Guest Credential (`GuestCredential.status`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| *(none)* | `PROVISIONAL` | Public QR Guest | Session `OPEN`; pending/provisional caps not exceeded | 32B token + SHA-256 hash; `expiresAt = now + 15m`; `correlationRef`; `AuditLog` | `Idempotency-Key`; `429 RATE_LIMITED` |
| `PROVISIONAL` | `APPROVED` | Guest browser via `POST /guest/session/promote` (after Staff `approve-guest` or `replace-guest`) | Staff set `promotionAuthorizedAt`; `now <= promotionExpiresAt`; `promotionConsumedAt IS NULL`; at most one pending promotion per session | If replacement, atomically revoke prior `APPROVED` at successful promotion; rotate `tokenHash` + `csrfTokenHash`; `promotionConsumedAt = now`; `expiresAt = now + 8h` (`B-R01`); `guest.approved` | Single-use; replay → `409 PROMOTION_ALREADY_USED` |
| `PROVISIONAL`/`APPROVED` | `REVOKED` | Staff (`orders:confirm` / `sessions:close`) or System (replacement/closure) | Session closed, staff revoked, or replacement approved | Set `revokedAt`, `revokedByUserId`, `revokeReason`; disconnect guest Socket.IO; `guest.revoked` | Idempotent if already `REVOKED` |
| `PROVISIONAL`/`APPROVED` | `EXPIRED` | System / Lazy check | `now > expiresAt` | Update `status = EXPIRED`; never closes visit or cancels accepted food; `401 SESSION_EXPIRED` | Does not affect `DiningSession` |

---

## 4. Order Submission Decision (`Order.decisionStatus`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| *(none)* | `PENDING` | Guest (`PROVISIONAL` first order or `APPROVED`) | Session `OPEN`; valid quote; within limits | Insert `Order` + `OrderItem`s + `OrderItemModifier`s + `expiresAt = now + 15m`; `order.submitted` | `Idempotency-Key`; `409 PRICE_CHANGED` / `SESSION_NOT_OPEN` |
| *(none)* | `ACCEPTED` | Waiter/Mgr (`orders:confirm`) via Staff POS | Session `OPEN`; valid items/prices | Atomic create + `OrderItem.accepted*` + `KitchenTask(QUEUED)` + `BillItem` + recalc `Bill`; `order.accepted` | `Idempotency-Key`; `409 MENU_ITEM_UNAVAILABLE` |
| `PENDING` | `ACCEPTED` | Waiter/Mgr (`orders:confirm`) | Session `OPEN`; `expectedVersion`; items still available & price unchanged; if `PROVISIONAL`, `verifyGuestInPerson` confirmed | Snapshot accepted prices; create `KitchenTask(QUEUED)` + `BillItem`; recalc `Bill`; authorize guest promotion if `verifyGuestInPerson`; `order.accepted` | `409 PRICE_CHANGED` / `ORDER_ALREADY_DECIDED` |
| `PENDING` | `REJECTED` | Waiter/Mgr (`orders:confirm`) | `reason` non-empty; `expectedVersion` | Set `decisionStatus = REJECTED`; zero tasks/charges; `order.rejected` | `409 ORDER_ALREADY_DECIDED` |
| `PENDING` | `WITHDRAWN` | Owning Guest (`PROVISIONAL`/`APPROVED`) | `Order` belongs to caller's credential/session; `expectedVersion` | Set `decisionStatus = WITHDRAWN`; zero tasks/charges; `order.withdrawn` | `409 ORDER_ALREADY_DECIDED` |
| `PENDING` | `EXPIRED` | System / Lazy sweep | `now > Order.expiresAt` (15m window) | Set `decisionStatus = EXPIRED`; zero tasks/charges; `order.expired` | Never touches `ACCEPTED` orders |

---

## 5. Kitchen Preparation (`KitchenTask.status` + `isBlocked`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| `QUEUED` | `PREPARING` | Kitchen (`kitchen:operate`, station-scoped) | `isBlocked = false`; `expectedVersion` | Set `startedAt`, `startedByUserId`; `kitchen.task.started` | `409 TASK_BLOCKED` / `STALE_VERSION` |
| `PREPARING` | `READY` | Kitchen (`kitchen:operate`, station-scoped) | `isBlocked = false`; `expectedVersion` | Set `readyAt`, `readyByUserId`; `kitchen.task.ready` | `409 STALE_VERSION` |
| `QUEUED`/`PREPARING` | `isBlocked = true` | Kitchen/Mgr (`kitchen:operate` / `orders:confirm`) | `blockedReason` non-empty | Set `isBlocked = true`, `blockedAt`, `ExceptionRecord`; `kitchen.task.blocked` | Preserves `status` history |
| `isBlocked = true` | `isBlocked = false` | Kitchen/Mgr | Issue resolved (resume prep) | Clear `isBlocked`, resolve `ExceptionRecord`; `kitchen.task.unblocked` | `409 STALE_VERSION` |
| `QUEUED` | `CANCELLED` | Waiter/Mgr (`orders:cancel_queued`) | `OrderItem.servedAt IS NULL`; `reason` non-empty | Set `cancelledAt`; void `BillItem` + `BillAdjustment(PRE_PREP_CANCEL)` + recalc `Bill`; `kitchen.task.cancelled` | `409 ALREADY_PREPARING` |
| `PREPARING`/`READY` | `CANCELLED` | **Manager/Owner** (`exceptions:resolve_prep`) | `servedAt IS NULL`; `reason` non-empty | Set `cancelledAt`; void `BillItem` + `BillAdjustment(POST_PREP_WAIVER)` + `ExceptionRecord` + recalc `Bill`; `kitchen.task.cancelled` | `403 FORBIDDEN` if non-Mgr |

---

## 6. Serving (`KitchenTask.servedAt` — Independent from Preparation)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| `servedAt IS NULL` | `servedAt = now` | Waiter/Mgr (`orders:confirm`) | `KitchenTask.status = READY` and `isBlocked = false` | Set `servedAt`, `servedByUserId`; `kitchen.task.served` | Idempotent if already served (`409` on stale version) |

---

## 7. Service Request (`ServiceRequest.status`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| *(none)* | `OPEN` | `APPROVED` Guest or Waiter | Session `OPEN` (or `CLOSING`? No, `BILL` only while `OPEN`); no existing `OPEN`/`ACKNOWLEDGED` of same `requestType` | Insert `ServiceRequest`; `service.requested` | Returns existing open request or `409 DUPLICATE_REQUEST` |
| `OPEN` | `ACKNOWLEDGED` | Waiter/Mgr (`orders:confirm`) | `expectedVersion` | Set `acknowledgedByUserId`, `acknowledgedAt`; `service.acknowledged` | `409 STALE_VERSION` |
| `OPEN`/`ACKNOWLEDGED` | `COMPLETED` | Waiter/Cashier/Mgr | `BILL` auto-completes on `begin-checkout`; others by waiter | Set `completedByUserId`, `completedAt`; `service.completed` | `409 STALE_VERSION` |
| `OPEN`/`ACKNOWLEDGED` | `DISMISSED` | Waiter/Mgr (`orders:confirm`) | `dismissReason` non-empty | Set `dismissedByUserId`, `dismissedAt`, `dismissReason`; `service.dismissed` | `409 STALE_VERSION` |

---

## 8. Financial Document & Settlement (`Bill.status`, `BillRevision`, `Payment`)

| From | To | Actor & Perm | Preconditions | DB / Audit / Realtime | Idempotency & Conflict |
| --- | --- | --- | --- | --- | --- |
| `DRAFT` | `FINALIZED` | Cashier/Mgr (`billing:settle`) | Session `CLOSING`; zero `PENDING` orders; zero non-cancelled unserved `KitchenTask`s; zero unresolved `ExceptionRecord`s | Create immutable `BillRevision(CURRENT)`; freeze totals; `bill.finalized` | `Idempotency-Key`; `409 BILL_HAS_PENDING_WORK` |
| `FINALIZED` | `DRAFT` | **Manager/Owner** (`billing:reopen_finalized`) | `reason` non-empty; no `EFFECTIVE`/`UNCERTAIN` payment | Mark current `BillRevision` `SUPERSEDED`; session → `OPEN`; `bill.reopened` | `409 BILL_ALREADY_SETTLED` |
| `FINALIZED` | `PAYMENT_UNCERTAIN` | Cashier/Mgr (`billing:settle`) | External payment outcome uncertain | Insert `Payment(UNCERTAIN)` + `ExceptionRecord`; blocks ordinary settlement; `bill.payment_uncertain` | `409 PAYMENT_UNCERTAIN_EXISTS` |
| `PAYMENT_UNCERTAIN` | `SETTLED` or `FINALIZED` | Cashier/Mgr (`billing:settle`) | `resolution = CONFIRMED` or `FAILED` | If `CONFIRMED`: `Payment` → `EFFECTIVE` + `Receipt(EFFECTIVE)` + `Bill` → `SETTLED`. If `FAILED`: `Payment` → `FAILED`, `Bill` → `FINALIZED`. | `Idempotency-Key` |
| `FINALIZED` | `SETTLED` | Cashier/Mgr (`billing:settle`) | `billRevisionId` matches `currentRevisionId`; `amountMinor === totalMinor`; no `EFFECTIVE`/`UNCERTAIN` payment | Insert `Payment(EFFECTIVE)` + `Receipt(EFFECTIVE)`; `Bill` → `SETTLED`; `bill.settled` | `Idempotency-Key`; `409 BILL_ALREADY_SETTLED` |
| `SETTLED` | `PAYMENT_REVERSED` | **Manager/Owner** (`billing:reverse_settlement`) | `reason` non-empty | `Payment` → `REVERSED`; `Receipt` → `REVERSED`; `ExceptionRecord`; `Bill` → `PAYMENT_REVERSED` (payable again, does not reopen ordering); `bill.payment_reversed` | `403 FORBIDDEN` if non-Mgr |
| `PAYMENT_REVERSED` | `SETTLED` | Cashier/Mgr (`billing:settle`) | `billRevisionId === currentRevisionId`; `amountMinor === totalMinor`; no `EFFECTIVE`/`UNCERTAIN` payment | Insert new `Payment(EFFECTIVE)` + `Receipt(EFFECTIVE)`; `Bill` → `SETTLED` (session stays `CLOSING` or `CLOSED` if already closed) | `Idempotency-Key`; `409 STALE_VERSION` |
| `UNPAID_EXCEPTION` | `SETTLED` | **Manager/Owner** (`billing:settle_historical`) | Session `CLOSED(UNPAID_EXCEPTION)`; valid immutable `billRevisionId`; exact `amountMinor === totalMinor`; no `UNCERTAIN` payment | Insert `Payment(EFFECTIVE)` + `Receipt(EFFECTIVE)`; `Bill` → `SETTLED` (session stays `CLOSED`) | `Idempotency-Key` |

G05-A03 also permits Manager/Owner reversal on a CLOSED settled visit and historical re-settlement using `billing:settle_historical`. Closure outcome, departure, table occupancy, revoked credentials and immutable revisions remain unchanged. Under G05-A08, checkout completes a BILL request while reopening dismisses any remaining active BILL request with reason `CHECKOUT_REOPENED`.
