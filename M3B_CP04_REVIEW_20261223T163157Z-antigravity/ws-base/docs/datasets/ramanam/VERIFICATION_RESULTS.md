# Ramanam Integration Verification Results

## 1. Source & Dataset Integrity

- **Source File:** `Ramanam_Menu.pdf` (28 pages, SHA-256 `E7AC30E4F87CDC5FAF6BFE4FA7EF4F2438355CA79404CF5B84EA60C584061744`)
- **Imported Counts (verified on disposable DB `dineflow_verify_ramanam`):**
  - Restaurants: `1` (`ramanam` — `Ramanam — Authentic South Indian`)
  - Kitchen Stations: `4` (`Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages`)
  - Dining Areas: `2` (`Main Hall`, `Courtyard`)
  - Physical Tables: `8` (`T1`–`T8`)
  - Staff Accounts: `5` (`*@ramanam.demo`)
  - Menu Categories: `16`
  - Menu Items: `106` (`104` fixed-price `available: true` + `2` `M.R.P.` items `available: false`)
  - Modifier Groups: `9` (`25` options)
- **Seed Idempotency:** Two consecutive runs of `DINEFLOW_DATASET=ramanam pnpm --filter @dineflow/api prisma:seed` produced zero duplicate rows and preserved exact counts.

## 2. Automated Regression & Build Checks

- `pnpm typecheck`: **PASS**
- `pnpm lint`: **PASS**
- `pnpm build`: **PASS**
- `pnpm test` (`18` unit/component tests: `16` API, `1` Guest, `1` Operations): **PASS**
- `pnpm test:int` (`22` PostgreSQL integration tests: `health`, `auth`, `m2a`, `m2b` using `saffron-house-test`): **PASS**
- `pnpm verify:m1` (Run ID `20261213T145935Z-06b5db44`, including Node `24.24.0-alpine`, disposable DBs, M1A spike, and full Playwright E2E): **PASS**

## 3. Frontend & Browser Verification (Ramanam Dataset)

- **Waiter Workspace (1440px):** `RAMANAM — AUTHENTIC SOUTH INDIAN · WAITER WORKSPACE`, `T1` activated (`4 guests`, `Rahul Verma`) — [waiter-floor-1440.png](./screenshots/waiter-floor-1440.png)
- **Owner Menu Catalog (1440px):** `Ramanam — Authentic South Indian configuration (M2A)`, `106` items (`104` available, `2` sold out `M.R.P.`) — [owner-menu-1440.png](./screenshots/owner-menu-1440.png)
- **Guest QR Route (1440px & 390px):** `WELCOME TO Ramanam — Authentic South Indian`, active table banner, 16 category pills, live category filtering (`Dosa`) and search (`Masala Dosa` → `Cheese Masala Dosa`) — [guest-menu-1440.png](./screenshots/guest-menu-1440.png), [guest-menu-390.png](./screenshots/guest-menu-390.png)
- **Visual Theme Check:** Existing DineFlow tokens (`#7A2E2E`, `#C66A3D`, `#F9F5EF`, `#292521`, `#52765C`, `#F7F5F2`, Manrope, Playfair Display) and layouts remain unchanged.
