# M2C — Guest Authorization Verification (G03)

## 1. First-Order Submission & Browser-Bound Security

Verified in `apps/api/src/modules/orders/tests/m2c.int.test.ts` and `tests/e2e/m2c-ramanam-acceptance.spec.ts`:
- Public QR cannot read private orders (`GET /guest/orders` → `401`).
- `POST /guest/orders/initial` requires valid `df_guest_bootstrap` HttpOnly cookie, matching `observedSessionId` (`409 STALE_VISIT_CONTEXT` if mismatched), valid CSRF token (`403 CSRF_INVALID`), and trusted `Origin` (`403 UNTRUSTED_ORIGIN`).
- Successful initial submission atomically creates `Order(PENDING)` + `GuestCredential(PROVISIONAL)` with `correlationRef` (`DF-XXXX`) and sets cookies only after commit.
- Identical `Idempotency-Key` retry does not duplicate the order or provisional credential; conflicting payload returns `409 IDEMPOTENCY_CONFLICT`.
- Lost-response recovery (`POST /guest/session/recover`) works only with the browser-bound `df_guest_bootstrap` cookie + CSRF; a second browser's bootstrap is rejected (`401`).
- `PROVISIONAL` browser cannot submit additional orders (`POST /guest/orders` → `403 GUEST_APPROVAL_REQUIRED`).
- Staff `verify & accept` requires explicit `verifyGuestCredentialId` (`409 GUEST_VERIFICATION_REQUIRED` if omitted) and authorizes promotion; guest completes `POST /guest/session/promote` to receive rotated `APPROVED` credentials.
- Explicit replacement (`POST /staff/sessions/:id/replace-guest` + `POST /guest/session/promote`) atomically revokes the prior `APPROVED` browser (`401` on subsequent `GET`/`POST /guest/orders`) while preserving the visit and its orders.
- Staff credentials cannot satisfy `@GuestAuth`, and guest credentials cannot satisfy `StaffAuthGuard` (`401`).
- Raw guest bearer tokens never appear in `IdempotencyRecord`, `AuditLog`, or `OperationalEvent`.
