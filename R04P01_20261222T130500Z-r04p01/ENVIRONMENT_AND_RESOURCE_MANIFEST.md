# Environment & Resource Manifest (R04-P01)

- **Run ID:** `20261222T130500Z-r04p01`
- **Accepted Source:** `F:\DineFlow`
  - Documentation `HEAD`: `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`
  - Accepted App/Test/Harness (`HEAD~1` / `m2h-verified^{}`): `a781987bf0d9f4871066c6e7a63ba2244891cc6d`
  - Untracked files preserved: `1118` (0 tracked/staged modifications)
  - Verified tags preserved: `10` (`m1-foundation-verified` through `r03-verified`)

## Owned Audit Resources (All Secrets Redacted)
- **Runtime Workspace (outside checkout):** `F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\`
- **PostgreSQL Container:** `dineflow-r04-postgres-20261222t1305` (`postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73`)
  - Binding: `127.0.0.1:5436 -> 5432`
  - Volume: `dineflow_r04_pgdata_20261222t1305`
  - Database: `dineflow_verify_r04_20261222t1305` (named to satisfy frozen `seed.ts` `DISPOSABLE_VERIFY_DB_RE` pattern without modifying tracked source)
  - Role: `dineflow_r04_audit` (`NOSUPERUSER NOCREATEDB NOCREATEROLE`, owns only `dineflow_verify_r04_20261222t1305`; `postgres` and `template1` public access revoked)
- **Nginx Reverse Proxy Container:** `dineflow-r04-nginx-20261222t1305` (`nginx:alpine`)
  - Binding: `127.0.0.1:8090 -> 80` (loopback only)
  - Serves `apps/guest/dist` at `/`, `apps/operations/dist` at `/ops/`, proxies `/api/v1/` and `/socket.io/` to `192.168.65.254:3010`
- **NestJS API Process:** `node apps/api/dist/main.js`
  - Binding: `0.0.0.0:3010` (consumed locally by Nginx via `host.docker.internal` / `192.168.65.254:3010`; `CORS_ORIGINS` restricted to `http://127.0.0.1:8090,http://localhost:8090`)

## Connection Isolation Evidence
- Fail-closed DB identity check before migration/seed: `dineflow_verify_r04_20261222t1305|dineflow_r04_audit|false` (`rolsuper = false`).
- Seed counts verified: 16 categories, 106 menu items (104 `FIXED`, 2 `PRICE_REQUIRED`), 4 stations, 2 areas, 8 tables, 6 staff users (including secondary scoped kitchen user `kitchen-dosa@ramanam.demo`).

## Protected Baseline Reconciliation
- **Disk Free (Pre-Check):** C: `52.86 GiB`, D: `57.66 GiB`, F: `54.67 GiB` (all above minimums 8/5/10 GiB).
- **Protected DBs:**
  - `dineflow-postgres-dev` (`127.0.0.1:5434`): `dineflow_ramanam` (33 tables), `dineflow_dev` (27 tables) — untouched before and after.
  - `dineflow-postgres-test` (`127.0.0.1:5435`): `dineflow_test` (27 tables) + 10 existing `dineflow_verify_*` DBs — untouched before and after.
  - `dineflow-m1a-postgres` (`127.0.0.1:5433`): `dineflow_m1a_spike` — untouched (catalog query not run due to unknown M1A credentials; disclosed gap).

## Start / Stop / Cleanup Commands (Owner-Authorized Only)
- **Start/Restart API only:** `node F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\start-api.mjs`
- **Stop & Remove Owned Audit Containers/Volume (after audit):**
  - `docker rm -f dineflow-r04-nginx-20261222t1305 dineflow-r04-postgres-20261222t1305`
  - `docker volume rm dineflow_r04_pgdata_20261222t1305`
  - Stop the `start-api.mjs` / `apps/api/dist/main.js` process holding port `3010`.
