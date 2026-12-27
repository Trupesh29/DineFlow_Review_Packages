# M1D Regression Test Results

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. Local Foundation Regression Suite (Windows Host: Node `v24.13.1`, pnpm `11.29.1`)

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| TypeScript Typecheck | `pnpm typecheck` | PASS | 7/7 workspace projects passed (`contracts`, `ui`, `api-client`, `api`, `guest`, `operations`). |
| ESLint | `pnpm lint` | PASS | `eslint apps packages` exited `0` (0 errors, 0 warnings). |
| Production Builds | `pnpm build` | PASS | Built `contracts`, `api-client`, `ui`, `api`, `guest` (300.31 kB JS / 8.08 kB CSS), `operations` (403.61 kB JS / 14.00 kB CSS). |
| Unit & Component Tests | `pnpm test` | PASS | `apps/api`: 12/12 (`health.unit` 5, `auth.unit` 7); `apps/guest`: 1/1; `apps/operations`: 1/1 (**14/14 total**). |
| PostgreSQL Integration Tests | `pnpm test:int` | PASS | `health.int`: 3/3; `auth.int`: 12/12 (**15/15 total** against `dineflow_test` on port `5435`). |
| Empty-DB Migration & Hardened Seed | `prisma:migrate:deploy` + `prisma:seed` on `dineflow_m1d_verify` | PASS | Both migrations applied cleanly; missing flags/password and unapproved DB rejected (exit 1); idempotent double seed passed (`1` restaurant, `5` roles, `9` permissions, `5` users, `2` stations). |
| Same-Origin Nginx Reverse Proxy + Playwright E2E | `run_m1d_e2e.py` (`nginx:alpine` at `127.0.0.1:8080`) | PASS | `auth-m1c.spec.ts` (1/1) and `responsive-m1d.spec.ts` (1/1) passed (**2/2**). Unknown API `/api/v1/does-not-exist` and missing assets `/ops/assets/missing.js`, `/assets/missing.js` returned HTTP `404` without SPA `index.html`. |
| Legacy Preview E2E (`foundation.spec.ts`) | `pnpm test:e2e` (without Vite preview servers on `:5175`) | NOT RUN (in Nginx harness) | Targets standalone Vite preview (`127.0.0.1:5175`); same-origin production routing is covered by `auth-m1c.spec.ts` and `responsive-m1d.spec.ts` via Nginx `:8080`. |
| Remote GitHub Actions CI | `.github/workflows/ci.yml` | NOT RUN | No remote push authorized in M1D; workflow build-order updated and verified locally. |

## 2. Test Count Comparison (Before vs After M1D)

| Suite | Pre-M1D Count | Post-M1D Count | Delta |
| --- | --- | --- | --- |
| `apps/api` unit (`pnpm test`) | 10 | 12 | +2 (`LoginRateLimiter` `maxEntries` eviction; demo seed target & password validation) |
| `apps/guest` + `apps/operations` (`pnpm test`) | 2 | 2 | 0 |
| `apps/api` integration (`pnpm test:int`) | 10 | 15 | +5 (`no-store` + login origin, session-bound CSRF, cross-restaurant/client headers, `NODE_ENV=production` `Secure` cookies, DB FK/uniqueness) |
| Playwright E2E (`nginx:alpine`) | 1 | 2 | +1 (`responsive-m1d.spec.ts`: 6 viewports `320`–`1920`, mobile login priority, `?reason=expired`, network failure state) |
