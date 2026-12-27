# Regression Results and Execution Ledger

The first table below is the historical pre-correction execution ledger for checkpoint `52ef7b1b0fe79c126cbc661960428954a261c841`; its F01 reproduction is retained as the original failure record. The final correction was committed as `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb` and all required commands were freshly rerun against that exact committed checkpoint. No GitHub-hosted CI dependency was used.

## Final M2E-F01 acceptance run

| Verification | Result | Run/evidence and material details |
|---|---|---|
| `pnpm typecheck` | PASS | Exit 0 at `cd5ba1a`; all workspace packages typechecked. |
| `pnpm lint` | PASS | Fresh invocation exit 0; host and Node 24.24.0 harness lint stages also passed. |
| `pnpm build` | PASS | Exit 0; existing Vite advisory notes the operations bundle exceeds 500 kB. |
| `pnpm test` | PASS | API 30 + guest 1 + operations 1 = 32 tests. |
| `pnpm test:dev-config` | PASS | 7/7. |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS | 11/11, including live PostgreSQL forged-context and duplicate-adopt rejection. |
| `pnpm test:int` | PASS | `dineflow_verify_int_20261215t185555z_ecfed272`; 7 files, 41 tests, no skips. Database absent in post-run SQL inventory. |
| `pnpm verify:m2d:ramanam` | PASS | `20261215T185733Z-abc91eb8`; Ramanam connected operations lifecycle and DB proof; cleanup `ok:true`. |
| `pnpm verify:m2e:ramanam` | PASS | `20261215T185812Z-c1c478a9`; 3 settlements, revisions, effective payments, receipts and 7 viewport checks; cleanup `ok:true`. |
| `pnpm verify:m1` | PASS | `20261215T185859Z-1a52c3fb`; host Node 24.13.1 and clean patched Node 24.24.0; all harness stages PASS. HTTP browser 3/3, HTTPS 1/1, M1A realtime Socket.IO/reload/reconnect 1/1; integration 41/41; cleanup `ok:true`. |

The committed evidence bundle, copied from the unique runner outputs without altering their originals, is [here](evidence/final-20261215T185859Z-1a52c3fb/). The full `verify:m1` log and manifest include M1A test reporting, patched-runtime execution, browser run details and cleanup results. A read-only post-run inventory found none of the exact run-owned databases, the M1 verification network or the M2D/M2E Nginx containers. The three pre-existing PostgreSQL service containers remained running.

The initial host `pnpm lint` shell session stopped yielding output; it was ended, and the clean rerun completed with exit 0. The committed `verify:m1` independently reran lint on both host Node and patched Node 24.24.0 and passed. No application failure was observed.

