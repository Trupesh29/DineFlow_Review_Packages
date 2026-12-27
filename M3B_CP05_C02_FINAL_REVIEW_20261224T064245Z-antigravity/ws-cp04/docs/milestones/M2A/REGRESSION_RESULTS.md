# M2A — Regression & Test Results

**Runtime:** Host Node `v24.13.1`, `pnpm@11.29.1`, Docker `29.5.3` (PostgreSQL `17-alpine`).  
**Remote CI:** `NOT RUN`.

| Check | Command | Result | Scope / Notes |
| --- | --- | --- | --- |
| Typecheck | `pnpm typecheck` | **PASS** (7/7) | All workspace apps and packages |
| Lint | `pnpm lint` | **PASS** | `eslint apps packages` |
| Build | `pnpm build` | **PASS** | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` |
| Unit / Component | `pnpm test` | **PASS** (18/18) | `api` 16/16, `guest` 1/1, `operations` 1/1 |
| PostgreSQL Integration | `pnpm test:int` | **PASS** (19/19) | `health.int` 3/3, `auth.int` 13/13, `m2a.int` 3/3 |
| M1 Regression Harness | `pnpm verify:m1 -- --skip-node24` | **PASS** | Run `20261213T121851Z-22985680`: harness safety 7/7, disposable DBs, HTTP/HTTPS Nginx + M1 Playwright 4/4, M1A spike 8/8 |
| M2A Browser E2E | `playwright test tests/e2e/m2a-owner-config.spec.ts` | **PASS** (1/1) | Same-origin Nginx (`:8080`), Owner config + persistence + RBAC + `1440`/`390` screenshots |
