# Sanitized independent command evidence

Date 2026-12-13; HEAD `534d7911aa46fd3f15a64bbf56f6b08c4189d8b6`; initial Git status clean.

- `docker context show`: `desktop-linux`. `docker info --format '{{.ServerVersion}}'` with scoped access: `29.5.3`, exit 0.
- `docker ps`: DineFlow test/dev/M1A containers healthy, mapped to localhost 5435/5434/5433. Read-only `docker inspect` confirmed test Compose project/port. Read-only `psql` confirmed `dineflow_test` and M1A `dineflow_m1a_spike` identities.
- `node --version`: `v24.13.1`. `pnpm --version`: `11.29.1`.
- `pnpm typecheck`: exit 0. `pnpm lint`: exit 0. `pnpm build`: exit 0; Guest JS 300.31 kB/CSS 8.08 kB, Operations JS 403.61 kB/CSS 14.00 kB.
- `pnpm test`: exit 0; API 15/15, Guest 1/1, Operations 1/1.
- `pnpm test:int` with scoped local access: exit 0; two files, 16/16 tests passed.
- `pnpm test` in tracked M1A spike: exit 0; 4/4 tests passed.
- `pnpm --filter @dineflow/api-test test:int` against verified spike DB: exit 0; 3/3 tests passed.
- Isolated `docker run node:24.24.0-alpine` reported Node 24.24.0 and pnpm 11.29.1. Frozen install reported lockfile current, then was interrupted after 7/517 packages amid slow registry responses; exit 1, no compatibility claim.
- `git diff --check` found Markdown trailing whitespace in correction reports only. `git ls-files` confirmed spike tracked and no tracked `.env`, `node_modules` or `dist`.

No passwords, raw cookies, tokens or private environment values are recorded.
