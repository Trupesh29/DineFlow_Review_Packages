# Independent M1 final acceptance

Audited commit: `6fea9d5e71eb1c3b348e765544a32836a7f35d9e` (2026-12-13).

**M1 VERIFIED — FOUNDATION READY.** The committed `pnpm verify:m1` command completed with exit 0 and `finalStatus: PASS` in [run `20261213T064238Z-cfb1eb97`](../../evidence/verification-runs/M1/20261213T064238Z-cfb1eb97/manifest.json). The [run log](../../evidence/verification-runs/M1/20261213T064238Z-cfb1eb97/verify-m1.log) and fresh [screenshots](../../evidence/verification-runs/M1/20261213T064238Z-cfb1eb97/screenshots/) are stored in that run's unique evidence directory.

## Focused acceptance checks

| Check | Independent result |
| --- | --- |
| Disposable databases | Stages 4, 5 and 7 created distinct run-owned databases on the test (`5435`) and M1A (`5433`) servers. The manifest records all three dropped; post-run queries found none. |
| Development database | Harness source uses only test and M1A database URLs for mutations. No stage targets `dineflow_dev` on `5434`. A raw `pg_dump` digest changed because its header includes timestamps, so it is not used as data equality evidence; read-only normalized post-run data hashes were stable. |
| Historical evidence | Three sampled historical files match their `HEAD` Git object hashes; Git status was clean after the run. |
| Per-run output | The successful run has its own `manifest.json`, `verify-m1.log`, Playwright artifacts and screenshots. Previous runs remain separate. |
| M1A reporting | Four unit/component tests, three PostgreSQL integration tests, and one distinct realtime Playwright scenario passed. The failed-write notification assertion is mock-based and is labeled as such in the harness. |
| M1A realtime | Browser test verified Guest write → Socket.IO event → Operations REST refetch, reload and reconnect recovery; API restart retained two records. |
| Cleanup and failure handling | Seven harness safety tests passed. Successful manifest reports `cleanup.ok: true`, no errors, 13 processes, one network and three databases cleaned. Post-run Docker/SQL checks found no matching resources. |
| Full committed command | `pnpm install --frozen-lockfile` exit 0; `pnpm verify:m1` exit 0. Six stages passed: preflight, Node 24.24.0, host regression, empty DB, HTTP/HTTPS browser, M1A. |

The successful run used host Node `v24.13.1`, pnpm `11.29.1`, Docker `29.5.3`, and a clean `node:24.24.0-alpine` stage. That stage passed frozen installation, native Argon2, Prisma generation, typecheck, lint, builds and 18 unit/component tests. Host regression passed 18 unit/component and 16 PostgreSQL integration tests. HTTP Playwright passed 3/3, HTTPS 1/1, and M1A realtime Playwright 1/1. Proxied client A reached 429 while independent client B received 200.

An earlier interrupted run (`20261213T063520Z-117c69e2`) was invalidated when I incorrectly treated its background process as stopped and removed its run-owned databases. It exited 1 during browser tests and recorded `FAIL`; its cleanup reported success. A subsequent preflight run (`20261213T064126Z-2f4ed397`) exited 1 because the first run still held port 5174. Both failed run directories were preserved. The final verdict relies on the later clean, complete run named above.

F-01, F-02 and F-05 remain closed. F-03 remains deferred with the prior acceptance condition: enforce same-restaurant integrity before station-assignment writes. G03–G05 remain separate policy gates. No application source was changed, and M2 was not started.
