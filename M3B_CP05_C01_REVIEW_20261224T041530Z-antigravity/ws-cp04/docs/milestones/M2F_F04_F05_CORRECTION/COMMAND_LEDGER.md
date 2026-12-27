# Command & Verification Ledger

| Command | SHA | Result | Run ID / Counts |
|---|---|---|---|
| `pnpm build` | working tree -> `8e769c0` | **PASS** | All 6 buildable packages |
| `pnpm typecheck` | working tree -> `8e769c0` | **PASS** | All 7 workspace projects |
| `pnpm lint` | working tree -> `8e769c0` | **PASS** | `0` errors, `0` warnings |
| `pnpm test` | `8e769c0` | **PASS** | `36/36` (34 API + 1 Guest + 1 Operations) |
| `pnpm test:dev-config` | `8e769c0` | **PASS** | `7/7` |
| `node --test scripts/verification/harness-safety.test.mjs` | `8e769c0` | **PASS** | `13/13` |
| `pnpm verify:m1 --stage 7` | `8e769c0` | **PASS** | `20261216T161543Z-b67b2679` |
| `node scripts/verification/verify-m2f-upgrade.mjs` | `8e769c0` | **PASS** | `20261216T161637Z-1f6dcc79` |
| `pnpm test:int` | `8e769c0` | **PASS** | `8/8` files, `46/46` tests |
| `node scripts/verification/run-int-tests-altorder.mjs` | `8e769c0` | **PASS** | `8/8` files, `46/46` tests (`20261216T161901Z-3b766c1c`) |
| `pnpm verify:m2e:ramanam` | `8e769c0` | **PASS** | `20261216T162043Z-ccac12f4` (`₹1,102.50` / T1 `74550`, T2 `17850`) |
| `pnpm verify:m2f:ramanam` | `8dd3d9f` | **PASS** | `20261216T163340Z-e69c98d4` (`2/2` Playwright tests) |
| `pnpm verify:m1` | `8dd3d9f` | **PASS** | All 7 stages (`20261216T163627Z-46a94cfe`) |

Note: `8dd3d9f` modified only `scripts/verification/verify-m2f-ramanam.mjs` (`no_charge_closed_sessions` count expectation `1 -> 2` for the new `T4` F04 E2E test); application, integration, and unit source are identical between `8e769c0` and `8dd3d9f`.
