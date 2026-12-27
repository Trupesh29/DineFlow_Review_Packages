# M1-FC Regression Test Results

**Date:** December 13, 2026  

---

| Check | Command / Environment | Result | Count / Details |
| --- | --- | --- | --- |
| Typecheck | `pnpm typecheck` (after shared package builds) | PASS | 7/7 workspace projects |
| Lint | `pnpm lint` | PASS | `eslint apps packages` (0 errors) |
| Production Builds | `pnpm build` | PASS | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` |
| Unit & Component Tests | `pnpm test` | PASS | **17/17** (`api` 15/15: `health.unit` 5 + `auth.unit` 10; `guest` 1/1; `operations` 1/1) |
| PostgreSQL Integration Tests | `pnpm test:int` (`dineflow_test` on `:5435`) | PASS | **16/16** (`health.int` 3/3; `auth.int` 13/13) |
| Disposable DB + Restart + 503 | `verify_m1fc_db_and_m1a.py` (`dineflow_m1d_verify`) | PASS | Migrations, checksums, double seed, API restart `/auth/me` `200`, unreachable DB `/health/ready` `503` |
| M1A Compatibility Spike | `engineering/spikes/m1a` (`pnpm test` + `@dineflow/api-test test:int`) | PASS | Unit **4/4** (`api-test` 2, `guest-test` 1, `operations-test` 1); Integration **3/3** |
| HTTP Nginx + Vite Preview E2E | `auth-m1c.spec.ts`, `responsive-m1d.spec.ts`, `foundation.spec.ts` | PASS | **3/3** Playwright specs passed; `/`, `/guest/table/demo-table-05`, `/ops/`, `/ops/login`, `/api/v1/health/ready` returned `200`; `/api/v1/does-not-exist`, `/ops/assets/missing.js`, `/assets/missing.js` returned `404` |
| HTTPS Nginx E2E (`NODE_ENV=production`) | `https-m1fc.spec.ts` (`https://127.0.0.1:8443`) | PASS | **1/1** (`Secure` + `HttpOnly` cookies, refresh, CSRF logout, cookie clear, `401` unauthenticated) |
| Remote GitHub Actions CI | `.github/workflows/ci.yml` | NOT RUN | No remote push authorized |
