# M2B — Regression & Test Results

**Runtime:** Host Node `v24.13.1`, `pnpm@11.29.1`, Docker `29.5.3` (`node:24.24.0-alpine` verified in Stage 2).  
**Remote CI:** `NOT RUN`.

| Check | Command | Result | Scope / Notes |
| --- | --- | --- | --- |
| Typecheck, Lint, Build | `pnpm typecheck && pnpm lint && pnpm build` | **PASS** | All 7 workspace projects |
| Unit / Component | `pnpm test` | **PASS** (`18/18`) | `api` 16/16, `guest` 1/1, `operations` 1/1 |
| PostgreSQL Integration | `pnpm test:int` (`--no-file-parallelism`) | **PASS** (`22/22`) | `health.int` 3/3, `auth.int` 13/13, `m2a.int` 3/3, `m2b.int` 3/3 |
| Clean-DB Browser E2E | `playwright test m2b-sessions-guest.spec.ts m2a-owner-config.spec.ts` | **PASS** (`2/2`) | Disposable DB + Nginx `:8080`, `1440×900` & `390×844` |
| Full M1 Regression (incl. Node 24.24.0) | `pnpm verify:m1` | **PASS** | Run `20261213T133727Z-50aec3d9` (`8m2s`): Stage 2 (`node:24.24.0-alpine`), Stage 3–5, Stage 7 M1A |
