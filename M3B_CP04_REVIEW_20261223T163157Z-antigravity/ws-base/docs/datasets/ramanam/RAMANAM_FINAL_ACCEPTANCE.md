# Ramanam — Final Integration & Acceptance Report

## 1. Source PDF Checksum
- **File:** `Ramanam_Menu.pdf` (28 pages, retained untracked at workspace root per repository packaging rules)
- **SHA-256:** `E7AC30E4F87CDC5FAF6BFE4FA7EF4F2438355CA79404CF5B84EA60C584061744`

## 2. Corrected Dataset Counts
- **Categories:** `16` (exact PDF order)
- **Menu Entries:** `106` (`104` `FIXED` + `2` `PRICE_REQUIRED` `M.R.P.` items)
- **Variants:** `0`
- **Modifier Groups:** `9` (`25` selectable options)
- **Verified Dish Photos:** `20` optimized local JPEG assets (`apps/guest/public/images/ramanam/*.jpg`)
- **Demonstration Operations Config:** `4` kitchen stations (`Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages`), `2` dining areas (`Main Hall`, `Courtyard`), `8` tables (`T1`–`T8`), `5` staff accounts (`*@ramanam.demo`), `4` station assignments for `kitchen@ramanam.demo`.

## 3. Complete Source Reconciliation Result
- All 16 categories and 106 menu entries across pages 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, and 26 match `Ramanam_Menu.pdf` (see [SOURCE_RECONCILIATION.md](./SOURCE_RECONCILIATION.md)).
- Default guest and admin menu queries order by `category.sortOrder ASC, item.sortOrder ASC, item.name ASC`, preserving original PDF ordering.

## 4. MRP Pricing Solution
- Added additive migration `20261213153000_m2a_ramanam_pricing_tagline_order` introducing `MenuItemPricingStatus` (`FIXED` | `PRICE_REQUIRED`), `source_price_type`, `sort_order`, `external_key`, and PostgreSQL `CHECK ("pricing_status" <> 'PRICE_REQUIRED' OR "available" = false)`.
- `Aerated Soft Drinks` and `Bottled Water` are imported as `PRICE_REQUIRED` (`available: false`, `sourcePriceType: "MRP"`).
- `MenuService.toggleAvailability` and `MenuService.updateItem` reject enabling a `PRICE_REQUIRED` item (`422 PRICE_CONFIGURATION_REQUIRED`) until an authorized owner (`admin:manage`) configures a positive selling price.
- Guest UI displays `MRP` and `Ask staff for price` (never `₹0`, never `Sold out`). Owner UI distinguishes `Price required` from `Sold out` and provides `Configure selling price (₹)` + `Save price & enable`.

## 5. Restaurant Identity Correction
- Added `Restaurant.tagline` (`Authentic South Indian`) and kept `Restaurant.name` (`Ramanam`) separate across `RestaurantConfigDto`, `StaffIdentityDto`, `PublicTableResolutionDto`, `PublicMenuResponseDto`, `WorkspaceShellFrame`, `GuestTablePage`, and `document.title`.

## 6. Safe Default Demonstration Setup
- Created and seeded dedicated persistent development database `dineflow_ramanam` (`127.0.0.1:5434`), preserving `dineflow_dev` (`Saffron House`) untouched.
- `.env.example` defaults to `dineflow_ramanam` and `DINEFLOW_DATASET=ramanam`.
- `DINEFLOW_DATASET` validates explicitly (`ramanam` | `saffron-house-test`) and throws on unknown values.

## 7. Remaining Internal Saffron House References
- `apps/api/src/database/seed.ts` (`runSaffronHouseSeed` for `DINEFLOW_DATASET=saffron-house-test`), `apps/api/prisma/seed-data/saffron-house/README.md`, `scripts/verification/verify-m1.mjs`, and existing M1/M2A/M2B test suites (`auth.int.test.ts`, `m2a.int.test.ts`, `m2b.int.test.ts`, `tests/e2e/*.spec.ts`) retain Saffron House strictly as deterministic regression fixtures.
- Historical milestone reports under `docs/milestones/` remain preserved.

