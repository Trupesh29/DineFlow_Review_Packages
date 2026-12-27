# DineFlow — M2 API Contracts (`/api/v1`)

**Conventions:** JSON `camelCase`, UUID IDs, ISO 8601 UTC timestamps, money in integer paise serialized as decimal strings (e.g., `"28000"` = ₹280.00), quantities integer, `Cache-Control: no-store` on private responses. All contracts defined with Zod in `@dineflow/contracts` and exposed via NestJS Swagger/OpenAPI.

---

## 1. Authentication Classifications (Extension of M1 `DiscoveryService`)

Every controller endpoint MUST declare exactly one mutually exclusive authorization decorator:
- `@Public()` — Public non-sensitive endpoints (health, public menu, QR table resolution, guest bootstrap).
- `@AuthenticatedOnly()` — Any valid `StaffSession`.
- `@RequirePermissions(...)` — Valid `StaffSession` + listed permissions + restaurant/station scope.
- `@GuestAuth('ANY_VALID' | 'PROVISIONAL' | 'APPROVED')` — Valid `GuestCredential` (`df_guest_session` HttpOnly cookie + `x-csrf-token` + origin check on mutations). **Never** satisfies `StaffAuthGuard`; **never** marked `@Public()`.

---

## 2. Endpoint Catalog

### 2.1 Public & Guest Access (`M2A`–`M2B`, `G03`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `GET /guest/tables/:qrId` | `@Public()` | `qrId` param | Restaurant name, table label, `hasActiveSession` boolean, `requiresReplacement` boolean, `activeSessionId` (only if active). Never returns bill/orders. `404` if disabled/unknown QR. |
| `GET /guest/menu` | `@Public()` | `?qrId=` | Categories, available/sold-out items, variants, modifier groups, `pricingVersion`, demo tax bps (`250`/`250`). |
| `POST /guest/sessions/bootstrap` | `@Public()` | `{ qrId, observedSessionId? }` | Issues high-entropy `df_guest_bootstrap` HttpOnly cookie + `df_guest_csrf` cookie bound to `observedSessionId`. Grants zero private session access. Rate-limited by IP. |
| `POST /guest/sessions/replacement-request` | `@Public()` *(with bootstrap + CSRF)* | `{ qrId, observedSessionId }`, `Idempotency-Key` | Creates `PROVISIONAL` `GuestCredential` with `correlationRef` when an `APPROVED` credential already exists (`G03-REQ-09`, `B-R05`). Rejects `409` if no `APPROVED` credential exists. |
| `GET /guest/session` | `@GuestAuth('ANY_VALID')` | — | Current credential `status`, `correlationRef`, `promotionReady` boolean, `expiresAt`, `sessionStatus`, `observedSessionId`. `401 SESSION_EXPIRED` if revoked/expired. |
| `POST /guest/session/promote` | `@GuestAuth('PROVISIONAL')` | `{}` + `x-csrf-token` | Exchanges promoted `PROVISIONAL` cookie for rotated `APPROVED` `df_guest_session` + `df_guest_csrf` cookies (`G03-REQ-12`, `B-R01`). `409 PROMOTION_ALREADY_USED` / `403`. |
| `POST /guest/session/recover` | `@Public()` *(requires `df_guest_bootstrap` HttpOnly cookie + `x-csrf-token`)* | `{ observedSessionId }` | Browser-bound lost `Set-Cookie` recovery within bounded recovery window (`B-R04`). Rotates token without extending `expiresAt`. Rejects revoked/expired/closed. |

