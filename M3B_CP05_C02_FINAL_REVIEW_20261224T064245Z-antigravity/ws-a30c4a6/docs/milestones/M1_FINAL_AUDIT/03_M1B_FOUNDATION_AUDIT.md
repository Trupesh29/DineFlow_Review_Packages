# M1B foundation audit

The production workspace has `apps/api`, `apps/guest`, `apps/operations`, and four shared packages. Independent `pnpm typecheck`, `pnpm lint`, and `pnpm build` passed on host Node 24.13.1. `apps/api/src/main.ts` validates environment, installs request IDs and a global error filter, enables graceful shutdown hooks, configures CORS, and serves nonproduction OpenAPI. `infrastructure/nginx.conf` defines API, socket, ops, and guest routes with explicit missing-asset 404 behavior.

Live PostgreSQL readiness, reverse-proxy routing, direct reloads, and production API execution were **NOT VERIFIED** because Docker access was denied. The configured route file alone cannot prove runtime behavior. Status: **CONDITIONAL PASS**.
