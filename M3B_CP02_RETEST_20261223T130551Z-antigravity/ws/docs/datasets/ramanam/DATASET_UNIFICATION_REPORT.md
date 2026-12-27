# Ramanam Dataset Unification & Saffron House Retirement Report

**Date:** 2026-12-14  
**Verified Application Commit:** `84530d2cc0bb07c4d103078b855438cace993897` (`84530d2`)  
**Dataset Unification Commit:** `2d1c0d3`  
**Preserved Foundation Tags:** `m1-foundation-verified`, `m2b-verified`  
**Preserved M2C Baseline:** `1b89385` (application), `55b03ea` (evidence)

---

## 1. Decision & Scope

**Ramanam — Authentic South Indian** (`slug: ramanam`, `DINEFLOW_DATASET=ramanam`, persistent demonstration DB `dineflow_ramanam` on PostgreSQL port `5434`, disposable test DBs on port `5435`) is now the **single active restaurant dataset** across all DineFlow development, demonstrations, unit/integration tests, Playwright E2E specs, verification runners, and active documentation.

Saffron House is retired as an active seed, regression fixture, or demonstration restaurant. Historical milestone records (`docs/milestones/*`), historical migrations, `Ramanam_Menu.pdf`, and persistent databases were preserved untouched.

---

## 2. Changes Implemented

### Seed & Dataset Unification (`2d1c0d3`)
- Removed `apps/api/prisma/seed-data/saffron-house/README.md` and the `apps/api/prisma/seed-data/saffron-house/` directory.
- Updated `apps/api/src/database/seed.ts`:
  - Restricted `DineFlowDataset` to `'ramanam'`.
  - Updated `resolveDatasetName()` to default to `'ramanam'` (including under `VITEST`) and throw `Unsupported DINEFLOW_DATASET` for any value other than `'ramanam'` (including `'saffron-house-test'`).
  - Removed `runSaffronHouseSeed`.

### Automated Tests & Verification Runners (`2d1c0d3`, `84530d2`)
- **Integration tests:** Migrated `auth.int.test.ts`, `m2a.int.test.ts`, `m2b.int.test.ts`, and `m2c.int.test.ts` to `@ramanam.demo` staff accounts, Ramanam stations (`Dosa`, `Beverages`), `Authentic Beverages` category, and `106`-item / `16`-category / `4`-station baselines while preserving all RBAC, F-03, concurrency, and security assertions.
- **Verification runners:** Updated `scripts/verification/run-int-tests.mjs`, `verify-m1.mjs`, `verify-m2-browser.mjs`, and `verify-m2b-upgrade.mjs` to use `DINEFLOW_DATASET=ramanam`, `@ramanam.demo` accounts, and Ramanam fixture names (`Dosa`, `Masala Dosa`).
- **Playwright E2E specs:** Migrated `auth-m1c.spec.ts`, `https-m1fc.spec.ts`, `responsive-m1d.spec.ts`, `m2a-owner-config.spec.ts`, `m2b-sessions-guest.spec.ts`, and `m2c-ordering.spec.ts` to `@ramanam.demo` accounts, `Dosa station`, `Masala Dosa`, and `Ramanam`.
- **Responsive POS fix (`84530d2`):** Added `min-w-0` and `grid-cols-1` / `minmax(0,1fr)` constraints to `apps/operations/src/layouts/WorkspaceShellFrame.tsx` and `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx` so Ramanam's 16-category horizontal bar never causes mobile horizontal overflow at `320px`.

### Active Documentation & Governance (`2d1c0d3`)
- Updated `AGENTS.md` (Rule 16) with the permanent Ramanam-only instruction.
- Updated `README.md`, `docs/README.md`, `docs/datasets/ramanam/README.md`, `docs/datasets/ramanam/DEMONSTRATION_SETUP.md`, and active `docs/planning/M2/` specifications (`M2_IMPLEMENTATION_PLAN.md`, `M2A_IMPLEMENTATION_CHECKLIST.md`, `M2_DATABASE_SPECIFICATION.md`, `M2_DOMAIN_MODEL.md`).

---

## 3. Consolidated Verification Results (against `84530d2`)

| Check / Suite | Result | Run ID / Scope |
|---|---|---|
| `pnpm typecheck` | PASS | All 7 workspace projects |
| `pnpm lint` | PASS | `eslint apps packages` |
| `pnpm build` | PASS | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` |
| `pnpm test` | PASS | 27/27 unit tests (`api`: 25, `guest`: 1, `operations`: 1) |
| `pnpm test:int` | PASS | 5/5 files, 32/32 PostgreSQL integration tests |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS | 8/8 harness safety tests |
| `pnpm verify:m2:browser` | PASS | Run `20261213T203849Z-eeab4f92` (3/3 Playwright specs) |
| `pnpm verify:ramanam` | PASS | Run `20261213T204001Z-107b1b3e` (16 categories, 106 items, 20 images, 4 stations) |
| `pnpm verify:m2c:ramanam` | PASS | Run `20261213T204120Z-d4e95d1e` (₹420/₹441 QR + ₹500/₹525 POS consolidated Bill) |
| `pnpm verify:m1` | PASS | Run `20261214T050203Z-966a7604` (Node `24.24.0` Alpine clean build, DB tests, Nginx HTTP/HTTPS & M1A spike) |

---

## 4. Final Saffron House Audit

Repository-wide `saffron` scan across tracked files outside `docs/milestones/` and `docs/evidence/` confirmed **zero active code, seed, test, script, or runtime dependencies** on Saffron House:
- `AGENTS.md`, `docs/README.md`, `docs/datasets/ramanam/README.md`, `docs/planning/M2/M2_IMPLEMENTATION_PLAN.md`: only retirement/governance statements.
- `apps/api/src/modules/restaurant/tests/m2a.int.test.ts`: negative assertion confirming `DINEFLOW_DATASET='saffron-house-test'` throws `Unsupported DINEFLOW_DATASET`.
- `apps/api/prisma/seed-data/ramanam/menu-items.json` (line 1541): legitimate `"Saffron Infusion"` dish description in the source Ramanam menu.
- `docs/design/experience-design/`, `docs/design/frontend-handoff/`, `docs/datasets/ramanam/RAMANAM_FINAL_ACCEPTANCE.md`, `VERIFICATION_RESULTS.md`: immutable historical records.
