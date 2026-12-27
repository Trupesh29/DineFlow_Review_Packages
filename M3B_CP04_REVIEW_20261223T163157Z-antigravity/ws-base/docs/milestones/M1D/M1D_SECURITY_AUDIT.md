# M1D Authentication & Authorization Security Audit

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. Audited Security Controls

| Control | Implementation Location | Verified Behavior |
| --- | --- | --- |
| Password Hashing | `apps/api/src/modules/auth/auth.service.ts` | Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`); plaintext passwords never stored or returned. |
| Opaque Sessions | `apps/api/src/modules/auth/auth.service.ts` | Server-generated random opaque token; only SHA-256 hash (`tokenHash`) and session-bound `csrfTokenHash` stored in `staff_sessions`. |
| Cookie Attributes | `apps/api/src/modules/auth/auth.controller.ts` | `df_staff_session` is `HttpOnly`, `SameSite=Lax`, `Path=/`; `df_csrf` is `SameSite=Lax`, `Path=/`; `Secure` flag enforced when `NODE_ENV=production`. Both cleared on logout. |
| Cache-Control Hardening (M1D) | `apps/api/src/modules/auth/auth.controller.ts` | Added `Cache-Control: no-store, no-cache, must-revalidate` and `Pragma: no-cache` on `/api/v1/auth/login`, `/api/v1/auth/me`, and `/api/v1/auth/logout`. |
| Login Rate Limiting (M1D) | `apps/api/src/modules/auth/security/login-rate-limiter.ts` | Sliding window limiter keyed by client IP + normalized login; bounded in-memory map (`maxEntries = 10_000`) with `evictExpired()` preventing unbounded memory growth under username rotation. Single-instance limitation documented (Redis deferred unless approved). |
| Origin & CSRF Protection | `apps/api/src/modules/auth/guards/auth.guards.ts` | Validates `Origin` against configured `CORS_ORIGINS` (including `POST /api/v1/auth/login`); mutating authenticated requests require matching session-bound `x-csrf-token` matching `staff_sessions.csrfTokenHash`. |
| RBAC & Scope Guards | `apps/api/src/modules/auth/guards/auth.guards.ts`, `apps/api/src/modules/operations/operations.controller.ts` | Deny-by-default `AuthGuard`, `PermissionsGuard`, `StationScopeGuard`. Restaurant ID and roles derived exclusively from server session/DB; client-supplied headers (`x-role`, `x-restaurant-id`) ignored. |
| Session Revocation | `apps/api/src/modules/auth/auth.service.ts` | `revokeUserSessions` invalidates active DB sessions on credential/role/status changes; HTTP & Socket.IO auth (`realtime/socket-auth.ts`) immediately reject revoked sessions. |
| Demo Seed Hardening (M1D) | `apps/api/src/database/seed.ts`, `.env.example` | Removed hardcoded `'DineFlowDemo!2026'` fallback; requires `DEMO_SEED_ENABLED=true`, `DEMO_STAFF_PASSWORD` (>= 8 chars), approved local DB target (`dineflow_dev`, `dineflow_test`, `dineflow_m1d_verify`), and refuses `NODE_ENV=production`. |

## 2. Documented Limitations

- **In-memory `LoginRateLimiter`:** Bounded at `10,000` entries per API process; single-instance scope is appropriate for the M1–M2 modular monolith. Multi-instance horizontal scaling would require a shared store (e.g., Redis) if later approved.
- **Local HTTP vs Production HTTPS:** Local development/E2E runs over `http://127.0.0.1:8080`; `NODE_ENV=production` `Secure` cookie emission was verified directly in integration tests (`auth.int.test.ts`).
