# DineFlow — REST & Realtime Contract Draft

Version 0.2, not a generated OpenAPI spec. All IDs and JSON are illustrative. Base `/api/v1`. Domain rules in TRD/ARCHITECTURE; permissions in PRD. Contract implementation must produce runtime validation and generated OpenAPI with tests.

## Conventions

- JSON camelCase, UUID identifiers, ISO 8601 UTC timestamps, money minor-unit decimal strings (e.g. `"28000"` = ₹280), quantities integer. Dates in analytics query interpreted using configured timezone. Never trust client totals or role.
- Same-origin secure HttpOnly cookies for staff/guest, CSRF header for mutations, origin verification. Credential and authorized resource scope derived on server. Guest and staff cookie names/scopes distinct. Login/join/bootstrap CSRF strategy must be explicitly tested. No secret tokens in URLs.
- Mutating create/financial commands accept `Idempotency-Key`; server scopes and persists payload hash/results. Commands targeting existing revision include `expectedVersion` or `billRevisionId`. Exact retry same key+payload returns original successful result after authorization; stale/conflicting mutation returns 409. Status transitions use explicit actions; no unrestricted status patch.
- 200 read/action, 201 created, 204 no body where specified; 400 malformed, 401 unauthenticated/expired, 403 forbidden role, 404 out-of-scope/not found, 409 conflict/state/version, 422 domain validation, 429 rate limit, 503 temporarily unavailable. Keep error envelope stable and avoid leaking private existence.
- Pagination for history/list endpoints: `limit` capped, cursor stable, filters allowlisted. Active operational queues may use bounded snapshots. Return server time for timers; all actions reflect committed data.

```json
{"error":{"code":"MENU_ITEM_UNAVAILABLE","message":"Paneer Tikka is currently unavailable.","details":{"menuItemId":"example-id"},"requestId":"example-request"}}
```

Codes include SESSION_NOT_OPEN, SESSION_EXPIRED, GUEST_APPROVAL_REQUIRED, TABLE_ALREADY_OCCUPIED, PRICE_CHANGED, MENU_ITEM_UNAVAILABLE, INVALID_OPTIONS, ORDER_ALREADY_DECIDED, INVALID_TRANSITION, STALE_VERSION, IDEMPOTENCY_CONFLICT, TASK_ALREADY_CLAIMED, BILL_HAS_PENDING_WORK, BILL_ALREADY_SETTLED, SETTLEMENT_AMOUNT_MISMATCH, FORBIDDEN. UI maps errors to corrective action and preserves cart where valid.

## Endpoint catalog

All paths below relative to `/api/v1`. `*` indicates idempotency or version check as relevant. Staff routes require permissions plus resource scope. Provisional guest policy P04/P05 requires approval before implementation.

