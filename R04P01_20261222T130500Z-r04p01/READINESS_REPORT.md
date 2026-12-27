# R04-P01 Readiness Report, Command Ledger & Evidence Index

**Verdict:** `R04 AUDIT ENVIRONMENT READY — SKYDIVE NOT STARTED — NOT PUSHED`

## 1. Readiness Summary
- **Isolated Runtime:** `http://127.0.0.1:8090` (Nginx `dineflow-r04-nginx-20261222t1305`, API port `3010`, PostgreSQL `dineflow-r04-postgres-20261222t1305` on `127.0.0.1:5436`).
- **Database Isolation:** Least-privilege role `dineflow_r04_audit` (`rolsuper = false`), owns only `dineflow_verify_r04_20261222t1305`.
- **Ramanam Seed Verified:** 16 categories, 106 menu items (104 `FIXED`, 2 `PRICE_REQUIRED`), 4 stations, 2 areas, 8 tables, 6 staff users (including secondary scoped kitchen `kitchen-dosa@ramanam.demo`).
- **Smoke & Scenario Prep:** HTTP (`/` 200, `/ops/` 200, `/api/v1/health/ready` 200, T1 resolve 200), RBAC/station isolation (`4x 403`), Socket.IO (`connected: true`), T8 full lifecycle (`PASS`, returned to `AVAILABLE`), S2 fixtures prepared on `T2`, `T3`, `T4`, `T6`; `T1` (`S1`) and `T5` (`S3`) untouched `AVAILABLE`.
- **Prompt Word Counts:** `01` = 206 words, `02` = 213 words, `03` = 165 words (all <= 220 hard max).
- **Baseline Reconciliation:** `HEAD = 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`, `HEAD~1 = a781987bf0d9f4871066c6e7a63ba2244891cc6d`, `1118` untracked files, `0` tracked/staged modifications, `10` verified tags preserved, protected DBs untouched.

## 2. Command Ledger (Preparation)
1. Git baseline, disk space (`C/D/F`), listening TCP ports, and Docker inventory checks (`exit 0`).
2. Read-only protected DB catalog/table fingerprint before prep (`dineflow_ramanam`, `dineflow_dev`, `dineflow_test`; `dineflow_m1a_spike` disclosed as credential-gated gap).
3. `node F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\provision.mjs` — created dedicated Postgres container/volume, least-privilege role, ran `prisma:migrate:deploy` + `prisma:seed` + secondary kitchen scope, started Nginx container (`exit 0`).
4. `node F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\start-api.mjs` — launched persistent API daemon on port `3010`.
5. `node F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\smoke-and-prep.mjs` — verified HTTP/RBAC/Socket.IO/T8 lifecycle and prepared S2 scenarios on T2/T3/T4/T6 (`exit 0`).
6. Post-prep git baseline and protected DB reconciliation (`exit 0`).

## 3. SHA-256 Evidence Index (Non-Secret Deliverables)
*(Excludes restricted `SCENARIO_ACCESS.md` and runtime `audit.env` / `audit-credentials.json` containing temporary passwords.)*

| File | SHA-256 |
|---|---|
| `AUDIT_COVERAGE_AND_FINDINGS_TEMPLATE.md` | `8DB12A683F10D848CA8083A91F532BB299A8343311DD69DE096FE10E05C4C52A` |
| `ENVIRONMENT_AND_RESOURCE_MANIFEST.md` | `70C8FC93F563235BB402AB0E184A5AF7420B54514FA70305C640D75F1676C948` |
| `PHONE_QR_CHECKLIST.md` | `66765F4117AE4CDA0958B45DF23C13117490EBEE64053126BF54C2421799A090` |
| `R04_SKYDIVE_01_CORE_OPERATIONS.md` | `62EA1E54E003E98BAAB2EF3619A14FEBD77BC954D56588C814FD01D7FBCDB5DE` |
| `R04_SKYDIVE_02_MANAGEMENT_EXCEPTIONS.md` | `957CB242F7D62676470682CF8E6C2FEBB056489D0B628C4E94A645D7E6328EAB` |
| `R04_SKYDIVE_03_PRODUCT_EXPERIENCE.md` | `88BC97DE57DFF634019519F85BDE6DC049C0859816AED2E7E43B427CC84AC605` |
| `START_HERE.md` | `FBC5061C073D5401008DBEDF03E40622F626E378CC9D66EAD54AD3CC9B0C684D` |
