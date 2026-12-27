# M1-FC Sanitized Command Evidence

- `pnpm typecheck`: exit `0` (7/7 projects)
- `pnpm lint`: exit `0` (`eslint apps packages`)
- `pnpm build`: exit `0` (`contracts`, `api-client`, `ui`, `api`, `guest`, `operations`)
- `pnpm test`: exit `0` (`apps/api` 15/15, `apps/guest` 1/1, `apps/operations` 1/1 = 17/17)
- `pnpm test:int`: exit `0` (`health.int` 3/3, `auth.int` 13/13 = 16/16)
- `verify_m1fc_db_and_m1a.py`: exit `0` (disposable `dineflow_m1d_verify` migrations + checksums, double idempotent seed, API restart `/auth/me` `200`, unreachable DB `/health/ready` `503 DATABASE_UNAVAILABLE`)
- M1A spike (`F:\DineFlow\engineering\spikes\m1a`): `pnpm test` (4/4) and `pnpm --filter @dineflow/api-test test:int` (3/3) exited `0`
- `verify_m1fc_e2e_all.py`: exit `0`
  - HTTP Nginx `:8080` + Vite preview (`5175`/`5174`): `auth-m1c.spec.ts`, `foundation.spec.ts`, `responsive-m1d.spec.ts` (3/3 passed)
  - HTTPS Nginx `:8443` (`NODE_ENV=production`): `https-m1fc.spec.ts` (1/1 passed)