| Method / path | Actor | Inputs → result |
|---|---|---|
| POST /auth/login | Staff candidate | login/password → session cookie, user summary/permissions |
| GET /auth/me | Staff | identity and permissions |
| POST /auth/logout | Staff | revoke credential and sockets |
| GET /guest/tables/:qrId | Public | safe restaurant/menu/table summary, join possible flag only; no live bill |
| POST /guest/sessions/join | Guest | qrId → provisional cookie or existing same-session approved state; no automatic upgrade to future visit |
| GET /guest/menu | Public/guest | catalog, options, price/availability version, safe image URLs |
| GET /guest/session | Guest | safe access level, session state, allowed capabilities; no other orders before approval |
| POST /guest/orders * | Guest | items/quoted prices → submitted order, subtotal, status |
| GET /guest/orders | Guest | own submission only until approval, then current visit orders |
| POST /guest/orders/:id/cancel * | Guest | reason, expectedVersion → cancel own submitted order only |
| POST /guest/service-requests * | Approved guest | type → existing/new request and state |
| GET /guest/service-requests | Approved guest | current session requests |
| GET /guest/bill | Approved guest | running/finalized bill, settlement state, safe receipt info |
| GET /guest/receipt | Approved guest / scoped grant | read-only settled receipt, no unrelated session data |
| POST /guest/feedback * | Optional approved scope | rating/comment → feedback id |
| GET /staff/floor | Authorized staff | tables, state, session summaries and alerts |
| POST /staff/sessions * | Waiter/manager | tableId, guestCount, primaryWaiterId → open session |
| GET /staff/sessions/:id | Staff scoped | session snapshot and capabilities |
| POST /staff/sessions/:id/assign-waiter * | Manager/authorized | waiterId, version → assignment |
| POST /staff/sessions/:id/approve-guest * | Authorized staff | credential reference, in-person verification confirmation, version → approved/replaced credential; no token disclosure |
| POST /staff/sessions/:id/close * | Authorized staff | departureConfirmed, version → closed, cleaning |
| POST /staff/tables/:id/mark-clean * | Authorized staff | version → available |
| GET /staff/orders | Authorized staff | status/table/assignment filters → queue |
| GET /staff/orders/:id | Authorized staff | order, line snapshots, validation state |
| POST /staff/orders/:id/accept * | Authorized staff | version, verified guest credential evidence where applicable → accepted order/tasks |
| POST /staff/orders/:id/reject * | Authorized staff | version, reason → rejected |
| POST /staff/sessions/:id/pos-orders * | Authorized staff | item payload → accepted POS order |
| POST /staff/order-items/:id/cancel * | Authorized staff | reason/version → cancelled queued line + void charge |
| GET /kitchen/stations | Kitchen/staff | permitted station summaries |
| GET /kitchen/stations/:id/tasks | Kitchen scoped | active queue, filters, order/table/options |
| POST /kitchen/tasks/:id/start * | Assigned kitchen | version → preparing |
| POST /kitchen/tasks/:id/ready * | Assigned kitchen | version → ready |
| GET /service/ready-items | Waiter/manager | authorized serving queue |
| POST /service/ready-items/:id/serve * | Authorized waiter | version → served |
| GET /service/requests | Waiter/manager | mine/shared/overdue filters |
| POST /service/requests/:id/claim * | Authorized waiter | version → assigned |
| POST /service/requests/:id/start * | Assigned waiter | version → in progress |
| POST /service/requests/:id/complete * | Assigned waiter | version → completed |
| POST /service/requests/:id/reassign * | Manager | waiterId/reason/version → reassigned |
| POST /service/requests/:id/cancel * | Authorized actor | reason/version → cancelled |
| GET /billing/bills | Cashier/manager | active/finalized/settled filters |
| GET /billing/bills/:id | Cashier/manager | lines, totals, revision, unresolved obligations |
| POST /billing/sessions/:id/begin-checkout * | Cashier/manager | version → CLOSING; draft bill if valid; resolve open BILL request atomically |
| POST /billing/bills/:id/adjustments * | Authorized | approved type/amount/reason/version; fiscal gate |
| POST /billing/bills/:id/finalize * | Cashier/manager | version → immutable revision |
| POST /billing/bills/:id/reopen * | Authorized | reason/version → unpaid bill draft + session open |
| POST /billing/bills/:id/settle * | Cashier/manager | method, exact amount, revision, payment-received attestation, optional cash tender or safe external reference → payment+receipt |
| GET /billing/receipts/:id | Authorized | receipt snapshot |
| GET /admin/menu | Authorized staff | management catalog |
| POST/PATCH /admin/menu/categories[/:id] | Manager/owner | validated config |
| POST/PATCH /admin/menu/items[/:id] | Manager/owner | validated catalog/options, expected version |
| POST /admin/menu/items/:id/availability * | Authorized | available, version, reason → item state |
| POST/PATCH /admin/tables[/:id] | Manager/owner | configuration; no active-session deletion |
| GET /admin/tables/:id/qr | Authorized | canonical public URL/QR data |
| POST/PATCH /admin/stations[/:id] | Manager/owner | station setup |
| POST/PATCH /admin/users[/:id] | Owner/delegated | staff/role status; revoke on disable |
| GET/PATCH /admin/settings | Owner/delegated | restaurant/rules config |
| GET /intelligence/pulse | Manager/owner | operational counters and active exceptions |
| POST /intelligence/alerts/:id/acknowledge * | Authorized | version → acknowledgment only |
| GET /analytics/:report | Authorized | report allowlist sales/menu/occupancy/kitchen/service; from/to, filters → defined metrics |
| GET /health/live ; /health/ready | Infra | process and dependency readiness; no sensitive detail |

Catalog routes notation `[/:id]` denotes POST collection and PATCH item, not literal path. Detailed schema/permission test for each implemented endpoint required. Do not expose admin ORM fields directly.

## Representative payloads

