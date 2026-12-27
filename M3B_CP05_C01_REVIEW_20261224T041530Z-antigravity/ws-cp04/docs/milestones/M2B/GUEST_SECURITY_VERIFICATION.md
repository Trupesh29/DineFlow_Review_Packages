# M2B — Guest Security Verification

## 1. Selected Bootstrap, Promotion & Recovery Protocol
- **Bootstrap (`POST /guest/sessions/bootstrap`):** Issues 32-byte random `df_guest_bootstrap` HttpOnly cookie + `df_guest_csrf` cookie, SHA-256 hashed in `guest_bootstraps` (30-min TTL), bound to `observedSessionId`. Grants zero private access.
- **Promotion (`POST /guest/session/promote`):** Requires `PROVISIONAL` `df_guest_session` HttpOnly cookie + `x-csrf-token` + origin check. Rotates to 32-byte `APPROVED` token with **8-hour lifetime measured from approval** (`B-R01`), marks `promotionConsumedAt`, and atomically revokes prior `APPROVED` only on explicit `replace-guest` (`B-R02`).
- **Lost-Cookie Recovery (`POST /guest/session/recover`):** Requires `df_guest_bootstrap` HttpOnly cookie + `observedSessionId` + `x-csrf-token` within 5-minute `recoveryExpiresAt`, rotates token without extending `expiresAt`, and rejects revoked/expired/closed states (`B-R04`).

## 2. Verified Security Checks (`m2b.int.test.ts` & `auth.unit.test.ts`)
- All controller routes pass `DiscoveryService` default-deny classification (`@GuestAuth` isolated from `StaffAuthGuard`).
- Public QR returns zero private orders/bills/tokens; `PROVISIONAL` cannot access `/staff/*`; staff cookie cannot satisfy `/guest/session`.
- Ordinary `approve-guest` fails `409 APPROVED_CREDENTIAL_EXISTS` if `APPROVED` exists; `replace-guest` revokes prior browser immediately.
- Socket.IO `authenticateGuestSocket` scopes `PROVISIONAL` to `guest:credential:{id}`, `APPROVED` to `guest:session:{id}`, and returns `null` after revocation.
- No production HTTP test bypass endpoint exists (`B-R05`).
