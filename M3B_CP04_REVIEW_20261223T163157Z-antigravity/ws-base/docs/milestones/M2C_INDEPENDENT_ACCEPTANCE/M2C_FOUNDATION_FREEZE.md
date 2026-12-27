# M2C foundation freeze — independent closure

**Verdict: M2C VERIFIED AND FROZEN — M2C-A01 closed. Database ownership safety, Ramanam ordering, guest authorization, staff POS, queued kitchen tasks and ₹745.50 consolidated draft billing independently accepted. READY FOR M2D.**

**Accepted business application baseline:** `84530d2cc0bb07c4d103078b855438cace993897`

**Accepted source and test checkpoint, including infrastructure correction:** `b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c`

**Infrastructure correction commits:** `3835986`, `b5f3fd7`

**Prior independent M2C probe commit:** `261e407`

**Correction evidence commit reviewed:** `bfcf848`
**Independent verification date:** 14 December 2026. **Remote CI:** NOT RUN.

## Independent closure checks

| Check | Observed result |
| --- | --- |
| `node --test scripts/verification/harness-safety.test.mjs` | Exit 0; 11/11 passed, 0 skipped. The live PostgreSQL probe attempted forged cleanup, confirmed the database survived, then used its genuine run proof to remove it. Duplicate database adoption was rejected. |
| `pnpm verify:m2c:ramanam` | Exit 0; one Playwright scenario passed on run `20261214T065609Z-c81ad854`. Persisted proof: 3 accepted orders, 4 queued KitchenTasks, 4 BillItems, 1 Bill, subtotal `71000`, CGST `1775`, SGST `1775`, total `74550` paise. The approved guest additional Thatte Idli, mobile POS viewport and real price-conflict assertions from `261e407` remained active. |
| Run cleanup | The final manifest reports `cleanup.ok=true` and removal of its two processes, Nginx container and `dineflow_verify_m2cr_20261214t065609z_c81ad854` database. A subsequent read-only inventory found no run resource. |

The ownership lifecycle in `scripts/verification/harness-lib.mjs` creates a new database without `IF NOT EXISTS`, generates a 32-byte random secret, stores only its SHA-256 hash in `"_dineflow_verify"."_dineflow_verify_ownership"`, verifies `current_database()`, run ID, database name and hash, then registers the database. At cleanup it repeats target and resident-marker verification before `DROP DATABASE`. Missing or mismatched proof leaves the database undeleted and makes cleanup fail. An already-absent database is reported without a drop. The active runners (`verify-m2c-ramanam`, `verify-m2-browser`, `verify-m2b-upgrade`, `verify-ramanam`, `run-int-tests`, `verify-m1`) call this shared provisioning path. The integration guard and direct integration runner query the same qualified marker. The dedicated schema leaves `public` empty for Prisma migrations. A provisioning failure before verified registration can leave an orphan disposable database for manual review; it is not silently adopted or falsely reported as removed. No ownership secret was found in the checked M2C run's JSON/text evidence.

Pre- and post-run inventories contained the same pre-existing resources, including `dineflow_verify_ram_20261213t153346z_74068f49` and `dineflow_verify_ram_20261213t160546z_13bc1895`. Persistent `dineflow_ramanam`, `dineflow_dev` and `dineflow_test` were not targeted. Historical migrations and screenshots were unchanged. Ramanam — Authentic South Indian remains the only active dataset; Saffron House remains retired. The M1 and M2B verified tags remain intact.

## Reviewed regression evidence and limits

The correction runs report PASS with cleanup `ok=true`: M2C `20261214T062133Z-7b0b4760`, Ramanam `20261214T062414Z-ca0b1abc`, M2 browser `20261214T062444Z-9e155c1b`, and full M1 `20261214T063622Z-afbfb8d9`. The M1 manifest identifies source `b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c`, Node `24.24.0-alpine`, and all stages PASS. The correction report also records 25/25 API unit tests, 32/32 PostgreSQL integration tests and a populated upgrade PASS; these were reviewed, not independently rerun for this focused closure. No business application source changed after `84530d2`, and no source changed after `b5f3fd7`.

The previous [independent verdict](M2C_INDEPENDENT_VERDICT.md) did not independently execute every acceptance-versus-price, availability or credential-replacement race, nor every competing or expired promotion-grant case. These remain explicit coverage items for the full M2H independent acceptance gate in `docs/planning/M2/M2_IMPLEMENTATION_PLAN.md` and `docs/planning/M2/M2_ACCEPTANCE_TESTS.md`; this freeze does not claim those runs. Connected Socket.IO delivery and connected-socket revocation remain M2D+ acceptance requirements. No material defect was demonstrated in the focused closure.
