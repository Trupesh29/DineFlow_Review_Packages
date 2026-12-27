# M3A API change plan

Proposal only. All paths are under `/api/v1`. Every route not listed here keeps its current method, path, body and errors.

## New route

### `POST /guest/sessions/claim` (M3B)

| Item | Value |
|---|---|
| Authorization | Public, with bootstrap cookie `df_guest_bootstrap` and its `X-CSRF-Token`; origin allow-list |
| Body (strict) | `{ "qrId": string, "observedSessionId": uuid }` |
| 200 | `{ status: "APPROVED", expiresAt, sessionStatus: "OPEN", observedSessionId, csrfToken }`, the same shape as the promote response. Sets the guest cookies; `Cache-Control: no-store` |
| Idempotency | No key. The bootstrap identifies the browser: repeating the claim returns the same credential with a new token, inside the 5-minute recovery window |

| Error | When |
|---|---|
| `401 BOOTSTRAP_REQUIRED`, `401 BOOTSTRAP_EXPIRED` | Missing, expired or revoked bootstrap |
| `403 CSRF_INVALID`, `403 UNTRUSTED_ORIGIN` | CSRF or origin failure |
| `404 INVALID_QR` | Unknown or disabled table |
| `409 STALE_VISIT_CONTEXT` | The visit or QR is not the one the page was showing |
| `409 SESSION_NOT_OPEN` | Checkout started or the visit ended |
| `409 TABLE_ALREADY_CLAIMED` | Another device holds the visit, or an expired one was not released. The message does not say which |
| `429 RATE_LIMITED` | Claim limit reached |

**Origin check:** already covered. The first global guard checks the origin of every mutating request before it looks at the route policy, public routes included (`repo:apps/api/src/modules/auth/guards/auth.guards.ts:113-132`). A request with no Origin header is allowed, and the CSRF token still applies.

## Changed routes

| Route | Milestone | Change | Compatibility |
|---|---|---|---|
| `POST /admin/tables/:id/rotate-qr` | M3B | Body gains required `reason` (3 to 200 characters). New `409 TABLE_HAS_ACTIVE_VISIT` | Old operations page must be refreshed |
| Admin configuration and table responses | M3B | Add `qrUrl` (absolute). `qrPath` stays | Additive |
| `GET /guest/tables/:qrId` | M3B | `requiresReplacement` stays, and becomes true for an expired unreleased holder. No new private field | Additive meaning |
| `POST /guest/orders/initial` | M3B | A stored key replays as today. Any new submission gets `409 CLAIM_REQUIRED` | An old open guest page must reload |
| `POST /guest/sessions/replacement-request` | M3C | `409 STAFF_RELEASE_REQUIRED` | Replaced by release and claim |
| `POST /staff/sessions/:id/approve-guest`, `.../replace-guest` | M3C | Kept until no provisional credential can exist, then removed with owner approval | Unused by new clients |
| `POST /staff/sessions/:id/revoke-guest` | M3B | Contract unchanged. It gains a minimal screen | None |
| `POST /staff/orders/:id/accept` | M3B | Accepts pending orders from a released or expired device that had been approved | Fewer refusals |
| Order create routes (guest and POS) | M3D | Note snapshot normalized; new display-number format | Same fields |

## Unchanged, confirmed by reading

| Route | Authorization | Key and body | Result |
|---|---|---|---|
| `POST /guest/orders/initial/reconcile` | Bootstrap cookie and CSRF | `Idempotency-Key`; `{observedSessionId}` | 200 COMMITTED with the order, or NOT_COMMITTED and the key is void |
| `POST /guest/orders/reconcile` | Approved guest and CSRF | Same | Same |
| `POST /staff/sessions/:id/pos-orders/reconcile` | `ORDERS_CONFIRM` | `Idempotency-Key`; empty body | Same |

- Late originals under a voided key get `409 SUBMISSION_VOIDED` (`repo:apps/api/src/common/idempotency/find-idempotency-record.ts:29-38`).
- Keys are scoped to the credential. After a release, the new device cannot settle the old device's unanswered order. It sees the order in the visit's list if it was committed.
- Stored records carry an expiry, but no code read here deletes or ignores expired ones. If cleanup is ever added, it must not remove a void while its original could still arrive.

## Events

| Event | Milestone | Payload | Rooms |
|---|---|---|---|
| `guest.approved` | M3B | Unchanged; now also sent on claim | Unchanged |
| `guest.revoked` | M3C | Unchanged | Add waiter, manager, owner |
| `menu.updated` | M3F | `{ menuItemId, version }` | Staff and connected guests |

## Configuration

| Variable | Milestone | Rule |
|---|---|---|
| `GUEST_PUBLIC_BASE_URL` | M3B | Required for QR output. If unset, the owner sees "guest address not configured" and no code is drawn. Printed codes depend on it, so it must stay stable |
