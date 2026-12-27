# DineFlow — M1B Engineering Foundation Report

**Date:** 2026-12-12 | **Milestone:** M1B (Repository & Engineering Foundation) | **Status:** **PASS**

## 1. Phase 0 — Closed M1A Verification Gaps & Repo Audit
- **Failed DB Write / Socket.IO:** Verified in `engineering/spikes/m1a/apps/api-test/src/test-records.unit.test.ts` (`2/2` passed, explicitly asserting `emitRecordCreated` is NOT called when `prisma.testRecord.create` rejects).
- **Node.js 24 LTS Security Status:** Host remains on `v24.13.1` (non-disruptive for existing projects); project-specific runtime pinned to `24.24.0` (Dec 9, 2026 security release) via `.nvmrc`, `.node-version`, and `.github/workflows/ci.yml` (`engines: ">=24.13.1 <25"`).
- **Git Cleanup:** Added root `.gitignore` (`node_modules/`, `dist/`, `.env`, `apps/api/src/generated/`, `test-results/`, `playwright-report/`), reducing untracked noise from `120,793` down to `120` clean source/config/doc files.

## 2. Production Workspace & Dependency Freeze
- **Excluded M1A Spike:** `pnpm-workspace.yaml` includes `apps/*`, `packages/*`, and `!engineering/**`, keeping `engineering/spikes/m1a/` isolated.
- **Pinned Baseline:** `pnpm@11.29.1`, `typescript@6.0.3`, `@nestjs/*@12.6.3`, `@nestjs/swagger@12.1.3`, `prisma`/`@prisma/client`/`@prisma/adapter-pg@7.10.1`, `pg@8.23.1`, `react@19.3.1`, `vite@8.4.2`, `tailwindcss@4.3.5`, `react-router@8.5.4`, `@tanstack/react-query@5.108.7`, `zustand@5.1.0`, `zod@4.6.7`, `lucide-react@1.91.0`, `eslint@10.17.0`, `vitest@5.1.2`, `@playwright/test@1.66.0`.
- **Peer & Build Hygiene:** `strictPeerDependencies: true` and explicit `allowBuilds` (`@prisma/engines`, `prisma`, `esbuild` allowed; `@scarf/scarf` blocked). `pnpm peers check` passed with 0 unmet peers.

## 3. Infrastructure & Database Foundation
- **Compose Project:** `dineflow-platform` (`compose.yaml`), separate from `dineflow-m1a-spike` (`5433`), `HealthLens`, `DataVision`, and `Relay`.
- **PostgreSQL Image & Digest:** `postgres:17-alpine` (`postgres@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73`).
- **Containers (localhost-only):**
  - `dineflow-postgres-dev` (`127.0.0.1:5434->5432`, volume `dineflow_pgdata_dev`)
  - `dineflow-postgres-test` (`127.0.0.1:5435->5432`, volume `dineflow_pgdata_test`)
- **Initial Migration:** `20261212183405_m1b_foundation_init` (`foundation_baselines`) applied to both `dineflow_dev` and `dineflow_test`.

## 4. Backend, Frontend & Same-Origin Routing
- **API (`apps/api`):** NestJS 12 ESM, global `/api/v1` prefix, `requestIdMiddleware` (`X-Request-Id` + JSON logs), `GlobalHttpExceptionFilter` (redacted `ApiErrorEnvelope`), `ZodValidationPipe`, `validateEnv`, graceful shutdown, non-production Swagger at `/docs`, `GET /api/v1/health/live`, `GET /api/v1/health/ready`.
- **Guest (`apps/guest`):** `base: '/'` so both `/` (public root) and `/guest/table/:qrId` resolve `/assets/*` cleanly.
- **Operations (`apps/operations`):** `base: '/ops/'` + `<BrowserRouter basename="/ops">` for `/ops/` and `/ops/login`.
- **Reverse Proxy (`infrastructure/nginx.conf`):** Routes `/api/v1/`, `/socket.io/`, and `/ops/` before falling back to Guest build (`/` and `/guest/*`).

## 5. Verification Results (All Executed After Final Edit)
- `pnpm typecheck` → **PASS** (exit `0`, all 7 packages)
- `pnpm lint` (`eslint apps packages`) → **PASS** (exit `0`)
- `pnpm build` → **PASS** (exit `0`: `contracts`, `api-client`, `ui`, `api`, `guest`, `operations`)
- `pnpm test` → **PASS** (`api` 5/5 unit, `guest` 1/1 component, `operations` 1/1 component)
- `pnpm test:int` → **PASS** (`api` 3/3 real PostgreSQL integration tests on `127.0.0.1:5435`)
- `pnpm exec playwright test` (production builds on `3000`, `5175`, `5174`) → **PASS** (`1/1`, `2.2s`, direct routes + reload + API readiness)
- **Node.js `24.24.0` LTS Verification:** `docker run --rm node:24.24.0-alpine node --version` → **PASS** (`v24.24.0`, `sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4`).
- **Clean-Environment Frozen Lockfile:** `pnpm install --frozen-lockfile` in isolated temp dir → **PASS** (`6.5s`, `512` packages).
- **Same-Origin Nginx Proxy (`nginx:alpine` on `127.0.0.1:8080`):** `/` (`200` Guest), `/guest/table/demo-table-05` (`200` Guest), `/ops/` (`200` Ops), `/ops/login` (`200` Ops), `/api/v1/health/ready` (`200` JSON), `/api/v1/does-not-exist` (`404` JSON), `/assets/missing.js` (`404`), `/ops/assets/missing.js` (`404`) → **PASS**.
- **Remote CI (`.github/workflows/ci.yml`):** **NOT RUN** (local-only commits; no remote push).

**Next Gate:** Ready for **M1C** authorization (staff auth, Argon2id, `staff_sessions`, RBAC guards, demo seed, minimal role shells).
