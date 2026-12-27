# M3B CP03 — Legacy Route Security Review (`POST /guest/orders/initial`)

## 1. Source Call Path Trace
- **Controller:** `apps/api/src/modules/orders/orders.controller.ts` (`@Public() @Post('guest/orders/initial')`).
- **Service:** `apps/api/src/modules/orders/orders.service.ts:230-420` (`submitInitialGuestOrder`):
  - Validates `GuestBootstrap` cookie + CSRF + IP rate limiter.
  - Serializes on `SELECT id FROM dining_sessions WHERE id = ... AND restaurant_id = ... FOR UPDATE`.
  - Checks table QR matches session, table active, session `OPEN`, pending order cap.
  - Calls `sessionsService.issueProvisionalInTx(tx, { sessionId, bootstrapId, isReplacement: false, now })`.
  - Creates `Order` with `source: 'QR'`, `submittedByGuestId: issued.credentialId`, `decisionStatus: 'PENDING'`. No `KitchenTask` created.
- **Guard (`issueProvisionalInTx`):** `apps/api/src/modules/sessions/sessions.service.ts:843-857`:
  - Rejects with `409 CLAIM_REQUIRED` if any `guestCredential` exists for the session with `approvedAt IS NOT NULL` and either `promotionConsumedAt IS NULL` (direct claim) or `revokedAt IS NULL` and `status = 'EXPIRED'` / past `expiresAt`.
- **Staff Acceptance (`acceptPendingOrderInTx`):** `apps/api/src/modules/orders/order-acceptance.service.ts:137-169`:
  - For a `PROVISIONAL` credential with `promotionAuthorizedAt === null`, requires `verifyGuestCredentialId === cred.id` (else `409 GUEST_VERIFICATION_REQUIRED`).
  - Calls `sessionsService.authorizeGuestApprovalInTx(..., mode: 'FIRST_APPROVAL')`.
- **Conflict Gate (`authorizeGuestApprovalInTx`):** `apps/api/src/modules/sessions/sessions.service.ts:1079-1086`:
  - If any `APPROVED` credential exists (`activeApproved`), throws **`409 APPROVED_CREDENTIAL_EXISTS`**.

## 2. Live Runtime Matrix (`p1-probe-2`)

| Scenario / Check | Expected | Observed (`evidence/workflows/p1-probe-2.log`) |
|---|---|---|
| Phone A bootstrap + `POST /guest/orders/initial` | `200`, then `201 PENDING` (`PROVISIONAL`) | `bootA: 200`, `initA: { status: 201, orderStatus: 'PENDING', credStatus: 'PROVISIONAL' }` |
| Phone A (`PROVISIONAL`) `GET /guest/orders` | Scoped to own pending order only | `200`, `count: 1` |
| Phone A (`PROVISIONAL`) `POST /guest/orders` | Blocked | `403 GUEST_APPROVAL_REQUIRED` |
| Phone A (`PROVISIONAL`) `GET /guest/bill` | Blocked | `403 GUEST_APPROVAL_REQUIRED` |
| Phone A (`PROVISIONAL`) `POST /guest/service-requests` | Blocked | `403 GUEST_APPROVAL_REQUIRED` |
| Phone B `POST /guest/sessions/claim` while A `PENDING` | `200 APPROVED` | `200` |
| Waiter accept A without `verifyGuestCredentialId` | `409 GUEST_VERIFICATION_REQUIRED` | `409 GUEST_VERIFICATION_REQUIRED` |
| Waiter accept A with `verifyGuestCredentialId` + `correlationRef` | `409 APPROVED_CREDENTIAL_EXISTS` | `409 APPROVED_CREDENTIAL_EXISTS` |
| Kitchen tasks created before rejection | `0` | `0` |
| Waiter reject A | `200 REJECTED`, B unaffected | `200 REJECTED`; B `200 APPROVED` & B order `201 PENDING` |
| Phone C `POST /guest/orders/initial` while B `APPROVED` | `409 CLAIM_REQUIRED` | `409 CLAIM_REQUIRED` |
| Phone C `POST /guest/orders/initial` while holder `EXPIRED` | `409 CLAIM_REQUIRED` | `409 CLAIM_REQUIRED` |

## 3. Stranger Refusal Parity (`p1-probe-2`)
- **Holder `APPROVED`:** `requiresReplacement: true`, claim → `409 TABLE_ALREADY_CLAIMED` (`"Another device is already ordering for this table. Please ask your waiter."`).
- **Holder `EXPIRED`:** `requiresReplacement: true`, claim → `409 TABLE_ALREADY_CLAIMED` (`"Another device is already ordering for this table. Please ask your waiter."`).
- **Holder `REVOKED` (released):** `requiresReplacement: false`, claim → `200` (legitimate new claim).

## 4. Legacy Reference Inventory
Direct search across `apps/`, `tests/`, and `scripts/` (excluding `node_modules` and `dist`):
- `orders/initial`: **37** matches across **11** files (`m2e.int.test.ts` [4], `m2f.int.test.ts` [3], `r04h.int.test.ts` [1], `m2d.int.test.ts` [2], `idempotency.int.test.ts` [5], `m2c.int.test.ts` [9], `reconciliation.int.test.ts` [4], `orders.controller.ts` [2], `guest-claim.int.test.ts` [4], `realtime-auth-revocation.int.test.ts` [1], `guest-claim.spec.ts` [2]).
- `submitInitialGuestOrder`: **21** matches across **6** files (`orders.controller.ts` [2], `orders.service.ts` [1], `GuestOrderRetry.test.tsx` [4], `GuestOrderSettlement.test.tsx` [10], `orderSubmission.ts` [1], `startOrdering.test.tsx` [3]).

## 5. CP05 Decision
**`CONTROLLED DEFERRAL TO CP05`** — no authorization bypass or second-entrance defect found; mandatory closure before release.
