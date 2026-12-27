# Tests, Performance and Infrastructure Review

> **Continuation update.** Local runtime and the fresh integration result are recorded in [10_CONTINUATION_RESULTS.md](10_CONTINUATION_RESULTS.md). Persistent Ramanam is migrated and ready. Guest, Operations, API and the same-origin proxy were verified in a browser; bare `pnpm dev:api` still does not load `.env`, so F001 remains open until the documented startup is reproducible.

## Executed

- `pnpm test`: exit 0, 27/27 (25 API, 1 guest, 1 operations).
- `pnpm test:int`: run `...114007z...`, exit 0, 36/36 across six files. Earlier run `...113238z...` timed out and saw a retry assertion 2 instead of 1; kept as R03-F002.
- `node scripts/verification/harness-safety.test.mjs`: exit 0, 11/11 with Docker authorization. Initial unprivileged run failed for Docker pipe access, not for an assertion.
- `pnpm verify:m2:browser`: `20261214T120322Z-07cd97e2`, 3/3, cleanup PASS.
- `pnpm verify:m2d:ramanam`: `20261214T120404Z-cd36e675`, 1/1, DB proof and cleanup PASS.

## Infrastructure/readiness

- Docker compose defines PostgreSQL 17 dev and test on localhost ports 5434/5435. Other projects’ containers were left untouched.
- Current continuation runtime: API, guest, Operations and `dineflow-local-proxy` are running. The proxy uses a local IPv4 upstream and read-only build/config mounts. Browser proof includes guest API/database ready, Operations login, readiness JSON and a Socket.IO polling handshake. In a fresh shell, `pnpm dev:api` still fails to load ignored `.env`; startup required process-local environment import. Prisma config fallback still targets `dineflow_dev`, so startup reproducibility and default-target safety remain R03-F001.
- No remote CI run is claimed. The accepted Node 24.24.0 M1 run remains attributed to `df54fb3`; no current R03 full M1 rerun was needed.
- A small local serial HTTP timing sample is recorded in [10_CONTINUATION_RESULTS.md](10_CONTINUATION_RESULTS.md); it is not a production benchmark. Transactional workflow latency, browser paint, connected-event propagation and representative load were not measured, so no broad performance claim is made.
- M1A engineering spike source/workspace separation was inspected; no production app imports were found by architecture boundary review, but its separate DB runtime was not started in R03.

The current local timing sample covered ten serial HTTP requests each for readiness, valid Ramanam menu, guest route HTML, and operations login HTML. Full browser workflow timing and connected-event latency were not measured. `pnpm verify:m1` / M1A compatibility was not rerun; accepted frozen evidence remains in force.
