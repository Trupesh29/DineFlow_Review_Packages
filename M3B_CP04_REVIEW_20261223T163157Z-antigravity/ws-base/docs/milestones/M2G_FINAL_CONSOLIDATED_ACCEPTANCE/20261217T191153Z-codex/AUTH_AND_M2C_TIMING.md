# Auth and M1 Integration Timing — Final

The original independent audit reproduced two auth integration timeouts at the default five-second per-test budget. The affected cases perform sequential failed-login requests; no production hashing, rate-limit, RBAC, session, or ownership assertion was weakened.

The auth limits were adjusted to 20 seconds and 15 seconds for those measured cases. Focused owned-database auth run `20261217T192011Z-b981d0d5` passed 13/13. The accepted full `pnpm verify:m1` run `20261218T082251Z-c19dfcfb` passed on source `6a4a8da890d3a818154bc6830bd54cfe97249bd4` with Node 24.24.0 Alpine, all host regressions and cleanup.

The full-gate failures exposed additional bounded setup/readiness budgets:

| Path | Evidence | Applied test limit | Final proof |
|---|---|---|---|
| M2C integration seed in `beforeAll` | Focused 30-second run timed out after module compilation, listener start and ownership checks; 120-second focused run passed 5/5 in 115.60 seconds including import and tests | 120 seconds for that hook only | Full exact-source M1 Stage 3 PASS and alternate-order M2C 5/5 |
| M1A safety ownership probe | 10-second hook timed out during nested Vitest startup; focused forged/missing/foreign proof case passed with bounded 60-second setup | 60 seconds for that setup hook | Exact-source full M1 harness safety 13/13 |
| M1 Stage 4 API readiness | Previous 25-second first readiness probe failed after successful migration and repeated seed; focused 90-second stage passed readiness, persistence, spoofed-IP 429 and database-down 503 | 90 seconds for the two bounded readiness probes | Exact-source full M1 Stage 4 PASS |

No retry-to-green, skipped assertion, reduced password cost, or weakened security control was introduced. All earlier failed full-gate logs remain in this directory. The exact-source full committed command is the acceptance result; focused passes are supporting evidence only.