### 2.2 Guest Ordering, Service & Billing (`M2C`–`M2E`, `G03`–`G05`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `POST /guest/orders/quote` | `@Public()` | `{ qrId, items[] }` | Authoritative server subtotal, Demo CGST, Demo SGST, estimated payable total (`G04-REQ-06`). `409 MENU_ITEM_UNAVAILABLE`. |
| `POST /guest/orders/initial` | `@Public()` *(bootstrap CSRF + origin + rate limit)* | `{ qrId, observedSessionId, items[] }`, `Idempotency-Key` | Initial guest submission when no `APPROVED` credential exists: creates `PROVISIONAL` credential + `PENDING` order. Rejects `409 APPROVAL_REQUIRED` if `APPROVED` exists, or `409 STALE_VISIT_CONTEXT`. |
| `POST /guest/orders` | `@GuestAuth('APPROVED')` | `{ qrId, observedSessionId, items[] }`, `Idempotency-Key` | Additional guest order submission for an already-verified browser. Validates `observedSessionId` (`409 STALE_VISIT_CONTEXT`). |
| `GET /guest/orders` | `@GuestAuth('ANY_VALID')` | — | `PROVISIONAL`: returns **only** own pending submission (`G03-REQ-05`). `APPROVED`: returns all session orders + per-line prep/serving status. |
| `POST /guest/orders/:id/withdraw` | `@GuestAuth('ANY_VALID')` | `{ expectedVersion }`, `Idempotency-Key` | Withdraws own `PENDING` order (`WITHDRAWN`). `409 ORDER_ALREADY_DECIDED`. |
| `POST /guest/service-requests` | `@GuestAuth('APPROVED')` | `{ requestType, notes? }`, `Idempotency-Key` | Creates `OPEN` request (`WATER`/`NAPKINS`/`ASSISTANCE`/`BILL`). Returns existing if open. `409 SESSION_NOT_OPEN`. |
| `GET /guest/service-requests` | `@GuestAuth('APPROVED')` | — | Lists current session service requests. |
| `GET /guest/bill` | `@GuestAuth('APPROVED')` | — | Running or finalized bill (`subtotalMinor`, `adjustmentMinor`, `cgstMinor`, `sgstMinor`, `totalMinor`, `status`, `taxPolicyLabel`). |
| `GET /guest/receipt` | `@GuestAuth('APPROVED')` | — | Immutable receipt snapshot if `SETTLED` (before session closure). `404` if not yet settled. |

### 2.3 Staff Floor, Sessions & Verification (`M2B`–`M2C`, `M2F`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `GET /staff/floor` | `sessions:open` | — | Restaurant tables, `operationalStatus`, active `DiningSession` summaries, pending counts. |
| `POST /staff/sessions` | `sessions:open` | `{ tableId, guestCount, primaryWaiterId }`, `Idempotency-Key` | Opens session, assigns primary waiter, creates `Bill(DRAFT)`, snapshots tax bps, table → `OCCUPIED`. `409 TABLE_ALREADY_OCCUPIED`. |
| `GET /staff/sessions/:id` | `sessions:open` | — | Session detail, orders, service requests, guest credential status (never token). |
| `POST /staff/sessions/:id/approve-guest` | `orders:confirm` | `{ credentialId, correlationRef, expectedVersion }`, `Idempotency-Key` | Ordinary first-browser approval (`B-R02`). Fails `409 APPROVED_CREDENTIAL_EXISTS` if an `APPROVED` credential already exists. Never returns guest token. |
| `POST /staff/sessions/:id/replace-guest` | `orders:confirm` | `{ credentialId, correlationRef, expectedVersion }`, `Idempotency-Key` | Explicit staff-authorized replacement (`B-R02`/`B-R03`). Reserves promotion for exact `credentialId`; atomic revocation of old `APPROVED` at promotion. |
| `POST /staff/sessions/:id/close` | `sessions:close` *(or `sessions:close_unpaid`)* | `{ departureConfirmed: true, closureReason?, expectedVersion }`, `Idempotency-Key` | Closes session (`SETTLED` / `NO_CHARGE` / `UNPAID_EXCEPTION`), revokes all guest credentials, table → `CLEANING`. `409 UNRESOLVED_WORK`. |
| `POST /staff/tables/:id/mark-clean` | `tables:mark_clean` | `{ expectedVersion }` | `CLEANING` → `AVAILABLE`. `409 STALE_VERSION`. |

