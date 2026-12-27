# Conditional Candidate Provenance — M3G CP20-C01

## Repository State (Read-Only Verified)
- **Path:** `F:\DineFlow`
- **Branch:** `Trupesh2`
- **HEAD:** `beb3b47b379e21687d1478543e3df8e6305237c8`
- **Tree:** `689a3a2b7f87a32e811038a1ea355d4be40ea32a`
- **Parent:** `74c0753fde932b77abf9ebde396745a9d883c6dc`
- **Tracked modified:** `0`
- **Staged:** `0`
- **Historical untracked files:** `1,118` (verified in `EVIDENCE_INTEGRITY_REVIEW.md`)
- **Author temp workspace:** `C:\Users\trupe\AppData\Local\Temp\claude\s\627585686553\scratchpad\g21` — exists, untouched, not relied on as canonical provenance.

## Candidate Patch Provenance
- **Source:** `F:\DineFlow-Review-Packages\M3G_CP20_C01_COMBINED_AUTHOR_CONDITIONAL_20261225T151608Z-claude\candidate\candidate.patch`
- **Reported Digest (LF-normalized `sha256Lf  path` sorted by code point):** `6b06b7c9ff36189e9d67662d6ceb447c3bebec8b092a5ce3bd8462050768d780`
- **Read-Only Applicability Check:** `git -C F:\DineFlow apply --check --stat candidate.patch` → **exit code `0`** (`16 files changed, 1217 insertions(+), 103 deletions(-)`).
- **Exact File Count Reconciliation (16 in patch + 1 unrun draft = 17 approved paths):**
  - Modified (`M`): `10`
    1. `apps/api/package.json` (2 script lines only: adds `http-exception.filter.test.ts` to `test`, adds `bill-history.int.test.ts` and `visit-lock.int.test.ts` to `test:int:raw`; zero dependency/version/lockfile changes)
    2. `apps/api/src/common/filters/http-exception.filter.ts`
    3. `apps/api/src/database/prisma.service.ts`
    4. `apps/api/src/modules/billing/billing.controller.ts`
    5. `apps/api/src/modules/billing/billing.service.ts`
    6. `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx`
    7. `apps/operations/src/lib/realtime.ts`
    8. `docs/blueprint/v0.2/API_CONTRACTS.md`
    9. `packages/api-client/src/client/api-client.ts`
    10. `packages/contracts/src/billing/index.ts`
  - Added (`A`): `6`
    1. `apps/api/src/common/filters/http-exception.filter.test.ts`
    2. `apps/api/src/modules/billing/tests/bill-history.int.test.ts`
    3. `apps/api/src/modules/orders/tests/visit-lock.int.test.ts`
    4. `apps/operations/src/features/cashier-billing/CashierBillingFeature.test.tsx`
    5. `apps/operations/src/lib/coalescedRefresh.test.ts`
    6. `apps/operations/src/lib/coalescedRefresh.ts`
  - Draft / Not Run / Not in Patch (`1`):
    1. `candidate/draft-not-run/billing-live.spec.ts` (intended path `tests/e2e/m3g/billing-live.spec.ts`)
- **Schema / Migrations / Dependencies / Lockfile / Pool Size:** All unchanged.

## Owner Amendments Audit (R01)
1. **Legacy `GET /billing/bills` cap `50 → 200` with `409 PAGE_RELOAD_REQUIRED`:** Verified in `billing.service.ts` (`refuseOversizedList`), `billListQuerySchema`, and `API_CONTRACTS.md`. Uses `BILL_ACTIVE_PAGE_MAX = 200` so shared-DB route-access tests with ~100 settled bills keep passing without modifying existing authorization assertions.
2. **17th path `apps/api/package.json`:** Confirmed exact 2-line script registration for the 3 new API test files; no dependency, version, or option drift.
3. **Draft `billing-live.spec.ts` Gaps Noted:** Covers `@history` (131 settled bills, keyboard Enter, 320/390/768px widths, receipt `OLD-0130`) and `@burst` (60 orders with 300ms route delay, cashier+kitchen convergence). Missing: (a) real-browser old-client `409 PAGE_RELOAD_REQUIRED` above 200 settled bills (and 200 vs 201 boundary), (b) an actual cashier payment executed during the burst (`A-5` real-browser parity). Not registered in Playwright config yet.
4. **Repeated-Payment Assertion Note:** No existing test file is modified in `candidate.patch` (`git apply --stat` confirms zero existing `.test.ts`/`.int.test.ts` edits). All new assertions live in the 3 added API test files.
