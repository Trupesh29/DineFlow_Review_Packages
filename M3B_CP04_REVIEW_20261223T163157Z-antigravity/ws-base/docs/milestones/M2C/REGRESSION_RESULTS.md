# M2C — Final Regression & Verification Results

**Application Commit:** `84530d2cc0bb07c4d103078b855438cace993897` (M2C implementation `1b89385066ba3657d7920797ce04fc2d3792edf9` + Ramanam unification `2d1c0d3` + POS overflow fix `84530d2`)  
**Node / pnpm:** Host Node `v24.13.1`, Clean-Container Node `v24.24.0-alpine`, `pnpm 11.29.1`  
**Remote CI:** NOT RUN (local verification only)

---

## 1. Executed Verification Matrix

| Check | Outcome | Scope / Counts | Run ID / Evidence |
|---|---|---|---|
| `pnpm build` | **PASS** (exit `0`) | `@dineflow/contracts`, `@dineflow/api-client`, `@dineflow/ui`, `@dineflow/api`, `@dineflow/guest`, `@dineflow/operations` | — |
| `pnpm typecheck` | **PASS** (exit `0`) | All 7 workspace projects | — |
| `pnpm lint` | **PASS** (exit `0`) | `eslint apps packages` | — |
| `pnpm test` | **PASS** (exit `0`) | `25` API unit tests + `1` guest + `1` operations | — |
| `pnpm test:int` | **PASS** (exit `0`) | `32/32` PostgreSQL integration tests across `5` files (`health`, `auth`, `m2a`, `m2b`, `m2c`) | Run-owned disposable DB (`5435`), cleaned up |
| `harness-safety.test.mjs` | **PASS** (exit `0`) | `8/8` harness safety & ownership guard tests | — |
| `pnpm verify:m2c:ramanam` | **PASS** (exit `0`) | Ramanam Scenarios A–F (`₹420`/`₹441` QR + `₹500`/`₹525` POS, MRP protection, price-conflict recovery), `3` `QUEUED` tasks, `3` `BillItem`s, `1` `Bill` | `20261214T052546Z-24a79609` |
| `pnpm verify:m2:browser` | **PASS** (exit `0`) | `3/3` Playwright specs (`m2a-owner-config`, `m2b-sessions-guest`, `m2c-ordering`) on Ramanam | `20261213T203849Z-eeab4f92` |
| `pnpm verify:ramanam` | **PASS** (exit `0`) | `16` categories, `106` items (`104` fixed, `2` `PRICE_REQUIRED`), `20` images, browser checks | `20261213T204001Z-107b1b3e` |
| `pnpm verify:m1` | **PASS** (exit `0`) | All 6 stages including Node `v24.24.0-alpine` clean frozen install, integration, HTTPS E2E, M1A compatibility | `20261214T050203Z-966a7604` |

## 2. Resource Cleanup & Persistent DB Protection

- Persistent `dineflow_ramanam` (`5434`), `dineflow_dev` (`5434`), and `dineflow_test` (`5435`) were never mutated by automated verification runs.
- All run-owned disposable databases and Nginx containers were cleaned up by `ResourceRegistry`.
- Preserved tags: `m1-foundation-verified`, `m2b-verified`.
