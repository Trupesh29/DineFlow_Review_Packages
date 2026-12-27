# M1-FC.2 Regression Results

**Command:** `pnpm verify:m1`  
**Exit Code:** `0` (`5m55s`)  
**Date:** December 13, 2026  

---

| Stage | Scope | Result | Details |
| --- | --- | --- | --- |
| **Stage 1 — Preflight** | Git, Node `v24.13.1`, pnpm `11.29.1`, Docker `29.5.3` (`desktop-linux`), DBs (`5434`, `5435`), ports | PASS | All prerequisites & DB identities verified. |
| **Stage 2 — Node `24.24.0` Alpine** | Clean tracked source + `.verification-cache/pnpm-store` (`517` packages reused) | PASS | `argon2` native build, `prisma:generate`, `typecheck` (`7/7`), `lint`, `build`, `pnpm test` (`18/18`). |
| **Stage 3 — Host Regression** | Shared builds, `prisma:generate`, `typecheck`, `lint`, `build`, `pnpm test`, `pnpm test:int` | PASS | Unit/component **18/18** (`api` 16/16, `guest` 1/1, `operations` 1/1); PostgreSQL integration **16/16** (`health.int` 3/3, `auth.int` 13/13). |
| **Stage 4 — Disposable DB** | Unique `dineflow_verify_<runId>` on `:5435` | PASS | Migrations (`34f2ef...`, `61c8ea...`), CLI seed rejections (`3/3`), double idempotent seed, API restart `/auth/me` `200`, direct untrusted `X-Forwarded-For` `429`, `503 DATABASE_UNAVAILABLE`, clean drop. |
| **Stage 5 & 6 — Proxy, HTTP/HTTPS & Responsive** | Isolated Docker network, Nginx `:8080` & `:8443` (`NODE_ENV=production`), Vite previews | PASS | Genuine 2-client F-01 proxy isolation (`CLIENT_A_429_OK`, `CLIENT_B_200_OK`); `auth-m1c.spec.ts`, `foundation.spec.ts`, `responsive-m1d.spec.ts` (**3/3**); `https-m1fc.spec.ts` (**1/1**). |
| **Stage 7 — M1A Spike** | `engineering/spikes/m1a` | PASS | Unit **4/4**, PostgreSQL/Socket.IO integration **3/3**. |
| **Remote GitHub Actions CI** | `.github/workflows/ci.yml` | NOT RUN | Local-only commit; no remote push authorized. |
