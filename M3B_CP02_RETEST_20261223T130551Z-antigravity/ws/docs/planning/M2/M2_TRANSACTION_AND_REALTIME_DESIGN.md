# DineFlow — M2 Transaction, Security & Realtime Design

---

## 1. Concurrency & Locking Strategy

All mutating commands that touch a visit's lifecycle, orders, tasks, service requests, or bill **must** run inside a single `PrismaService.$transaction` and acquire a row-level lock on the `DiningSession` (`SELECT id FROM dining_sessions WHERE id = $1 FOR UPDATE`) before validating preconditions and writing changes.

### Consistent Lock Ordering (Deadlock Prevention)
1. `RestaurantTable` (when opening/closing/cleaning)
2. `DiningSession`
3. `GuestCredential` / `Order` / `KitchenTask` / `ServiceRequest`
4. `Bill` / `BillRevision` / `Payment`
5. `MenuItem` rows (ordered by `id ASC` when checking availability/prices during acceptance)

### Specific Concurrency Protections
| Race Scenario | Protection Mechanism |
| --- | --- |
| Two staff open same table | `RestaurantTable` `FOR UPDATE` + partial unique index `one_active_visit_per_table` → loser gets `409 TABLE_ALREADY_OCCUPIED`. |
| Two staff approve different guest browsers | `DiningSession` `FOR UPDATE` + partial unique index `one_approved_credential_per_session` → second approval atomically revokes/replaces or fails `409 STALE_VERSION`. |
| Credential replacement vs. in-flight guest mutation | Replacement revokes prior `APPROVED` credential under `DiningSession` lock; in-flight guest mutation acquires `DiningSession` lock, re-checks `GuestCredential.status === 'APPROVED'`, and fails `401 SESSION_EXPIRED`. |
| Duplicate order submissions | `IdempotencyRecord` (`actorScope + operation + idempotencyKey`) committed in same transaction; identical payload returns stored response; different payload returns `409 IDEMPOTENCY_CONFLICT`. |
| Concurrent staff order confirmation | `DiningSession` `FOR UPDATE` + `Order.expectedVersion` check → second waiter gets `409 ORDER_ALREADY_DECIDED`. |
| Cancellation vs. preparation start | `KitchenTask` `FOR UPDATE` + `expectedVersion` → if kitchen already transitioned to `PREPARING`, waiter `orders:cancel_queued` fails `409 ALREADY_PREPARING`. |
| Checkout vs. order acceptance | Both lock `DiningSession`: `begin-checkout` sets `CLOSING`; `accept` checks `session.status === 'OPEN'` → fails `409 SESSION_NOT_OPEN`. |
| Bill revision vs. settlement | `settle` locks `DiningSession` + `Bill`, checks `billRevisionId === bill.currentRevisionId` and `Bill.status === 'FINALIZED'`; `reopen` marks revision `SUPERSEDED` → stale settlement fails `409 STALE_VERSION`. |
| Concurrent settlement or reversal | Partial unique index `one_effective_payment_per_bill` + `IdempotencyRecord` + `Bill.expectedVersion` → only one settlement/reversal succeeds. |
| Session closure vs. pending guest ops | `close` locks `DiningSession`, verifies no `PENDING` orders, revokes all `GuestCredential`s, sets `CLOSED` → subsequent guest ops fail `409 SESSION_NOT_OPEN` / `401`. |

---

## 2. Secure Guest Token Promotion Exchange (`G03-REQ-12/13`)

1. **Bootstrap (`POST /guest/sessions/bootstrap`):** Issues a high-entropy 32-byte server-issued `GuestBootstrap` identity (`df_guest_bootstrap` HttpOnly cookie, `SameSite=Lax`, `Secure` in HTTPS, SHA-256 `tokenHash` in DB, bound to `diningSessionId` and `expiresAt = now + 30m`) + `df_guest_csrf` cookie. Initially unprivileged; grants zero private session access.
2. **Provisional Issuance (`M2C` `POST /guest/orders/initial` or `M2B` `POST /guest/sessions/replacement-request`):** Server generates a 32-byte random provisional token (`df_guest_session` HttpOnly cookie) + 32-byte CSRF token (`df_guest_csrf`), stores SHA-256 hashes on `GuestCredential(PROVISIONAL)` linked to `bootstrapId` with `expiresAt = now + 15m` and human-readable `correlationRef`.
3. **Staff Verification (`POST /staff/sessions/:id/approve-guest` vs. `POST /staff/sessions/:id/replace-guest`):**
   - `approve-guest` fails `409 APPROVED_CREDENTIAL_EXISTS` if an `APPROVED` credential already exists (`B-R02`).
   - `replace-guest` explicitly authorizes replacement for a specific `credentialId`.
   - At most one live pending promotion authorization (`promotionAuthorizedAt IS NOT NULL AND promotionConsumedAt IS NULL AND promotionExpiresAt > now()`) may exist per dining session (`B-R03`).
   - **Staff never receives or transmits any guest bearer token.**
