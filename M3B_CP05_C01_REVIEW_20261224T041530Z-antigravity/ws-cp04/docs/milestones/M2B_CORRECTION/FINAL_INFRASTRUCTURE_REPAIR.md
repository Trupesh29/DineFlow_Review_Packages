# M2B Final Verification Infrastructure Repair

## 1. Initial & Target Commits
- **Initial HEAD:** `ff6c7ea` (auditing `d48272486feca9d953ad7463fd8b61265147824b`)
- **Application Repair Commit:** `4814721a135a618fd0ff2e1e2066804fd9c5f3fc`

## 2. F-B01 — Genuine Database Ownership Enforcement
- **Mechanism:** [harness-lib.mjs](../../../scripts/verification/harness-lib.mjs) adds `createDbOwnershipProof(runId, dbName)` (32-byte CSPRNG `secret` + SHA-256 `proofHash`) and `writeDbOwnershipMarker(...)`, which creates `"_dineflow_verify_ownership"` inside the newly provisioned disposable database at provisioning time.
- **Guard:** [test-db-guard.ts](../../../apps/api/src/database/test-db-guard.ts) (`validateIntegrationDbTarget`, `assertSafeIntegrationTestDatabase`) and [run-int-tests.mjs](../../../scripts/verification/run-int-tests.mjs) verify `TEST_DATABASE_URL` (localhost:5435, non-persistent), `DINEFLOW_VERIFY_RUN_ID`, `DINEFLOW_VERIFY_OWNED_DB`, `DINEFLOW_VERIFY_OWNERSHIP_SECRET`, `current_database()`, and the DB-resident `_dineflow_verify_ownership` row (`run_id`, `db_name`, `proof_hash == sha256(secret)`). Ownership secrets are never written to logs, manifests, or screenshots.
- **Trust Assumptions:** Prevents unauthorized or accidentally misdirected test mutations (including fabricated env-only contexts); does not claim protection against a malicious administrator with unrestricted PostgreSQL and filesystem access.
- **Forged-Context Rejection:** Verified against disposable `dineflow_verify_forged_20990101` with fabricated `DINEFLOW_VERIFY_RUN_ID`, `DINEFLOW_VERIFY_OWNED_DB`, `DINEFLOW_VERIFY_OWNERSHIP_SECRET`, and `TEST_DATABASE_URL`: `run-int-tests.mjs` rejected with **exit 1** before launching Vitest; [test-db-guard.unit.test.ts](../../../apps/api/src/database/test-db-guard.unit.test.ts) verified missing marker and mismatched `proof_hash` rejections.

## 3. F-B04 — Stage 7 M1A Post-Browser `fetch failed` Root Cause & Fix
- **Root Cause:** `waitForHttp` opened an HTTP keep-alive connection in Node `undici`'s global pool to `m1aApi1` (`127.0.0.1:3000`). Blocking `execSync('pnpm exec playwright test ...')` took longer than Express's 5-second `keepAliveTimeout`, causing `m1aApi1` to close the idle socket. The immediate post-browser `fetch('http://127.0.0.1:3000/api/v1/test-records')` reused the half-closed socket (`UND_ERR_SOCKET`).
- **Fix:** Added `fetchJsonWithCheck(url, childProc, label)` and `headers: { connection: 'close' }` in [verify-m1.mjs](../../../scripts/verification/verify-m1.mjs) with explicit `childProc.exitCode` liveness checks, `AbortSignal.timeout(5000)`, sanitized `err.cause` diagnostics, and up to 2 bounded retries strictly for transient socket errors (`UND_ERR_SOCKET`, `ECONNRESET`, `EPIPE`).

## 4. F-B05 — Ramanam Cleanup & Unique Evidence Isolation
- **Fix:** Updated [verify-ramanam.mjs](../../../scripts/verification/verify-ramanam.mjs) to write logs, manifests, and screenshots exclusively into unique per-run directories (`docs/evidence/verification-runs/RAMANAM/<run-id>/`), kill spawned process trees, call `ResourceRegistry.cleanupAll()`, evaluate `evaluateOverallStatus({ stageError, cleanupResult })`, and exit `1` if verification or cleanup fails.
- **Doc & Runner Alignment:** Corrected [VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md) to reflect `verify:m1` scope (M1 + HTTPS + M1A) and added permanent M2A/M2B browser runner [verify-m2-browser.mjs](../../../scripts/verification/verify-m2-browser.mjs) (`pnpm verify:m2:browser`).

## 5. Executed Verification Results
| Command | Result | Run ID / Counts |
| --- | --- | --- |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | **PASS** (exit 0) | All workspace packages & apps |
| `pnpm test` | **PASS** (exit 0) | `23/23` unit/component tests (`21` API incl. `5` `test-db-guard` tests, `1` Guest, `1` Operations) |
| `node --test scripts/verification/harness-safety.test.mjs` | **PASS** (exit 0) | `8/8` harness & cleanup-failure safety tests |
| Forged DB context test (`dineflow_verify_forged_20990101`) | **PASS** (exit 1 as expected) | Rejected before test execution |
| `pnpm test:int` (standalone disposable DB) | **PASS** (exit 0) | `27/27` tests on `dineflow_verify_int_20261213t171942z_c6bd361c` (cleaned up) |
| `pnpm verify:m2:browser` | **PASS** (exit 0) | `2/2` (`m2a-owner-config.spec.ts`, `m2b-sessions-guest.spec.ts`), `20261213T172038Z-1fcf0481` (cleaned up) |
| `pnpm verify:ramanam` (Run 1 & Run 2) | **PASS** (exit 0 x2) | `20261213T172112Z-7852a830` & `20261213T172141Z-13528489`; historical screenshots checksum-unchanged |
| `pnpm verify:m1 --stage 7` (Run 1 & Run 2) | **PASS** (exit 0 x2) | `20261213T172212Z-2886cbef` & `20261213T172255Z-5d88ce26` (6.3s Playwright > 5s timeout) |
| Complete `pnpm verify:m1` | **PASS** (exit 0) | `20261213T172437Z-e7836f8a` (Stages 1, 2 Node 24.24.0, 3 `STAGE3_DB`, 4, 5, 7 `9.9s` Playwright) |
| Remote CI | **NOT RUN** | Local verification only |

## 6. Resource Cleanup & Historical Preservation
- Zero new disposable databases or verification containers remained after `verify:m1`, `verify:m2:browser`, `test:int`, and `verify:ramanam` runs.
- Persistent `dineflow_dev`, `dineflow_ramanam`, `dineflow_test`, and two pre-existing `dineflow_verify_ram_*` databases (`20261213t153346z_74068f49`, `20261213t160546z_13bc1895`) were left untouched.
- Historical screenshot SHA-256 checksums under `docs/datasets/ramanam/screenshots/` were verified identical before and after both `verify:ramanam` runs.

## 7. Remaining Limitations
- Connected Socket.IO gateway delivery/revocation and remaining guest credential edge cases tied to first-order submission remain deferred to `M2C`/`M2D`+ integration gates.
- Remote CI was not run.