| Verification | Result | Run/evidence and material details |
|---|---|---|
| `pnpm typecheck` | PASS | Exit 0 |
| `pnpm lint` | PASS | Exit 0 |
| `pnpm build` | PASS | Exit 0; existing Vite warning notes operations bundle exceeds 500 kB. |
| `pnpm test` | PASS | API 30 + guest 1 + operations 1 = 32 passing tests. |
| `pnpm test:dev-config` | PASS | 7/7. |
| `node --test scripts/verification/harness-safety.test.mjs` (initial sandbox run) | ACCESS LIMITED; corrected rerun PASS | Initial run: 10/11, live Docker case denied by sandbox before a DB was created. With authorized local Docker access: 11/11, including live PostgreSQL forged-context/duplicate-adopt safety probe. |
| `pnpm test:int` | PASS twice | `dineflow_verify_int_20261215t104120z_67839571` and `dineflow_verify_int_20261215t104254z_187d0506`; each 40/40 tests, 7 files, no skips; each run-owned DB absent afterward. |
| `pnpm verify:ramanam` | PASS | `20261215T110401Z-e04c9cda`; Ramanam catalog/staff/table counts and browser identity checks passed; cleanup passed. |
| `node scripts/verification/verify-m2b-upgrade.mjs` | PASS | Disposable DB `dineflow_verify_upg_20261215t110503z_375caddd`; populated upgrade, constraints and historical migration checksums passed; disposable DB absent afterward. |
| `pnpm verify:m2c:ramanam` | PASS | `20261215T110524Z-845d431b`; 3 orders, 4 queued tasks, 4 bill items; subtotal ₹710, total ₹745.50; cleanup passed. |
| `pnpm verify:m2:browser` | PASS | `20261215T110622Z-972af173`; 4/4 browser tests; cleanup passed. |
| `pnpm verify:m2d:ramanam` | PASS | `20261215T110726Z-706450a6`; bill totals ₹745.50/₹178.50, water request completion and two BILL requests; cleanup passed. |
| `pnpm verify:r03:owner-responsive` | PASS | `20261215T110821Z-056a502e`; evidence at `docs/milestones/R03_INTEGRATED_REVIEW/evidence/owner-responsive-after-20261215T110821Z-056a502e/`; original R03 evidence folders retained. |
| `pnpm verify:m2e:ramanam` | PASS, twice | `20261215T105826Z-fba31bf9`: three settlement flows and browser assertions passed. `20261215T113830Z-0b38f8fd`: unchanged full runner passed again to capture row-level persisted T1–T3 identity/amount evidence through separate read-only SQL while the runner-owned database was live. Three distinct visits/bills/revisions/payments/receipts; ₹1,102.50 aggregate. Both manifests report cleanup success; the second DB/container were also absent in a separate post-run inventory. |
| `pnpm verify:m1` | PASS | `20261215T110929Z-815f36c0`; host Node 24.13.1 and patched Node 24.24.0, all 6 documented stages PASS including HTTP/HTTPS and M1A realtime browser; manifest cleanup `ok:true`. |
| Zero-total guest BILL-route probe | **FAIL — reproduced acceptance defect** | `20261215T105741Z-c56ccb9a`; actual guest BILL request 201/OPEN, session becomes CLOSING at zero, subsequent cashier request 409. Run-owned process/database cleaned; exact evidence and hashes in `evidence/README.md`. |

### Probe and access failures preserved

- An earlier probe attempt `20261215T105625Z-185bbd94` stopped before reaching the target behavior because the probe incorrectly expected `qrIdentifier` in a staff-floor response; it sent an undefined identifier and received menu 404. This was a probe setup error, not an application result. The run-owned DB/process were cleaned. The probe was corrected to use read-only SQL against its own disposable DB, then the successful reproduction above completed.
- The first safety-suite invocation lacked Docker API permission and failed only its live Docker test before creating a disposable DB. The authorized rerun passed 11/11. Both outcomes are retained here to make the execution history auditable.
- A supplemental observer attempt under the default sandbox was denied access to the Docker pipe before it could query a database. It was stopped without creating resources. The unchanged runner and read-only snapshot were then executed with the previously authorized Docker access; both completed successfully.

### Cleanup inventory

The successful M1/M2 run manifests and post-run DB inventory show no newly owned verification databases or transient verification containers/networks left behind. The supplemental M2E run `20261215T113830Z-0b38f8fd` removed its run-owned Nginx container and database, and separate inventory confirmed both absent. Persistent `dineflow_dev`, `dineflow_ramanam`, pre-existing `dineflow_test`/M1A service databases, and older explicitly pre-existing disposable DBs were preserved. The M1 run removed its 13 owned processes, verification network, and four run-owned databases; its manifest has `cleanup.ok=true` and no errors. Historical screenshots, migrations, local tags and user assets were not deleted or rewritten.

### Commit-reference reconciliation

The run tested application/test checkpoint `52ef7b1b0fe79c126cbc661960428954a261c841`. Current HEAD `691bd8a204c78639d202a7d858a0984bbf242088` adds M2E correction documentation only. Nearby sibling refs `37b02fe5…` and `fbb227703…` have small test-tree differences from `52ef7b1`; they are not interchangeable evidence. This report does not rewrite those historical claims. Existing verified tags were preserved unchanged; no M2E tag was created because the verdict is conditional.