## 8. Source-Derived Information vs Demonstration Settings
- Menu names, categories, prices, descriptions, dietary indicators (`Veg`, `Jain`, `Spicy`, `Chef Special`), and modifier options are source-derived from `Ramanam_Menu.pdf`.
- Kitchen stations, dining areas, tables, QR identifiers, staff accounts, and G04 demonstration tax (`250 bps` CGST + `250 bps` SGST) are DineFlow demonstration settings. No official partnership with Ramanam is claimed.

## 9. Image Mapping & Unresolved Assets
- `20` exact caption-to-dish photos extracted from pages 3, 5, 9, 13, 17, 21, and 25 into `apps/guest/public/images/ramanam/` and cataloged in `apps/api/prisma/seed-data/ramanam/image-manifest.json`.
- Excluded 2 non-matching captions: `MIX VEGETABLE UTHAPPA` (p.17, no exact matching dish name in p.18 Uthappa) and `COCONUT PAAN` (p.21, photograph-only caption absent from priced menu).

## 10. Exact Frontend Changes
- [GuestTablePage.tsx](../../../apps/guest/src/features/guest-access/pages/GuestTablePage.tsx): Separate `Ramanam` + `Authentic South Indian` header, responsive desktop category rail + 2-column grid, mobile horizontal scrollable category pills, PDF-ordered category sections, `MRP` / `Ask staff for price` display, lazy-loaded photos, and plain-language browse-only banner.
- [MenuCatalogPanel.tsx](../../../apps/operations/src/features/owner-config/MenuCatalogPanel.tsx): 4 summary cards (`Menu items`, `Available`, `Sold out`, `Price required`), category filter dropdown, `Price required` filter pill, bounded scrollable table + sticky Item Editor, and `Configure selling price (₹)` workflow.
- [WorkspaceShellFrame.tsx](../../../apps/operations/src/layouts/WorkspaceShellFrame.tsx), [OwnerWorkspace.tsx](../../../apps/operations/src/workspaces/owner/OwnerWorkspace.tsx), [WaiterWorkspace.tsx](../../../apps/operations/src/workspaces/waiter/WaiterWorkspace.tsx), [KitchenWorkspace.tsx](../../../apps/operations/src/workspaces/kitchen/KitchenWorkspace.tsx), [CashierWorkspace.tsx](../../../apps/operations/src/workspaces/cashier/CashierWorkspace.tsx), `apps/guest/index.html`, `apps/operations/index.html`: Tagline rendering, dynamic `document.title`, and removal of developer milestone labels from user-facing subtitles.
- Preserved all existing DineFlow `--df-*` design tokens (`#7A2E2E`, `#C66A3D`, `#F9F5EF`, `#292521`, `#52765C`, `#F7F5F2`, Manrope, Playfair Display).

## 11. Verification Commands & Results
- `pnpm typecheck`: **PASS**
- `pnpm lint`: **PASS**
- `pnpm build`: **PASS**
- `pnpm test`: **PASS** (`18` unit/component tests)
- `pnpm test:int`: **PASS** (`24` PostgreSQL integration tests, including `PRICE_REQUIRED` and Ramanam seed idempotency)
- `pnpm verify:ramanam`: **PASS** (`16` categories, `106` items, `104` fixed, `2` `PRICE_REQUIRED`, `20` images, `4` kitchen assignments, all browser assertions & 9 screenshots)
- `pnpm verify:m1`: **PASS** (Run ID `20261213T153504Z-402b65c5`, including Node `24.24.0-alpine`, disposable DBs, M1A spike, and Playwright E2E)
- Remote CI: **NOT RUN** (local-only verification)

## 12. Resource Cleanup Confirmation
- All disposable verification databases (`dineflow_verify_ram_*`, `dineflow_verify_s4_*`, `dineflow_verify_s5_*`, `dineflow_verify_m1a_*`) and spawned dev/API processes were cleaned up after verification.

## 13. Remaining Limitations
- Ordering (`M2C`), kitchen KDS (`M2D`), and billing/settlement (`M2E`) remain intentionally deferred to their respective milestones.
- Remote CI was not executed; `Ramanam_Menu.pdf` remains untracked locally.

## 14. Final Verdict
**RAMANAM FINAL INTEGRATION PASS — Real restaurant dataset and identity fully integrated. DineFlow design, architecture and existing functionality preserved.**