Order submission (server resolves session; currency and amounts validated):

```json
{"items":[{"menuItemId":"example-item","quantity":2,"variantId":null,"modifierOptionIds":[],"quotedUnitPriceMinor":"28000","instructions":"Less spicy"}]}
```

```json
{"id":"example-order","displayNumber":"1042","decisionStatus":"SUBMITTED","progress":"AWAITING_CONFIRMATION","subtotalMinor":"56000","currency":"INR","version":1,"submittedAt":"2026-12-12T13:30:00Z","serverTime":"2026-12-12T13:30:00Z"}
```

Acceptance request: `{"expectedVersion":1,"verifyGuestInPerson":true}` (verification boolean is staff attestation, not cryptographic presence proof; credential must be tied to submission and approved via server policy). Price or availability conflict returns 409, no partial acceptance. Staff resolves with guest and creates a revised submission or rejects; no silent price change.

Settlement request: `{"billRevisionId":"example-revision","method":"UPI_EXTERNAL","amountMinor":"56000","externalPaymentConfirmed":true,"reference":"optional-safe-reference"}`. Staff attestation is not payment-provider verification; never label provider-verified. Cashier must verify externally before recording. Response includes payment id, receipt id, settled total, bill state and version. Exact duplicate returns original receipt; different key on settled bill returns 409. Never accept payment amount derived solely from client.

## Socket.IO event contract

Server authenticates connection using scoped credentials. No arbitrary client room join. Namespaces/rooms are implementation details, not access grants. Use event notification as invalidation, not authoritative full state. Per-recipient redacted resource IDs, minimal event envelope:

```json
{"eventId":"example-event","type":"kitchen.task.ready","occurredAt":"2026-12-12T13:40:00Z","resourceType":"kitchenTask","resourceId":"example-task","version":3}
```

| Event family | Authorized targets | Query invalidation |
|---|---|---|
| session.opened/closing/closed; table.updated | scoped staff; approved guest own visit state | floor/session; guest access on close |
| guest.approved/revoked | affected credential | session capability; disconnect on revoke |
| order.submitted/accepted/rejected/cancelled | responsible staff; own provisional order or approved visit; station only after acceptance | orders, session, station queue, draft bill |
| kitchen.task.started/ready/served/cancelled | assigned station, scoped waiters, approved guest | tasks, serving queue, guest orders |
| service.requested/claimed/escalated/completed/cancelled | assigned/shared authorized staff, approved session | requests/Pulse |
| menu.availability.changed; menu.updated | menu consumers | menu/catalog |
| bill.finalized/reopened; payment.recorded | cashier/manager, approved guest with redacted event | bill, receipt, sales |
| alert.opened/acknowledged/resolved | role-scoped operations | Pulse |

Events dispatched after commit, retries may duplicate and delivery may be missed. Refetch on reconnect/focus/periodic active-screen reconciliation; stale UI indicators; bounded retry/backoff; event IDs and versions support deduplication. Test subscription denial, revocation, redaction and reconnect. No critical financial/order command over socket initially.


## v0.2 contract refinements

Cash settlement candidate: `{"billRevisionId":"example-revision","method":"CASH","amountMinor":"148000","cashTenderMinor":"150000","paymentReceivedConfirmed":true}`. Server validates exact payable, derives `changeMinor:"2000"`; optional tender/change fields require corresponding DB policy. External method continues to use `externalPaymentConfirmed:true` attestation and reference policy; no provider verification. All JSON money strings use minor units; never float. Checkout request queue reads open BILL service requests plus draft/finalized bill data; no independent requested bill status. Staff can request bill through a scoped staff action, proposed `POST /staff/sessions/:id/bill-request` (idempotent). No API for full reconciliation, shift scheduling, Day Close mutation or Experience Lab in core. Additional service types require explicit allowlist change. Error codes for unsupported exception cases return stable domain error (e.g. `MANAGER_REVIEW_REQUIRED`) without inventing a successful operation.

Do not expose internal auth tokens, staff audit records, other sessions or payment references to guests. Explicit guest verification uses exact credential reference from the associated submission, or staff-verified replacement procedure, not arbitrary session upgrade. On expired/revoked access existing socket membership removed. Receipt-after-close route only if approved restricted grant; otherwise receipt accessible before closure only. Public experience lab does not call mutation API. Concrete schemas still require generated OpenAPI and integration verification.
