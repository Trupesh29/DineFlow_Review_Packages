# Final Acceptance Run Summary (`pnpm verify:m1`)

**Executed Commit:** `37fad0291d4b9e26e66105a93d07a24451afd57a`  
**Run ID:** `20261213T062458Z-ee22dc85`  
**Evidence Directory:** `docs/evidence/verification-runs/M1/20261213T062458Z-ee22dc85/` (gitignored local run output)  
**Duration:** `7m38s` (`Exit 0`, `finalStatus: PASS`)

---

## 1. Stage Results & Runtime Attribution

| Stage | Runtime Used | Result | Verified Counts / Details |
| --- | --- | --- | --- |
| **Stage 1 — Preflight** | Host Node `v24.13.1`, pnpm `11.29.1`, Docker `29.5.3` | PASS | Verified `dineflow_test` (`5435`), `dineflow_m1a_spike` (`5433`), free ports; `dineflow_dev` (`5434`) untouched. |
| **Stage 2 — Patched Node `24.24.0`** | `node:24.24.0-alpine` (`v24.24.0`) | PASS | Clean tracked checkout, 517 cached packages, native `argon2`, `prisma:generate`, `typecheck`, `lint`, `build`, `pnpm test` (`18/18`). |
| **Stage 3 — Host Regression** | Host Node `v24.13.1` | PASS | `harness-safety.test.mjs` (`7/7`), `typecheck`, `lint`, `build`, `pnpm test` (`18/18`), `pnpm test:int` (`16/16`). |
| **Stage 4 — Disposable DB** | Host Node `v24.13.1` + `:5435` | PASS | `dineflow_verify_s4_20261213t062458z_ee22dc85`: migrations, checksums, 3 CLI seed rejections, double seed, restart `/auth/me` `200`, direct XFF spoof `429`, `503 DATABASE_UNAVAILABLE`, dropped. |
| **Stage 5 & 6 — Proxy, HTTP/HTTPS & Responsive** | Host Node `v24.13.1` + `nginx:alpine` + `:5435` | PASS | `dineflow_verify_s5_20261213t062458z_ee22dc85`: 2-client F-01 proxy isolation (`CLIENT_A_429_OK`, `CLIENT_B_200_OK`), `auth-m1c.spec.ts` + `responsive-m1d.spec.ts` (`320`–`1920`) + `foundation.spec.ts` (`3/3`), `https-m1fc.spec.ts` (`1/1`), dropped. |
| **Stage 7 — M1A Spike** | Host Node `v24.13.1` + `:5433` | PASS | Unit (`4/4`, mock-based failed-write check), DB integration (`3/3`), `dineflow_verify_m1a_20261213t062458z_ee22dc85` realtime browser E2E (`1/1`: Guest -> Socket.IO -> Ops -> reload -> reconnect) + API restart persistence (`2` records), dropped. |

## 2. Historical Preservation & Cleanup Proof

- **Historical SHA-256 unchanged:** `M1D/screenshots/m1d-login-320.png` (`BA34852D...`), `M1_FINAL_CLOSURE/evidence/verify-m1-latest.log` (`1D66E47F...`), `engineering/spikes/m1a/docs/screenshots/guest-e2e.png` (`BCFBCEAC...`).
- **Cleanup (`manifest.json`):** `cleanup.ok = true`, `errors = []`, cleaned `13` processes, `1` Docker network, and `3` disposable databases. Post-run `docker ps`, `docker network ls`, and `psql -l` confirmed zero remaining run-owned resources.
