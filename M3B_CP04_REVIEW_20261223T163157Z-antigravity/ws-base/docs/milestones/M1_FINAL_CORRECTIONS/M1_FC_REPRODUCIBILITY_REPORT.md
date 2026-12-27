# M1-FC Reproducibility Report

**Date:** December 13, 2026  

---

## 1. Runtime & Container Pinning

- **Host Node.js (preserved):** `v24.13.1`
- **Verified Isolated Linux Runtime:** `node:24.24.0-alpine` (`pnpm@11.29.1`, `argon2@0.45.3` native build, Prisma `7.10.1` generation, `typecheck`, `lint`, `build`, `test`) — verified in M1D.
- **PostgreSQL Digest Pinned (`compose.yaml`):** `postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73` for both `dineflow-postgres-dev` (`127.0.0.1:5434`) and `dineflow-postgres-test` (`127.0.0.1:5435`).

## 2. Image Update Procedure

1. Pull target `postgres:17-alpine` tag and inspect its digest (`docker image inspect postgres:17-alpine --format "{{.RepoDigests}}"`).
2. Update `compose.yaml` with the new `@sha256:...` digest.
3. Run `docker compose up -d --wait` and execute `pnpm test:int` against `dineflow_test` (`5435`) before committing.

## 3. Repository Packaging (F-05)

- `engineering/spikes/m1a/` is included in version control (excluding `node_modules/`, `dist/`, `src/generated/`, `.env`, `test-results/`) and excluded from root `pnpm-workspace.yaml`.
- `tools/ai-skills/*.zip` is excluded via `.gitignore` and preserved locally.