### 2.4 Staff Orders & POS (`M2C`, `M2F`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `GET /staff/orders` | `orders:confirm` | `?status=&sessionId=` | Restaurant-scoped order queue (includes `correlationRef` for `PENDING` QR orders). |
| `POST /staff/orders/:id/accept` | `orders:confirm` | `{ expectedVersion, verifyGuestCredentialId? }`, `Idempotency-Key` | Atomically accepts `PENDING` order, snapshots prices, creates `KitchenTask(QUEUED)` + `BillItem`, recalculates `Bill`, optionally authorizes guest promotion. `409 PRICE_CHANGED` / `MENU_ITEM_UNAVAILABLE` / `SESSION_NOT_OPEN`. |
| `POST /staff/orders/:id/reject` | `orders:confirm` | `{ expectedVersion, reason }`, `Idempotency-Key` | Rejects `PENDING` order (`REJECTED`). Zero tasks/charges. |
| `POST /staff/sessions/:id/pos-orders` | `orders:confirm` | `{ items[] }`, `Idempotency-Key` | Staff POS atomic create-and-accept (`M2-REQ-01`). Validates availability/prices & `OPEN` session. |
| `POST /staff/order-items/:id/cancel` | `orders:cancel_queued` *(or `exceptions:resolve_prep` if `PREPARING`/`READY`)* | `{ expectedVersion, reason }`, `Idempotency-Key` | Cancels task, creates `BillAdjustment`, voids `BillItem`, recalculates `Bill`. `403 FORBIDDEN` if non-manager cancels `PREPARING`/`READY`. |

### 2.5 Kitchen & Service (`M2D`, `M2F`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `GET /kitchen/stations` | `kitchen:read` | — | Permitted stations (all if `kitchen:all_stations`, else assigned only). |
| `GET /kitchen/stations/:id/tasks` | `kitchen:read` | `?status=` | Station-scoped task queue. `403` if unassigned station. |
| `POST /kitchen/tasks/:id/start` | `kitchen:operate` | `{ expectedVersion }` | `QUEUED` → `PREPARING`. `409 TASK_BLOCKED`. |
| `POST /kitchen/tasks/:id/ready` | `kitchen:operate` | `{ expectedVersion }` | `PREPARING` → `READY`. |
| `POST /kitchen/tasks/:id/block` | `kitchen:operate` | `{ expectedVersion, blockedReason }` | Sets `isBlocked = true` + `ExceptionRecord` (`G05-REQ-03`). |
| `POST /kitchen/tasks/:id/unblock` | `kitchen:operate` | `{ expectedVersion }` | Clears `isBlocked = false`, resolves `ExceptionRecord`. |
| `GET /service/ready-items` | `orders:confirm` | — | `READY` unserved tasks (`servedAt IS NULL`). |
| `POST /service/ready-items/:id/serve` | `orders:confirm` | `{ expectedVersion }` | Sets `servedAt` + `servedByUserId` (`M2-REQ-03`). |
| `GET /service/requests` | `orders:confirm` | `?status=` | Session service requests. |
| `POST /service/requests/:id/acknowledge` | `orders:confirm` | `{ expectedVersion }` | `OPEN` → `ACKNOWLEDGED`. |
| `POST /service/requests/:id/complete` | `orders:confirm` | `{ expectedVersion }` | `OPEN`/`ACKNOWLEDGED` → `COMPLETED`. |
| `POST /service/requests/:id/dismiss` | `orders:confirm` | `{ expectedVersion, reason }` | `OPEN`/`ACKNOWLEDGED` → `DISMISSED`. |

