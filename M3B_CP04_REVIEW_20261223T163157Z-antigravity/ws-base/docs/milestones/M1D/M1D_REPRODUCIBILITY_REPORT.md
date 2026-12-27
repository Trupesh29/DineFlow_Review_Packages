# M1D Reproducibility & Node 24.24.0 LTS Verification Report

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. Runtime & Package Manager Matrix

| Environment | Node.js | pnpm | Host / Container | Status |
| --- | --- | --- | --- | --- |
| Windows Local Host | `v24.13.1` | `11.29.1` | Native Windows (preserved, unaltered) | PASS |
| Isolated Linux Verification | `v24.24.0` | `11.29.1` | `node:24.24.0-alpine` (`sha256:0b019592...`) | PASS |

## 2. Clean Frozen-Lockfile Verification in `node:24.24.0-alpine`

Executed inside an isolated temporary workspace `F:\DineFlow\engineering\tmp-m1d-node24` (removed after verification):

1. `pnpm install --frozen-lockfile`: **PASS** — Verified 554 lockfile entries, installed 517 packages, built native `argon2@0.45.3` (`node-gyp-build`) and `@prisma/engines` cleanly.
2. `pnpm --filter @dineflow/contracts build && pnpm --filter @dineflow/api-client build && pnpm --filter @dineflow/ui build`: **PASS** — Built shared workspace declaration packages.
3. `pnpm --filter @dineflow/api prisma:generate`: **PASS** — Generated Prisma Client `7.10.1` in `246ms`.
4. `pnpm typecheck`: **PASS** — 7/7 workspace projects passed.
5. `pnpm lint`: **PASS** — 0 errors, 0 warnings.
6. `pnpm build`: **PASS** — `api`, `guest`, and `operations` production builds succeeded.
7. `pnpm test`: **PASS** — `apps/api` `12/12` (including native `argon2id` verification on Alpine Linux), `apps/guest` `1/1`, `apps/operations` `1/1` (**14/14 total**).

## 3. Windows vs Linux Platform Notes

- **Native `argon2`:** Both Windows (`v24.13.1`) and Alpine Linux (`v24.24.0`) install `argon2@0.45.3` via `pnpm-workspace.yaml` `allowBuilds`.
- **Docker Bind-Mount I/O:** Running `eslint` and `pnpm install` over Windows-to-Linux Docker bind mounts is noticeably slower than native Windows or GitHub Actions `ubuntu-latest`.
- **CI Build Order:** Updated `.github/workflows/ci.yml` and `scripts/verify-foundation.mjs` to build `@dineflow/contracts`, `@dineflow/api-client`, and `@dineflow/ui` prior to `pnpm typecheck` so clean checkouts always resolve workspace `.d.ts` files.
