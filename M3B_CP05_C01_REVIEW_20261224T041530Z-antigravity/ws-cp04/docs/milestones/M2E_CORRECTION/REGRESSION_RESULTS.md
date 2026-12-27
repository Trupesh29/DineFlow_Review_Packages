# M2E Correction Regression Results

All verification checks ran against the committed correction source/test baseline (`52ef7b1` / `fbb2277` — `typecheck`, `lint`, `build`, `test`, `test:dev-config`, `harness-safety.test.mjs`, `2× test:int`, `verify-m2b-upgrade.mjs`, `verify:ramanam`, `verify:m2c:ramanam`, `verify:m2:browser`, `verify:m2d:ramanam`, `verify:r03:owner-responsive`, `verify:m2e:ramanam`, `verify:m1`):

| Command | Result | Scope / Run ID |
|---|---|---|
| `pnpm typecheck` | PASS | All 7 TypeScript workspace projects |
| `pnpm lint` | PASS | `eslint apps packages` |
| `pnpm build` | PASS | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` |
| `pnpm test` | PASS (`32/32`) | `apps/api` `30/30`, `apps/guest` `1/1`, `apps/operations` `1/1` (also re-verified inside Alpine `verify:m1`) |
| `pnpm test:dev-config` | PASS (`7/7`) | `load-local-env`, `local-proxy`, `run-seed` |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS (`11/11`) | M2C-A01 / M2B database ownership proof safety |
| `pnpm test:int` (Run 1) | PASS (`7/7` files, `40/40`) | `dineflow_verify_int_20261215t082012z_32609d9a` |
| `pnpm test:int` (Run 2 consecutive) | PASS (`7/7` files, `40/40`) | Independent disposable DB |
| `node scripts/verification/verify-m2b-upgrade.mjs` | PASS | `ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED` (`dineflow_verify_upg_20261215t082609z_935caa3a`) |
| `pnpm verify:ramanam` | PASS | Run `20261215T082647Z-e7ec7ba4` |
| `pnpm verify:m2c:ramanam` | PASS | Run `20261215T082747Z-02da8c5e` |
| `pnpm verify:m2:browser` | PASS (`4/4`) | Run `20261215T082831Z-07c335b7` |
| `pnpm verify:m2d:ramanam` | PASS (`1/1`) | Run `20261215T082928Z-d6fd10b0` |
| `pnpm verify:r03:owner-responsive` | PASS | Run `20261215T083019Z-377a379a` |
| `pnpm verify:m2e:ramanam` | PASS (`1/1`) | Run `20261215T085402Z-5345d703` |
| `pnpm verify:m1` | PASS | Run `20261215T085510Z-e550fb68` (Git SHA `52ef7b1b0fe79c126cbc661960428954a261c841`) |
