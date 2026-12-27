# M2E Regression Results

All automated checks were executed against the M2E implementation (after `OwnerWorkspace.tsx`, `verify-ramanam.mjs`, and `auth-m1c.spec.ts` updates; note `typecheck`, `lint`, `build`, `test`, `test:dev-config`, `harness-safety.test.mjs`, `test:int`, and `verify-m2b-upgrade.mjs` also ran inside `verify:m1` on `a760cc4` and all browser/E2E suites ran after the `OwnerWorkspace.tsx` rebuild):

| Check | Outcome | Scope / Evidence Run ID |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | Lockfile frozen, 8 workspace projects |
| `pnpm typecheck` | PASS | All 7 TypeScript workspace projects |
| `pnpm lint` | PASS | `eslint apps packages` |
| `pnpm build` | PASS | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` |
| `pnpm test` | PASS (`32/32`) | `apps/api` `30/30` (incl. `m2e.unit.test.ts` `3/3`, `auth.unit.test.ts` `11/11`), `apps/guest` `1/1`, `apps/operations` `1/1` |
| `pnpm test:dev-config` | PASS | `load-local-env`, `local-proxy`, `run-seed` |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS | M2C-A01 / M2B ownership proof safety suite |
| `pnpm test:int` | PASS (`39/39`) | `7/7` PostgreSQL integration test files (incl. `m2e.int.test.ts`) |
| `node scripts/verification/verify-m2b-upgrade.mjs` | PASS | `ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED` (historical M1B/M1C/M2A checksums preserved, upgraded through M2E) |
| `pnpm verify:ramanam` | PASS | Run `20261214T185911Z-f5c9ad65` |
| `pnpm verify:m2c:ramanam` | PASS | Run `20261214T190104Z-0139edfe` |
| `pnpm verify:m2:browser` | PASS (`4/4`) | Run `20261214T190252Z-6f4f8e7a` |
| `pnpm verify:m2d:ramanam` | PASS (`1/1`) | Run `20261214T190354Z-eab0fa8a` |
| `pnpm verify:r03:owner-responsive` | PASS | Run `20261214T190420Z-280b0df3` |
| `pnpm verify:m2e:ramanam` | PASS (`1/1`) | Run `20261214T190502Z-ab65960a` (`T1 ₹745.50` CASH, `T2 ₹178.50` UPI, `T1+T2 = ₹924.00`, `T3` CARD) |
| `pnpm verify:m1` | PASS | Run `20261214T190739Z-981351a5` |

## Preserved Residual Limitations (Inherited from R03)

- Three existing `pg@8` concurrent-query deprecation warnings in integration/E2E logs.
- Operations bundle-size advisory (`>500 kB` Vite chunk warning).
- Historical intermittent integration timing failure.
- Full performance benchmarking deferred.
- Exhaustive cross-role failure injection deferred.
- Remote CI not run.
