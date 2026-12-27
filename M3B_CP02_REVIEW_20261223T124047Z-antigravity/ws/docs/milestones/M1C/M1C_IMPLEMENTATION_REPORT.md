# M1C — Implementation Report

**Date:** 2026-12-13 | **Milestone:** M1C (Identity, Security & Frontend Foundation) | **Verdict:** **M1C PASS — Ready for M1D approval**

## Scope Delivered
- **Phase 0 (M1B Gaps Closed):** Verified `node:24.24.0-alpine` (`v24.24.0`), clean-dir `pnpm install --frozen-lockfile` (`6.5s`, `512` pkgs), `nginx:alpine` same-origin proxy routing (`/`, `/guest/table/:qrId`, `/ops/`, `/ops/login`, `/api/v1/health/ready`, `404` on unknown API and missing `/assets/*` & `/ops/assets/*`), and recorded M1B local commit SHA `43f89ef`. Remote CI remains `NOT RUN` (local-only repo).
- **Phase 1 (Identity DB):** Added `Restaurant`, `Role`, `Permission`, `RolePermission`, `User`, `UserRole`, `KitchenStation`, `KitchenStaffAssignment`, `StaffSession`, and `AuditLog` via migration `20261212184924_m1c_identity_rbac_sessions` on `dineflow_dev` (`5434`) and `dineflow_test` (`5435`).
- **Phase 2–3 (Auth & RBAC):** Argon2id (`argon2@0.45.3`), SHA-256 hashed opaque `df_staff_session` `HttpOnly` cookie, `df_csrf` + `X-CSRF-Token` + `Origin` validation, bounded login rate limiter (`429`), generic `401` on invalid/unknown/disabled accounts, global deny-by-default `StaffAuthGuard` + `PermissionsGuard`, station-scope enforcement, and `authenticateStaffSocket` helper for future Socket.IO gateways.
- **Phase 4 (Demo Seed):** Deterministic idempotent `apps/api/src/database/seed.ts` for **Saffron House** (refuses `NODE_ENV=production`).
- **Phase 5–7 (Operations Frontend):** Implemented `/ops/login` (`G00-login`), `AuthProvider` (`@dineflow/api-client` + TanStack Query, zero `localStorage` tokens), `/ops/forbidden`, and minimal role shells (`/ops/waiter`, `/ops/kitchen`, `/ops/cashier`, `/ops/owner`).

## Source Files Changed
- `packages/contracts/src/index.ts`, `packages/api-client/src/index.ts`
- `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261212184924_m1c_identity_rbac_sessions/migration.sql`
- `apps/api/src/auth/*`, `apps/api/src/ops/ops-workspace.controller.ts`, `apps/api/src/realtime/socket-auth.ts`, `apps/api/src/database/seed.ts`, `apps/api/src/app.module.ts`, `apps/api/src/health/health.controller.ts`
- `apps/operations/src/auth/AuthContext.tsx`, `apps/operations/src/pages/LoginPage.tsx`, `apps/operations/src/pages/RoleShells.tsx`, `apps/operations/src/App.tsx`, `apps/operations/src/App.test.tsx`
- `tests/e2e/auth-m1c.spec.ts`, `infrastructure/nginx.conf`