4. **Browser-Bound Promotion (`POST /guest/session/promote`):**
   - Guest browser calls `POST /guest/session/promote` presenting its `PROVISIONAL` `df_guest_session` cookie + `x-csrf-token`.
   - Server locks `DiningSession` + `GuestCredential`, verifies `promotionAuthorizedAt IS NOT NULL`, `promotionConsumedAt IS NULL`, and `now <= promotionExpiresAt`.
   - If replacement, atomically revokes any prior `APPROVED` credential on the session.
   - Server generates a **new** 32-byte `APPROVED` token + new CSRF token, overwrites `tokenHash` and `csrfTokenHash`, sets `status = 'APPROVED'`, `promotionConsumedAt = now()`, and `expiresAt = now + 8h` (`B-R01`, measured from approval, no silent renewal).
5. **Lost `Set-Cookie` Recovery (`POST /guest/session/recover`, `B-R04`):**
   - If a provisional issuance or promotion commits but the `Set-Cookie` response is lost, the same browser may call `POST /guest/session/recover` presenting its `df_guest_bootstrap` HttpOnly cookie + `observedSessionId` + `x-csrf-token` within a bounded 5-minute recovery window (`recoveryExpiresAt`).
   - Server locks `DiningSession` + `GuestBootstrap` + `GuestCredential`, verifies the credential is still `PROVISIONAL` or `APPROVED` (never `REVOKED` or `EXPIRED` and session not `CLOSED`), rotates `tokenHash` + `csrfTokenHash` without extending `expiresAt`, and sets fresh cookies.
   - Never recovers via table QR, correlation reference, session ID, or idempotency key alone; never stores raw tokens in `IdempotencyRecord`, logs, or audit records.

### Mandatory M2B/M2C Promotion & Recovery Gates (`R03`)
- At most one live pending promotion authorization per visit; ordinary first-browser approval cannot implicitly replace an already `APPROVED` browser.
- Superseded or competing promotion authorizations cannot later succeed; replacement reserves the specific intended `credentialId` and cannot be stolen by another provisional browser.
- Previously `EXPIRED` credentials must not block valid staff-assisted replacement; expiry is an 8-hour maximum lifetime from approval without automatic renewal (explicit staff re-verification may issue a new credential for a still-`OPEN` visit).
- Safe first-submission retry uses a stable browser-bound bootstrap identity + `Idempotency-Key`; lost `Set-Cookie` recovery must re-issue/recover safely without duplicate orders, raw token storage in `IdempotencyRecord`, or unauthorized recovery.
- Authorization is revalidated inside consistency-critical guest mutations, and revoked guest sockets lose subsequent private session events immediately.

---

## 3. Durable Transactional Outbox & Socket.IO Design

### Outbox Persistence & Dispatch (`M2D` / `M2B` schema)
- Every domain transaction inserts an `OperationalEvent` + `EventOutbox(status = 'PENDING')` in the **same PostgreSQL transaction** as the business mutation. Notifications are never emitted before DB commit.
- **In-Process Dispatcher (`OutboxDispatcherService`):**
  - Polls `EventOutbox` every `250ms` (or triggered immediately post-commit via in-process signal for low latency, falling back to poll on restart).
  - Claims batch with `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED)` setting `status = 'LEASED'`, `leaseUntil = now + 30s`.
  - Emits scoped Socket.IO invalidation events outside any DB transaction.
  - Marks `status = 'SENT'`, `publishedAt = now()`.
  - On failure: exponential backoff (`2s`, `4s`, `8s`, `16s`, `32s`), max `5` attempts, then `status = 'FAILED'` with redacted `lastError` and structured log alert.
  - **Restart Recovery:** On startup, any `LEASED` rows with `leaseUntil < now()` are reclaimed to `PENDING`.

### Socket.IO Room Authorization (`G03-REQ-15`)
- **Connection Handshake:** Extends M1 `socket-auth.ts`. Authenticates either `df_staff_session` (joins `restaurant:{restaurantId}:role:{role}`, `station:{stationId}`) OR `df_guest_session` (`APPROVED` joins `guest:session:{sessionId}`; `PROVISIONAL` joins `guest:credential:{credentialId}` for promotion-ready invalidation only—**never** `guest:session:{sessionId}`).
- **Revalidation & Revocation:** Re-checks DB session/credential validity on connect, reconnect, and periodic heartbeat. Calling `revoke` or `close` emits `guest.revoked` and calls `socket.disconnect(true)` on matching sockets.
- **Invalidation-Only Payload:** `{ eventId, type, occurredAt, resourceType, resourceId, version }`. Clients invalidate TanStack Query keys and refetch authoritative REST endpoints.
