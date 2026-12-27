# M1-FC Independent Codex Re-Verification Guide

**Working Directory:** `F:\DineFlow`  
**Required Runtime:** Node.js `>=24.13.1 <25` (verified with `24.13.1` and `24.24.0`), `pnpm@11.29.1`

---

## 1. Prerequisites & Docker Access

Codex's prior audit was blocked by sandbox restrictions on the Windows Docker Desktop named pipe (`npipe:////./pipe/dockerDesktopLinuxEngine`) and localhost PostgreSQL ports (`5434`, `5435`). To run live verification, Codex must be granted access to:
- `docker` / Docker Desktop (`desktop-linux` context)
- Localhost TCP ports `5433` (M1A, read-only), `5434` (`dineflow_dev`), `5435` (`dineflow_test`), `3000` (API), `8080` (Nginx HTTP), `8443` (Nginx HTTPS), `5174` / `5175` (Vite preview).

## 2. Safe Database Startup & Identity Check

```powershell
docker compose up -d --wait
docker exec dineflow-postgres-dev psql -U dineflow -d dineflow_dev -c "SELECT current_database(), current_user;"
docker exec dineflow-postgres-test psql -U dineflow_test -d dineflow_test -c "SELECT current_database(), current_user;"
```
Expected: `dineflow_dev` (`dineflow`) and `dineflow_test` (`dineflow_test`). Do not reset `5434` or `5433`.

## 3. Automated Core Verification Script

```powershell
pnpm install --frozen-lockfile
node scripts/verify-m1fc-codex.mjs
```
This runs Docker/DB identity checks, shared package builds (`contracts`, `api-client`, `ui`), `prisma:generate`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, and `pnpm test:int`.

## 4. Disposable Database Migration & Hardened Seed Check

```powershell
docker exec dineflow-postgres-test psql -U dineflow_test -d postgres -c "DROP DATABASE IF EXISTS dineflow_m1d_verify;"
docker exec dineflow-postgres-test psql -U dineflow_test -d postgres -c "CREATE DATABASE dineflow_m1d_verify;"
$env:DATABASE_URL = "postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/dineflow_m1d_verify"
pnpm --filter @dineflow/api prisma:migrate:deploy
$env:DEMO_SEED_ENABLED = "true"
$env:DEMO_STAFF_PASSWORD = "<local-test-password>"
pnpm --filter @dineflow/api prisma:seed
pnpm --filter @dineflow/api prisma:seed
docker exec dineflow-postgres-test psql -U dineflow_test -d postgres -c "DROP DATABASE IF EXISTS dineflow_m1d_verify;"
```

## 5. Same-Origin Nginx & Playwright E2E

Note for Windows Docker Desktop: `host.docker.internal` resolves to both IPv4 (`192.168.65.254`) and IPv6 (`fdc4:...`). When proxying from `nginx:alpine` to a Windows host Node server listening on `0.0.0.0:3000`, resolve the IPv4 address (`getent ahostsv4 host.docker.internal`) in the temporary Nginx config to avoid IPv6 round-robin `502`s.

Run Playwright specs:
- `pnpm exec playwright test tests/e2e/auth-m1c.spec.ts tests/e2e/responsive-m1d.spec.ts` (against Nginx `:8080`)
- `pnpm exec playwright test tests/e2e/foundation.spec.ts` (against Vite preview `:5175` & `:5174`)
- `pnpm exec playwright test tests/e2e/https-m1fc.spec.ts` (against Nginx TLS `:8443` with `NODE_ENV=production`)
