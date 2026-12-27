# M2C-A01 Database Ownership Safety Correction Report

**Date:** 2026-12-14  
**Infrastructure Correction Commits:** `3835986` (`harness-lib.mjs`, `test-db-guard.ts`, all 6 verification runners, `harness-safety.test.mjs`), `b5f3fd7` (`run-int-tests.mjs` direct mode)  
**Verified M2C Application Baseline:** `84530d2cc0bb07c4d103078b855438cace993897`  
**Preserved Independent Probes:** `261e407` (`tests/e2e/m2c-ramanam-acceptance.spec.ts`)  
**Preserved Tags:** `m1-foundation-verified`, `m2b-verified`

---

## 1. Root Cause & Original Unsafe Path

- **Finding (`M2C-A01` — High):** `scripts/verification/verify-m2c-ramanam.mjs` (and sibling callers `verify-m2-browser.mjs`, `verify-ramanam.mjs`, `verify-m2b-upgrade.mjs`, and `verify-m1.mjs` Stages 4/5/7) created disposable databases and registered `{ container, user, dbName }` with `ResourceRegistry.registerDatabase(...)` without creating or registering a cryptographic ownership proof.
- `ResourceRegistry.cleanupAll()` in `scripts/verification/harness-lib.mjs` then executed `DROP DATABASE IF EXISTS ${db.dbName} WITH (FORCE);` based solely on the registered name, without verifying a database-resident ownership marker or matching secret.

---

## 2. Corrected Ownership Lifecycle

1. **Provisioning (`provisionOwnedDisposableDatabase` in `scripts/verification/harness-lib.mjs`):**
   - Validates `assertDisposableDatabaseTarget` (rejecting persistent `dineflow_ramanam`, `dineflow_dev`, `dineflow_test`, `dineflow_m1a`, `dineflow_m1a_spike`, system DBs, remote hosts, and mismatched ports/names).
   - Executes `CREATE DATABASE "${dbName}";` without `IF NOT EXISTS` so provisioning cannot silently adopt a pre-existing database.
   - Generates a 32-byte random hex `secret` and SHA-256 `proofHash` via `createDbOwnershipProof(runId, dbName)`.
   - Connects to `dbName` and writes `"_dineflow_verify"."_dineflow_verify_ownership"` (`run_id`, `db_name`, `proof_hash`) — using the dedicated `_dineflow_verify` schema so `public` remains empty for `prisma migrate deploy` (`P3005`-safe).
   - Verifies `current_database()` and the resident marker row via `verifyDbOwnershipMarker(...)` before registering the DB.
   - Registers `{ container, user, dbName, ownershipSecret, expectedProofHash }` with `ResourceRegistry.registerDatabase(...)` (fail-closed: missing or mismatched metadata throws immediately).
2. **Destructive Cleanup (`ResourceRegistry.cleanupAll()` in `scripts/verification/harness-lib.mjs`):**
   - Re-validates `assertDisposableDatabaseTarget` and `sha256(ownershipSecret) === expectedProofHash`.
   - Checks `pg_database` existence; if absent, records in `cleaned.absentDatabases` without dropping any other target.
   - If present, connects to `dbName`, verifies `current_database() === dbName` and matching `(run_id, db_name, proof_hash)` in `"_dineflow_verify"."_dineflow_verify_ownership"` (short-lived `psql` connection closes before drop).
   - Any missing or mismatched proof aborts deletion, logs a sanitized diagnostic (never exposing `ownershipSecret`), sets `cleanup.ok = false`, and propagates exit code `1` via `evaluateOverallStatus(...)`.
3. **Trust Boundary:** Protects against accidental misdirection, incorrect registration, and forged verification context; not intended to defend against a malicious PostgreSQL administrator with unrestricted privileges.

---

## 3. Changed Files

- `scripts/verification/harness-lib.mjs` — `FORBIDDEN_DB_NAMES` expanded (`dineflow_ramanam`, `dineflow_test`), `verifyDbOwnershipMarker`, `provisionOwnedDisposableDatabase`, fail-closed `ResourceRegistry.registerDatabase` and `ResourceRegistry.cleanupAll`.
- `apps/api/src/database/test-db-guard.ts` — Updated integration test guard query to `"_dineflow_verify"."_dineflow_verify_ownership"`.
- `scripts/verification/run-int-tests.mjs`, `verify-m1.mjs`, `verify-m2-browser.mjs`, `verify-m2b-upgrade.mjs`, `verify-ramanam.mjs`, `verify-m2c-ramanam.mjs` — Migrated all disposable DB provisioning calls to `provisionOwnedDisposableDatabase`.
- `scripts/verification/harness-safety.test.mjs` — Extended from 8 to 11 tests covering all 10 safety requirements plus a live PostgreSQL forged-context rejection probe and duplicate-adopt prevention.

---

## 4. Verification Results

| Check | Exit Code | Scope / Counts | Run ID / Evidence |
|---|---|---|---|
| `node --test scripts/verification/harness-safety.test.mjs` | `0` | `11/11` tests pass (missing metadata, missing/mismatched marker/hash/runId/dbName/`current_database()`, absent DB, persistent DB rejection, live PostgreSQL forged-context rejection probe + duplicate-adopt prevention) | Executed on `3835986` |
| `pnpm --filter @dineflow/api test` | `0` | `25/25` API unit tests (including `5/5` `test-db-guard.unit.test.ts`) | Executed on working tree prior to `3835986` |
| `pnpm typecheck` & `pnpm lint` | `0` | All 7 workspace projects & `eslint apps packages` | Executed prior to `3835986` |
| `pnpm verify:m2c:ramanam` | `0` | Ramanam ₹745.50 scenario: `3` accepted orders, `4` `QUEUED` `KitchenTask`s, `4` `BillItem`s, `1` `Bill`, `subtotal_minor=71000`, `cgst_minor=1775`, `sgst_minor=1775`, `total_minor=74550` | `20261214T062133Z-7b0b4760` |
| `pnpm test:int` | `0` | `5/5` files, `32/32` PostgreSQL integration tests | Executed on `3835986` |
| `node scripts/verification/verify-m2b-upgrade.mjs` | `0` | Historical M2A→latest upgrade & SQL constraint checks | Executed on `3835986` |
| `pnpm verify:ramanam` | `0` | `16` categories, `106` items, `20` images, browser checks | `20261214T062414Z-ca0b1abc` |
| `pnpm verify:m2:browser` | `0` | `3/3` Playwright specs (`m2a-owner-config`, `m2b-sessions-guest`, `m2c-ordering`) | `20261214T062444Z-9e155c1b` |
| `pnpm verify:m1` | `0` | Full 7-stage verification including Node `24.24.0-alpine` clean build, DB tests, Nginx HTTP/HTTPS & M1A spike | `20261214T063622Z-afbfb8d9` (on `b5f3fd7`) |

---

## 5. Resource Cleanup, Persistent DBs & Remaining Scope

- Persistent `dineflow_ramanam` (`5434`), `dineflow_dev` (`5434`), and `dineflow_test` (`5435`) were never mutated or dropped.
- All run-owned disposable databases, processes, and Nginx containers were cleaned up by `ResourceRegistry`.
- Historical evidence (`docs/milestones/*`) and migrations remain untouched.
- Independent closure and any `m2c-verified` tag remain Codex's responsibility. Additional concurrency/expiry races noted by Codex (`M2C_INDEPENDENT_VERDICT.md`) remain unchanged and not falsely claimed as independently executed.
