# DineFlow M1 Verification Harness Guide (`pnpm verify:m1`)

**Entry Point:** `pnpm verify:m1` (`scripts/verification/verify-m1.mjs`)  
**Nginx Templates:** `infrastructure/verification/nginx-http.conf.template`, `nginx-https.conf.template`  

---

## Stages

| Stage | Flag | What It Verifies |
| --- | --- | --- |
| **1 — Preflight** | `--stage 1` | Git SHA, Node/pnpm/Docker versions, DB container identities (`5434`, `5435`), free ports (`3000, 3011, 3012, 5174, 5175, 8080, 8443`). |
| **2 — Patched Node `24.24.0`** | `--stage 2` | Clean tracked source copy in `node:24.24.0-alpine` using reusable `.verification-cache/pnpm-store` & `pnpm-cache`: `pnpm fetch`, `pnpm install --frozen-lockfile`, shared builds, `prisma:generate`, `typecheck`, `lint`, `build`, `test` (including native `argon2`). |
| **3 — Backend Regression** | `--stage 3` | Shared builds, `prisma:generate`, `typecheck`, `lint`, `build`, `pnpm test`, `pnpm test:int` (`dineflow_test` on `:5435`). |
| **4 — Disposable DB** | `--stage 4` | Creates unique `dineflow_verify_<runId>` on `:5435`, runs `prisma:migrate:deploy`, checks `_prisma_migrations` checksums, tests CLI seed rejections, double idempotent seed, API restart `/auth/me` persistence, untrusted `X-Forwarded-For` rejection (`TRUST_PROXY=192.0.2.1`), `503 DATABASE_UNAVAILABLE`, and drops `dineflow_verify_<runId>`. |
| **5 & 6 — Proxy, HTTP/HTTPS & Responsive** | `--stage 5` | Isolated Docker bridge network, Nginx HTTP (`:8080`) + Vite previews (`5174`/`5175`), genuine 2-client concurrent F-01 isolation, `auth-m1c.spec.ts`, `responsive-m1d.spec.ts` (`320`–`1920`), `foundation.spec.ts`, Nginx HTTPS (`:8443`, `NODE_ENV=production`) with isolated self-signed cert + SPKI pin + `NODE_EXTRA_CA_CERTS` for `https-m1fc.spec.ts`. |
| **7 — M1A Compatibility** | `--stage 7` | Runs `engineering/spikes/m1a` unit (`4/4`) and PostgreSQL/Socket.IO integration (`3/3`). |
| **8 — Evidence & Cleanup** | Automatic | Writes sanitized log to `docs/milestones/M1_FINAL_CLOSURE/evidence/verify-m1-latest.log` and removes run-owned containers, networks, and disposable DBs. |
