# M2H — Evidence Reuse Register & Interrupted-Run Recovery

## Acceptance Run Stage Attribution (`20261220T172029Z-580e7800` on `b557f41`)

| Stage | Disposition | Run ID / Child Run ID | Source SHA | Basis |
|---|---|---|---|---|
| `preflight` | `FRESH PASS` | `20261220T172029Z-580e7800` | `b557f41` | Storage, clean tracked tree, baseline snapshot |
| `m2_unit_and_negative_controls` | `FRESH PASS` | `20261220T172029Z-580e7800` | `b557f41` | 7/7 dev-config + 17/17 M2G/M2H negative controls |
| `m1_foundation_complete` | `FRESH PASS` | `20261220T172052Z-bef4fad1` | `b557f41` | All M1 Stages 1–7 (`24.24.0` Alpine, host regression, 56/56 `test:int`, HTTP/HTTPS + Playwright, M1A) |
| `altorder_integration` | `FRESH PASS` | `20261220T180750Z-b47d608b` | `b557f41` | Reverse-order PostgreSQL integration (56/56) |
| `m2g_concurrent_master` | `FRESH PASS` | `20261220T182000Z-fd8c8e41` | `b557f41` | CP01–CP09 + independent minor-unit finance verifier |
| `m2g_responsive_and_a11y` | `FRESH PASS` | `20261220T182420Z-4b9eb036` | `b557f41` | 24/24 responsive & accessibility baseline checks |
| `m2f_upgrade` | `REUSED_VALID` | `20261217T153140Z-fe12082c` | `3a434b097b3581638b7743f019f360c9eda8f7e0` | Zero diffs under `apps/api/prisma/migrations/`, `schema.prisma`, or `verify-m2f-upgrade.mjs` |
| `m2d_browser` | `FRESH PASS` | `20261220T182534Z-91c23689` | `b557f41` | Freshly rerun because `apps/api/src/` & `apps/operations/src/` changed since `m2g-verified` |
| `m2e_browser` | `FRESH PASS` | `20261220T182719Z-8272184b` | `b557f41` | Freshly rerun because `apps/api/src/` & `apps/operations/src/` changed since `m2g-verified` |
| `m2f_browser` | `FRESH PASS` | `20261220T182942Z-6dc72fa0` | `b557f41` | Freshly rerun because `apps/api/src/` & `apps/operations/src/` changed since `m2g-verified` |
| `m2g_isolated_scenarios` | `FRESH PASS` | T1 `7e531b60`, T2 `974ed3f6`, T3 `30f3acdc`, T4 `01c4ef4f`, T5 `6c9f6581`, T6 `529e3c84`, T7 `d22acb81`, T8 `e44e3a26` | `b557f41` | All 8 scenarios freshly rerun (prefix `20261220T18...`) |
| `post_run_reconciliation` | `FRESH PASS` | `20261220T172029Z-580e7800` | `b557f41` | 0 diffs across 89 protected tables, 120 historical files, 8 tags |

## Interrupted & Failed Run Recovery Record (Never Counted as PASS)

- **`20261219T183010Z-7d0c1318` (interrupted overnight server restart on `b557f41`):** Left one orphaned DB `dineflow_verify_s3_20261219t183022z_43c85b8d`. Verified `_dineflow_verify._dineflow_verify_ownership` matched `20261219T183022Z-43c85b8d|dineflow_verify_s3_20261219t183022z_43c85b8d`, then dropped cleanly. Log retained locally as `m2h-acceptance-prior-b557f41-interrupted.log`.
- **`20261220T050132Z-9f0ddffc` (cancelled by owner during Stage 2 on `b557f41`):** Stage 2 container `1da01e0b9251` stopped cleanly; no disposable DBs created. Log retained locally as `m2h-acceptance-prior-b557f41-cancelled.log`.
- **`20261220T154337Z-e15a23a2` (interrupted by server restart during Stage 2 on `b557f41`):** Zero stray containers or DBs. Log retained locally as `m2h-acceptance-prior-b557f41-e15a23a2-interrupted.log`.
- **`20261220T160900Z-311fd28d` (failed Stage 5 on `b557f41`):** M1 Stages 1–4 (`20261220T161017Z-fa596952`) passed; Stage 5 failed because an external Playwright install (`ms-playwright\.links`) pruned `chromium_headless_shell-1259` mid-run at `22:14:13`. Cleanup succeeded (`ok: true`, 3 disposable DBs dropped). Reinstalled Playwright Chromium `v1259` and re-ran cleanly in `20261220T172029Z-580e7800`. Log retained locally as `m2h-acceptance-prior-b557f41-playwright-shell-missing.log`.