### 2.6 Billing, Settlement, Receipts & Exceptions (`M2E`–`M2F`)
| Method & Path | Auth / Perm | Request / Key Fields | Response / Preconditions / Errors |
| --- | --- | --- | --- |
| `GET /billing/bills` | `billing:read` | `?status=` | Active, finalized, settled, and unpaid-exception bills. |
| `GET /billing/bills/:id` | `billing:read` | — | Full lines, adjustments, revisions, payments, unresolved blockers. |
| `POST /billing/sessions/:id/begin-checkout` | `billing:settle` | `{ expectedVersion }`, `Idempotency-Key` | Session `OPEN` → `CLOSING`, completes open `BILL` request. |
| `POST /billing/bills/:id/finalize` | `billing:settle` | `{ expectedVersion }`, `Idempotency-Key` | Checks zero pending orders/unserved tasks/open exceptions; creates `BillRevision(CURRENT)`. `409 BILL_HAS_PENDING_WORK`. |
| `POST /billing/bills/:id/reopen` | `billing:reopen_checkout` *(or `billing:reopen_finalized`)* | `{ expectedVersion, reason }`, `Idempotency-Key` | Reopens `CLOSING`/`FINALIZED` unpaid checkout to `OPEN`/`DRAFT`; supersedes revision (`G05-REQ-05`). |
| `POST /billing/bills/:id/adjustments` | `billing:adjust` | `{ billItemId, type: 'SERVED_WAIVER', reason, expectedVersion }`, `Idempotency-Key` | Manager full-line waiver on served item (`G05-REQ-02/04`). |
| `POST /billing/bills/:id/settle` | `billing:settle` *(or `billing:settle_historical`)* | `{ billRevisionId, method, amountMinor, cashTenderMinor?, externalReference?, outcome: 'CONFIRMED' \| 'UNCERTAIN' \| 'FAILED' }`, `Idempotency-Key` | Records `EFFECTIVE` payment + `Receipt`, or `UNCERTAIN` exception (`G04-REQ-10`, `G05-REQ-06`). |
| `POST /billing/bills/:id/resolve-uncertainty` | `billing:settle` | `{ paymentId, resolution: 'CONFIRMED' \| 'FAILED', externalReference? }`, `Idempotency-Key` | Resolves `PAYMENT_UNCERTAIN` state (`G05-REQ-06`). |
| `POST /billing/bills/:id/reverse-settlement` | `billing:reverse_settlement` | `{ paymentId, reason, expectedVersion }`, `Idempotency-Key` | Manager full reversal of erroneous settlement (`G05-REQ-07`). |
| `GET /billing/receipts/:id` | `billing:read` | — | Immutable `Receipt` snapshot (shows `REVERSED` badge if reversed). |

Under G05-A03, reversal of a CLOSED visit requires `billing:reverse_settlement` and subsequent collection requires `billing:settle_historical`. Neither changes the closed visit or table occupancy. Under G05-A08, reopening dismisses outstanding BILL requests with `CHECKOUT_REOPENED` and preserves completed requests. Begin-checkout completes the outstanding request.

### 2.7 Admin Configuration (`M2A`, `F-03`)
| Method & Path | Auth / Perm | Purpose |
| --- | --- | --- |
| `GET /admin/config` | `admin:manage` | Restaurant profile, tax bps (`demoCgstBps`, `demoSgstBps`), stations, areas, tables. |
| `POST/PATCH /admin/tables[/:id]` | `admin:manage` | Create/update table, rotate `qrIdentifier`, toggle `active` (blocked if active session). |
| `POST/PATCH /admin/stations[/:id]` | `admin:manage` | Create/update kitchen station. |
| `PUT /admin/users/:id/stations` | `admin:manage` | Assign kitchen stations to staff (`F-03` same-restaurant transactional + DB integrity). |
| `GET/POST/PATCH /admin/menu/categories[/:id]` | `admin:manage` | Manage categories. |
| `GET/POST/PATCH /admin/menu/items[/:id]` | `admin:manage` | Manage items, variants, modifiers, station routing. |
| `POST /admin/menu/items/:id/availability` | `kitchen:operate` OR `admin:manage` | Toggle `available` boolean (`G05-REQ-03`). |
