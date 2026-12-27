# M1-FC Implementation Report

**Project:** DineFlow (`F:\DineFlow`)  
**Audited Baseline Commit:** `f2f5fb04832e34ea2f4fdad368dc9b764641a611`  
**Date:** December 13, 2026  

---

## 1. Summary of Targeted Corrections

1. **F-01 (HIGH) — Dual-Dimension Login Rate Limiting & Trusted Client IP:**
   - Updated `apps/api/src/modules/auth/auth.service.ts` to enforce both a per-IP-wide rate limiter (`LOGIN_IP_RATE_LIMIT_MAX`, default `30` per `60s`) and a per-IP + normalized-login rate limiter (`LOGIN_RATE_LIMIT_MAX`, default `10` per `60s`) before Argon2id verification.
   - Updated `apps/api/src/modules/auth/security/login-rate-limiter.ts` so capacity handling evicts expired entries first, then only unblocked entries, and **fails closed** if all `maxEntries` (`10_000`) slots hold active throttle buckets — preventing key-flooding from resetting active protections.
   - Valid login does not reset the IP-wide limiter.
   - Added explicit `TRUST_PROXY` (`'false' | 'loopback'`, default `'false'`) in `apps/api/src/config/env.ts` and `apps/api/src/main.ts`, and updated `infrastructure/nginx.conf` to forward `X-Real-IP $remote_addr` and `X-Forwarded-For $remote_addr` rather than appending untrusted client chains.

2. **F-02 (MEDIUM) — Default-Deny Authorization Policy & Route Inventory:**
   - Added `@AuthenticatedOnly()` decorator in `apps/api/src/modules/auth/decorators/decorators.ts`.
   - Annotated `AuthController.me` and `AuthController.logout` with `@AuthenticatedOnly()` in `apps/api/src/modules/auth/auth.controller.ts`.
   - Updated `PermissionsGuard` in `apps/api/src/modules/auth/guards/auth.guards.ts` to throw `ForbiddenException` (`AUTHORIZATION_POLICY_MISSING`) if a non-public route lacks both `@AuthenticatedOnly()` and `@RequirePermissions(...)`.
   - Added an automated route-classification inventory test in `apps/api/src/modules/auth/tests/auth.unit.test.ts` verifying every HTTP handler across `AuthController`, `HealthController`, and `OpsWorkspaceController`.

3. **F-03 (MEDIUM) — Station-Assignment Integrity (Deferred by Scope):**
   - Verified all existing assignment writers (`apps/api/src/database/seed.ts`) only assign Saffron House staff (`Vikram Singh`) to Saffron House stations (`Tandoor`).
   - Documented as `DEFERRED BY APPROVED SCOPE` until M2 introduces station-assignment endpoints (requiring transactional same-restaurant validation and cross-restaurant rejection tests).

4. **F-04 (HIGH Verification Gate) — Live Database, Proxy, HTTPS, and M1A Verification:**
   - Verified Docker Desktop (`desktop-linux` context) and all three isolated PostgreSQL 17 containers (`5433`, `5434`, `5435`).
   - Verified disposable DB migration, unchanged migration checksums, hardened seed refusal & idempotency, API restart session persistence, `503 DATABASE_UNAVAILABLE` readiness check, HTTP + HTTPS (`NODE_ENV=production` `Secure` + `HttpOnly` cookies) Playwright E2E, `foundation.spec.ts`, and M1A spike unit/integration tests.
   - Created `scripts/verify-m1fc-codex.mjs` and `M1_FC_CODEX_REVERIFICATION_GUIDE.md` for independent Codex re-verification.

5. **F-05 (LOW) — Repository Packaging & PostgreSQL Digest Pinning:**
   - Added `tools/ai-skills/*.zip` to `.gitignore` so private skill archives remain local and untracked.
   - Staged `engineering/spikes/m1a/` (clean source, lockfile, compose, tests, and M1A reports — excluding `node_modules/`, `dist/`, `src/generated/`, `.env`, `test-results/`).
   - Pinned `postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73` in `compose.yaml`.
