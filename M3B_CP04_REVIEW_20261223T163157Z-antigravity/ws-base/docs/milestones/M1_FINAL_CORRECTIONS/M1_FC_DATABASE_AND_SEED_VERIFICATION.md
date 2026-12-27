# M1-FC Database & Seed Verification

**Date:** December 13, 2026  

---

## 1. Hardened Seed Entry Points (`apps/api/src/database/seed.ts`)

- `assertSafeDemoSeedTarget(databaseUrl)` rejects `NODE_ENV=production`, non-local hosts (anything outside `127.0.0.1`, `localhost`, `::1`, `postgres`, `postgres-test`), and unapproved database names (anything outside `dineflow_dev`, `dineflow_test`, `dineflow_m1d_verify`).
- `runDemoSeed(prisma, demoPassword)` additionally queries `SELECT current_database()::text AS db` via `prisma.$queryRaw` before performing any writes, preventing direct exported-function callers from bypassing target-database checks.
- Integration test suite `auth.int.test.ts` also asserts `current_database() === 'dineflow_test'` in `beforeAll`.

## 2. Disposable Database Verification (`dineflow_m1d_verify` on port `5435`)

- Applied both migrations from empty DB:
  - `20261212183405_m1b_foundation_init`: `34f2efbdc2046defc4998e42daf473bb2c8ec2fbabd93ba577eedffe05196d7b`
  - `20261212184924_m1c_identity_rbac_sessions`: `61c8ead025f6c4ed4f4be1c05375c69c162f517e0bdac3de76e710cba1f5c29b`
- Double seed execution succeeded idempotently.
- **API Restart Persistence:** Authenticated on API instance #1 (`200`), terminated and restarted API instance #2 against `dineflow_m1d_verify`, verified `GET /api/v1/auth/me` returned `200 waiter@saffronhouse.demo`.
- **Database Unavailable Readiness:** API instance with unreachable PostgreSQL port (`127.0.0.1:5999`) returned `503 DATABASE_UNAVAILABLE` on `/api/v1/health/ready`.
- Dropped `dineflow_m1d_verify` after verification; `5434` (`dineflow_dev`) and `5433` (`dineflow_m1a`) preserved intact.

## 3. F-03 Deferred Requirement

- `KitchenStaffAssignment` has separate foreign keys to `users` and `kitchen_stations`. Current `seed.ts` only creates a same-restaurant assignment (`Vikram Singh` -> `Tandoor`). When M2 introduces station-assignment write endpoints, transactional same-restaurant validation and DB-level enforcement must be implemented and tested.
