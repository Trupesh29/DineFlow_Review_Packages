# DineFlow — Focused M2A Independent Acceptance Report

**Audited Commits:** `6774986` (`R01`–`R06` refinements) & `798be45` (`M2A` implementation)  
**Preserved M1 Baseline:** `m1-foundation-verified` (`6fea9d5e71eb1c3b348e765544a32836a7f35d9e`)  
**Verdict:** **M2A VERIFIED — READY FOR M2B**

---

## 1. Actual Commands & Results

| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| Historical M1 Migrations | `git diff m1-foundation-verified -- apps/api/prisma/migrations/20261212183405_* 20261212184924_*` | **PASS** | Zero diff; M1 migrations untouched |
| DB Integrity, F-03 & Seed Audit | `m2a-audit-db-seed.mjs` (3 disposable DBs on `5435`) | **PASS** | Fresh migration, M1→M2A upgrade, cross-restaurant abort, 7 SQL constraint rejections, double-seed idempotency |
| API, Discovery & Bounds Audit | `m2a-audit-api.mjs` (disposable DB on `5435`) | **PASS** | `29/29` routes valid default-deny metadata, RBAC, validation bounds, `409` stale version, audit redaction |
| Clean-DB Browser E2E | `playwright test tests/e2e/m2a-owner-config.spec.ts --workers=1` | **PASS** (`1/1`) | Fresh disposable DB + Nginx `:8080`, fresh screenshots captured at `1440×900` & `390×844` |
| Full M1 Regression (incl. Node 24.24.0) | `pnpm verify:m1` | **PASS** | Run `20261213T124517Z-fe69a535` (`8m52s`): Stage 2 (`node:24.24.0-alpine`), Stage 3–5, Stage 7 M1A (`100%` pass) |
| Remote CI | — | **NOT RUN** | Local acceptance only |

---

## 2. Database & F-03 Findings

- **Fresh & Upgrade Migrations:** `20261213121000_m2a_restaurant_menu_tables_f03` applied cleanly to a fresh DB and upgraded a populated M1 DB while preserving existing valid `kitchen_staff_assignments` (`u1:s1:r1`).
- **Cross-Restaurant Legacy Abort:** When a cross-restaurant row was seeded in M1 `kitchen_staff_assignments` before upgrade, the migration aborted safely (`F-03 migration aborted`).
- **Direct SQL Constraints Verified (`7/7` Rejected):**
  1. `F-03` cross-restaurant insert on `kitchen_staff_assignments`.
  2. Cross-restaurant `area_id` on `restaurant_tables`.
  3. Cross-restaurant `category_id` on `menu_items`.
  4. Cross-restaurant `station_id` on `menu_items`.
  5. `capacity = 0` on `restaurant_tables`.
  6. `base_price_minor = -1` on `menu_items`.
  7. `min_select > max_select` on `modifier_groups`.

---

## 3. Seed Idempotency & Duplicate Investigation

- **Root Cause of Prior Screenshot Duplicates:** On a clean disposable DB, `runDemoSeed` produced exact counts (`2` areas, `8` tables, `3` stations, `10` menu items, `5` users, `1` assignment), and a second `runDemoSeed` produced identical counts with **zero** duplicates. Manual price edits (`₹280` → `₹315`), rotated QR identifiers (`tbl_custom_rotated_01`), custom areas (`VIP Lounge`), and existing `Argon2id` password hashes were all preserved across a third seed run.
- **Why `dineflow_test` Had Extra Rows:** Read-only inspection of `dineflow_test` confirmed `Butter Naan (2)`, `Fresh Lime Soda (2)`, `Sweet Lassi (2)`, and `Patio-4913` / `Patio-6543` / `Patio-9302` accumulated from repeated non-disposable test/E2E runs against `dineflow_test` (and `menu_items` currently has no unique constraint on `(restaurant_id, category_id, name)`). This is not a `seed.ts` defect.

---

## 4. API, Security & Browser Findings

- **Default-Deny Controller Discovery:** All `29` mapped HTTP endpoints across `AppModule` carry valid, non-conflicting authorization decorators.
- **RBAC & Validation:** Waiter denied `/admin/config` (`403`); Kitchen denied dish price edits (`403`); non-kitchen user rejected for station assignment (`400`); invalid tax bps, zero capacity, negative money string, and invalid modifier bounds all rejected (`400`); stale `expectedVersion` rejected (`409`); `AuditLog` entries contain zero secret hashes.
- **Clean-DB Browser & Visual Check (`screenshots/`):**
  - `m2a-owner-tables-1440.png`: Clean `8` tables across `Main Hall` & `Courtyard`, aligned with `E13-tables-admin`.
  - `m2a-owner-menu-1440.png`: Clean `10` distinct dishes (`10` Available, `0` Sold out), aligned with `E12-menu-admin`.
  - `m2a-owner-stations-1440.png`: `3` stations & `F-03` kitchen staff assignment, aligned with `E14`/`E15`.
  - `m2a-owner-tables-390.png`: Functional at `390×844` with zero horizontal overflow.

---

## 5. Material Defects vs. Optional Improvements

- **Material Defects:** None.
- **Optional Non-Blocking Improvements (for future polish):**
  1. On `390px` mobile, a 5-character table number (`P7189`) in `TablesAndAreasPanel.tsx` causes the `AVAILABLE` pill to slightly touch/overflow the right card edge (`T1`–`T8` fit cleanly; adding `flex-wrap` resolves it).
  2. `MenuItem` could add an optional uniqueness constraint on `(restaurant_id, category_id, name)` if duplicate dish names within a category are undesired.
  3. `m2a-owner-config.spec.ts` can be expanded in `M2G` to also exercise `SettingsAndAuditPanel` tax updates and variant/modifier UI creation in-browser (both are already verified at the API integration level).

---

## 6. M2B+ Planning Consistency Items (Recorded for Next Prompt)

1. Measure the **8-hour** `APPROVED` guest credential lifetime from **approval** (`now + 8h`), not `min(session.openedAt + 8h, now + 8h)` as currently written in `M2_STATE_MACHINES.md`.
2. Ordinary first-browser approval must **never** revoke an already `APPROVED` browser; device replacement requires explicit staff authorization.
3. Enforce at most **one** valid pending promotion per visit.
4. Lost `Set-Cookie` response recovery must be securely browser-bound (no raw token storage in `IdempotencyRecord`, no unauthorized recovery).
5. No production test-only guest authorization bypass.
6. Align updated API paths (`POST /guest/orders/initial`, `POST /guest/orders`, `POST /guest/orders/:id/withdraw`) across `M2_API_CONTRACTS.md`, `M2_PERMISSION_MATRIX.md`, and `M2_STATE_MACHINES.md`.
7. Introduce minimum `ExceptionRecord` persistence **before** dependent `M2D` (blocked preparation reporting) and `M2E` (payment uncertainty) functionality, rather than deferring the table to `M2F`.

---

## 7. Resource Cleanup Confirmation

- All temporary audit databases (`dineflow_verify_m2a_*`) and Nginx containers were dropped/removed.
- `pnpm verify:m1` (`20261213T124517Z-fe69a535`) cleaned up all run-owned disposable DBs and containers.
- `dineflow_dev` (`5434`) was not mutated during the audit.
