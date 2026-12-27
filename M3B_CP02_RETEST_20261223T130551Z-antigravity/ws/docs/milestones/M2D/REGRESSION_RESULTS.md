# M2D — Regression & End-to-End Verification Results

## 1. Authoritative Verification Runs

All verification commands below were executed against disposable, ownership-verified PostgreSQL databases (`127.0.0.1:5435`, or `127.0.0.1:5433` for M1A) without mutating `dineflow_ramanam`, `dineflow_dev`, or `dineflow_test`.

| Suite / Command | Commit SHA | Run ID / Evidence | Result | Key Counts / Proof |
|---|---|---|---|---|
| `pnpm verify:m1` | `35cb72c` | `20261214T091149Z-7f34cc6f` (`docs/evidence/verification-runs/M1/20261214T091149Z-7f34cc6f/`) | **PASS** | Node `24.24.0-alpine` clean frozen install/build, `typecheck`, `lint`, `build`, `pnpm test` (`27/27`), `pnpm test:int` (`35/35`), Nginx HTTP/HTTPS + Playwright (`3/3`), M1A (`4/4` unit, `3/3` int, `1/1` E2E) |
| `pnpm verify:m2d:ramanam` | `a51f16d` | `20261214T085800Z-6c56759c` (`docs/evidence/verification-runs/M2D_RAMANAM/20261214T085800Z-6c56759c/`) | **PASS** | `orders: 3, tasks_ready_served: 4, ready_unserved: 0, bill_items: 4, bills: 1, bill_status: "DRAFT", subtotal_minor: "71000", cgst_minor: "1775", sgst_minor: "1775", total_minor: "74550", session_status: "CLOSING", water_completed: 1, bill_open: 1` |
| `pnpm verify:m2c:ramanam` | `a51f16d` | `20261214T085622Z-c5604138` (`docs/evidence/verification-runs/M2C_RAMANAM/20261214T085622Z-c5604138/`) | **PASS** | `orders: 3, tasks_queued: 4, bill_items: 4, bills: 1, subtotal_minor: "71000", cgst_minor: "1775", sgst_minor: "1775", total_minor: "74550"` |
| `pnpm verify:m2:browser` | `0d58dc9` | `20261214T085017Z-b61c9bc7` (`docs/evidence/verification-runs/M2_BROWSER/20261214T085017Z-b61c9bc7/`) | **PASS** | `3/3` Playwright specs (`m2a-owner-config`, `m2b-sessions-guest`, `m2c-ordering`) |
| `pnpm verify:ramanam` | `34f9633` | `20261214T084843Z-01a6a1e7` (`docs/evidence/verification-runs/RAMANAM/20261214T084843Z-01a6a1e7/`) | **PASS** | `16` categories, `106` items (`104` fixed, `2` `PRICE_REQUIRED`), `4` stations, `8` tables, `20` images; idempotent seed + browser checks |
| `node scripts/verification/harness-safety.test.mjs` | `35cb72c` | stdout (`11/11` subtests) | **PASS** | All `11/11` database ownership & target-safety assertions including live forged-context rejection probe |
| `node scripts/verification/verify-m2b-upgrade.mjs` | `35cb72c` | stdout (`ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED`) | **PASS** | Populated M2A DB upgraded through M2B, M2C, and M2D migrations; historical checksums and SQL constraints verified |

## 2. Preserved Baseline & Invariants

- Local annotated tags preserved untouched: `m1-foundation-verified`, `m2b-verified`, `m2c-verified`.
- No M2D tag (`m2d-verified`) was created; no remote pushes were performed.
- `Ramanam_Menu.pdf` remains untracked and untouched.
- M2C financial totals (`71000` subtotal, `1775` CGST, `1775` SGST, `74550` draft total across `1` logical `DRAFT` Bill and `4` `BillItem` rows) remained unchanged across kitchen preparation, serving, `WATER` service request completion, and `BILL` (`CLOSING`) handoff.
- Remote CI: NOT RUN.
