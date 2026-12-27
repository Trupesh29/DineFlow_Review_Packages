# M1D Database & Seed Verification Report

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. Database Isolation

| Purpose | Container | Port | Database | Status |
| --- | --- | --- | --- | --- |
| M1A Compatibility Spike | `dineflow-m1a-postgres` | `5433` | `dineflow_m1a` | Untouched |
| Development | `dineflow-postgres-dev` | `5434` | `dineflow_dev` | Active & preserved |
| Integration Tests | `dineflow-postgres-test` | `5435` | `dineflow_test` | Active & isolated |
| M1D Disposable Verification | `dineflow-postgres-test` | `5435` | `dineflow_m1d_verify` | Created, verified, and dropped |

## 2. Empty-Database Migration Verification (`dineflow_m1d_verify`)

Executed `pnpm --filter @dineflow/api prisma:migrate:deploy` against an empty `dineflow_m1d_verify` database.

**Verified `_prisma_migrations` Checksums:**

| Migration Name | SHA-256 Checksum | Status |
| --- | --- | --- |
| `20261212183405_m1b_foundation_init` | `34f2efbdc2046defc4998e42daf473bb2c8ec2fbabd93ba577eedffe05196d7b` | Applied |
| `20261212184924_m1c_identity_rbac_sessions` | `61c8ead025f6c4ed4f4be1c05375c69c162f517e0bdac3de76e710cba1f5c29b` | Applied |

## 3. Hardened Demo Seed Verification

| Test Case | Outcome | Observed Output / Exit Code |
| --- | --- | --- |
| Missing `DEMO_SEED_ENABLED` | PASS | Exit `1` — `DEMO_SEED_ENABLED=true is required to run the demonstration seed` |
| Missing `DEMO_STAFF_PASSWORD` | PASS | Exit `1` — `DEMO_STAFF_PASSWORD must be set (minimum 8 characters); no hardcoded fallback is permitted` |
| Unapproved database target (`unapproved_db`) | PASS | Exit `1` — `Refusing to run demonstration seed against unapproved database target: "unapproved_db"` |
| `NODE_ENV=production` | PASS | Rejected (`Refusing to run development demonstration seed in NODE_ENV=production`) in `auth.int.test.ts` |
| Idempotent double execution on `dineflow_m1d_verify` | PASS | Run 1 & Run 2 both succeeded; counts: `restaurants=1, roles=5, permissions=9, users=5, stations=2` |
| FK & uniqueness constraints (`users`, `staff_sessions`) | PASS | Verified via `auth.int.test.ts` (`enforces database uniqueness and foreign-key constraints on users and staff_sessions`) |
