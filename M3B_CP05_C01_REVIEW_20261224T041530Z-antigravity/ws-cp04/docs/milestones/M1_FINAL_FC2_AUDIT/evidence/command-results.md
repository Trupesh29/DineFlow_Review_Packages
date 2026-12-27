# Sanitized independent command record

Commit `b537f100a331556cce651d1008c801e80c1f3fb4`; initial and final pre-report Git status contained no application changes. Docker context `desktop-linux`, engine `29.5.3`; `dineflow-postgres-test` was healthy, labeled for `F:\DineFlow\compose.yaml`, mapped to localhost 5435, and reported `dineflow_test`/`dineflow_test`. M1A container at localhost 5433 reported `dineflow_m1a_spike`/`dineflow_spike`.

| Command | Exit | Independent result |
| --- | ---: | --- |
| `pnpm verify:m1 --stage 2` | 0 | Node 24.24.0/pnpm 11.29.1; 517 cached packages; frozen install; Argon2 native install; Prisma generate; typecheck/lint/build; API 16 + Guest 1 + Operations 1 tests passed. |
| `pnpm verify:m1 --stage 3` | 0 | Host shared/API/frontend builds; typecheck/lint; 18 unit/component and 16 integration tests passed. |
| `pnpm verify:m1 --stage 4` | 0 | Run-owned `dineflow_verify_mxlftetj_j45z`; two migrations/checksums, seed rejection and double seed, restart persistence, direct XFF spoof rejection, unavailable DB 503; DB dropped. |
| Audit-only `verify-m1` stage 5 | 0 | Run-owned `dineflow_verify_mxlfunc4_dsjz`; client A 429/client B 200 through Nginx; three HTTP and one HTTPS Playwright tests passed; DB dropped. Audit copy redirected 320/390/1440 screenshots into this report. |
| `pnpm verify:m1 --stage 7` | 0 | M1A four unit/component and three database integration tests passed. |
| `node evidence/run-m1a-e2e.mjs` | 0 | Run-owned `dineflow_verify_m1a_mxlfxsri`; M1A build/migration, one cross-client Socket.IO browser test and API restart persistence passed; DB dropped. |

Fresh screenshot dimensions: login 320×568, 390×844, 1440×900; M1A Guest and Operations each 1280×720. The responsive test also asserted no horizontal overflow at 768, 1024 and 1920. Read-only cleanup checks found no run-owned Docker containers, networks or verification databases. No passwords, cookies or tokens are included here. The committed `M1_FINAL_CLOSURE/evidence/verify-m1-latest.log` was restored after the harness overwrote it.
