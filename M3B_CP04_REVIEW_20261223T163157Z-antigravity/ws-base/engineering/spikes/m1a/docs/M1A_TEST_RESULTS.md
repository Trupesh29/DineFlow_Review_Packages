# M1A — Test & Verification Results

| Check | Command | Exit | Result |
|---|---|---|---|
| Environment audit | `git`, `node`, `npm`, `pnpm`, `docker`, `wsl` | `0` | PASS |
| Dependency install & peer check | `pnpm install; pnpm peers check` | `0` | PASS (0 unmet peers) |
| Frozen-lockfile install (clean dir) | `pnpm install --frozen-lockfile` | `0` | PASS (`3.7s`, 398 pkgs) |
| Prisma generate & migration | `pnpm prisma generate; pnpm prisma migrate dev --name init` | `0` | PASS (`20261212180809_init`) |
| Workspace typecheck & lint | `pnpm typecheck; pnpm lint` | `0` | PASS (all 5 packages) |
| Production builds (`contracts`, `api`, `guest`, `ops`) | `pnpm build` | `0` | PASS (`guest` 299ms, `ops` 179ms) |
| Backend unit + frontend component tests | `pnpm test` | `0` | PASS (`api-test` 2/2, `guest-test` 1/1, `ops-test` 1/1) |
| Backend PostgreSQL integration tests | `pnpm --filter @dineflow/api-test test:int` | `0` | PASS (3/3: `/health/ready`, `400` validation, `POST`/`GET` DB) |
| Swagger/OpenAPI generation | `GET http://127.0.0.1:3000/docs-json` | `0` | PASS (1208 bytes, `/api/v1/test-records` present) |
| Playwright cross-app E2E + Socket.IO + reload + reconnect | `pnpm exec playwright test` | `0` | PASS (`1.8s`; screenshots in `docs/screenshots/`) |
| API restart persistence | Terminate & restart `node dist/main.js`, `GET /api/v1/test-records` | `0` | PASS (`DineFlow test` persisted) |
