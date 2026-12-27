# 11 — Regression Results (`b51d657`)

| Command | Result | Run ID / Counts |
|---|---|---|
| `pnpm build` | **PASS** | All 6 buildable packages |
| `pnpm typecheck` | **PASS** | All 7 workspace projects |
| `pnpm lint` | **PASS** | 0 errors, 0 warnings |
| `pnpm test` | **PASS** | 36/36 (34 API + 1 Guest + 1 Operations) |
| `pnpm test:dev-config` | **PASS** | 7/7 |
| `node --test scripts/verification/harness-safety.test.mjs` | **PASS** | 12/12 |
| `node scripts/verification/verify-m2b-upgrade.mjs` | **PASS** | `ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED` |
| `node scripts/verification/verify-m2f-upgrade.mjs` | **PASS** | Populated M2E->M2F+A06 + FK check |
| `pnpm test:int` | **PASS** | 8/8 files, 46/46 tests |
| `node scripts/verification/run-int-tests-altorder.mjs` | **PASS** | 8/8 files, 46/46 tests (`20261216T115407Z-9a8c2205`) |
| `pnpm verify:ramanam` | **PASS** | `20261216T115544Z-bbf8af08` |
| `pnpm verify:m2c:ramanam` | **PASS** | `20261216T115608Z-64388a80` |
| `pnpm verify:m2:browser` | **PASS** | 4/4 (`20261216T115630Z-8fe59d3d`) |
| `pnpm verify:m2d:ramanam` | **PASS** | `20261216T115659Z-eea10876` |
| `pnpm verify:m2e:ramanam` | **PASS** | `20261216T115732Z-04801748` |
| `pnpm verify:m2f:ramanam` | **PASS** | `20261216T121751Z-532b88ae` |
| `pnpm verify:r03:owner-responsive` | **PASS** | `20261216T122026Z-1f7cfba4` |
| `pnpm verify:m1 --stage 7` | **PASS** | `20261216T122513Z-b1cd2d10` |
| `pnpm verify:m1` | **PASS** | All 7 stages (`20261216T122857Z-bf9e5220`) |
