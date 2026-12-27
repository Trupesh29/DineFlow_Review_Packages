# R03 Stabilization and Final Acceptance

**Review date:** 2026-12-14 (Asia/Kolkata)  
**Application source commit:** `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`  
**Final verdict:** **R03 STABILIZATION COMPLETE — M0–M2D integrated product verified within the tested scope, normal local startup reproducible, confirmed material findings resolved, and remaining limitations documented. READY FOR OWNER ACCEPTANCE.**

This is the final R03 acceptance supplement. It supersedes the earlier conditional readiness snapshot in this directory. Historical exploratory notes and earlier failed-run evidence remain preserved.

## Accepted scope and source changes

The final source commit contains 28 reviewed files. No migration SQL, dependency lockfile, or frozen M1/M2 tag was changed. The pre-existing untracked `Ramanam_Menu.pdf` remains untouched.

- **Local runtime:** added a development-only `.env` loader and `pnpm dev:local`. It validates the exact `127.0.0.1:5434/dineflow_ramanam` target, starts API/Guest/Operations/same-origin proxy, refuses occupied ports without stopping their owners, and shuts down only its child process tree on Ctrl+C. `PrismaService` no longer falls back to `dineflow_dev`; Prisma CLI requires an explicit database URL for database commands, while database-free generation uses a sentinel URL. Root README now directs developers to the consolidated startup command.
- **Proxy and seed safety:** local proxy forwarding derives client IP from the accepted socket peer, overwrites caller-supplied forwarding headers, routes HTTP/API/Socket.IO, and supports WebSocket upgrades. The seed wrapper loads only development configuration, invokes the compiled seed, and propagates its exit status. The committed M1 harness rejected missing seed opt-in, missing demo password and an unapproved DB target.
- **Menu transaction:** `apps/api/src/modules/menu/menu.service.ts` now performs category and kitchen-station reads sequentially inside the existing interactive transaction. The previous concurrent `Promise.all` used the same PostgreSQL transaction client twice at once and triggered `pg@8` concurrent-query deprecation warnings. Restaurant-scoped filters, role authorization, category/station validation, availability, `PRICE_REQUIRED`, price/version logic and persisted order snapshots were not broadened or rewritten. The complete M2 browser workflow verifies owner creation, reload persistence, guest/POS propagation and manager denial.
- **Outbox/test isolation:** pausing polling now waits for an in-flight dispatch, clears automatic pending work, and suppresses automatic retries while paused. Security tests can still request an explicit paused dispatch for their positive-control assertion. Existing retry/lease assertions remain intact. The R03 order probe ran M2D before M2C against an owned DB and passed 9/9 with cleanup PASS.
- **Responsive owner and kitchen UI:** the shell switches from desktop sidebar to mobile navigation at `lg`, keeps mobile navigation controls at least 44px, and constrains the owner catalog table to its own horizontal scroll region. The catalog's two-panel editor moves to `xl`; inner elements have `min-w-0`. Kitchen action/station controls use the approved `--df-control-kitchen` token as their actual minimum height.
- **Integrated E2E:** the M2A owner browser workflow creates unique fixtures for category/dish/variant/modifier checks and verifies persistence plus guest/POS visibility. M2D now verifies two-table bill isolation and writes durable Socket.IO frame traces and mobile KDS evidence.

## Findings status

| Finding | Final status | Basis |
|---|---|---|
| R03-F001 — fresh local startup and safe DB selection | **CLOSED** | Clean PowerShell invocation of `pnpm dev:local` loaded ignored `.env`, connected to Ramanam, returned API/proxy readiness 200, rendered Guest and Operations pages, and shut down only owned services. The separate non-elevated sandbox attempt timed out connecting to Docker's TCP-mapped PostgreSQL port; the same command passed when run through the explicitly authorized local Docker/database access path. This was execution isolation, not a product failure. |
| R03-F002 — historical slow-run timing/fixture issue | **BOUNDED; NON-BLOCKING RESIDUAL RISK** | The historical timeout/retry-count/FK-residue failure remains unreproduced and its evidence is retained. Final full integration runs passed 36/36 twice (the standalone final run and M1 Stage 3); the M2D-before-M2C probe passed 9/9. Three `pg@8` concurrent-query deprecation warnings still appear in each full integration run. Their remaining call sites/root cause were not isolated. No assertions or timeouts were weakened. |
| R03-F003 — owner catalog clipping at 779px | **CLOSED** | Genuine before/after screenshots and browser metrics cover 320, 390, 768, 779, 1024, 1440 and 1920 CSS px. There is no document/body horizontal overflow; the Availability column is reachable through the catalog's own scroll area; keyboard and touch filtering pass. Mobile navigation targets are 44px high and do not overlap. |

The F002 warning is recorded as a bounded residual risk rather than an acceptance blocker because this checkpoint's complete host and clean-container regressions passed, the historical failing run is preserved, and no acceptance assertion was removed or relaxed. Continue to monitor the warnings before a future `pg` major upgrade and under constrained test load.

## Committed regression results

| Command / stage | Result | Evidence |
|---|---|---|
| `pnpm typecheck` | PASS, exit 0 | [log](evidence/final-regression-20261214T221207/typecheck.log) |
| `pnpm lint` | PASS, exit 0 | [log](evidence/final-regression-20261214T221207/lint.log) |
| `pnpm build` | PASS, exit 0; Operations bundle warning at 536.94 KB | [log](evidence/final-regression-20261214T221207/build.log) |
| `pnpm test` | PASS: API 27, Guest 1, Operations 1 (29 total), exit 0 | [log](evidence/final-regression-20261214T221207/unit-tests.log) |
| `pnpm test:dev-config` | PASS: 7/7, exit 0 | [log](evidence/final-regression-20261214T221207/dev-config-tests.log) |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS: 11/11, including live forged-context rejection, exit 0 | [log](evidence/final-regression-20261214T221207/harness-safety.log) |
| `NODE_OPTIONS=--trace-deprecation pnpm test:int` | PASS: 6 files, 36/36, 50.37s, exit 0; three deprecation warnings | [log](evidence/final-regression-20261214T221207/integration-tests.log) |
| `pnpm verify:m2:browser` | PASS: 4/4 M2A/M2B/M2C browser tests, exit 0; cleanup PASS | [manifest and screenshots](evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/) |
| `pnpm verify:m2d:ramanam` | PASS: 1/1 connected M2D browser workflow, exit 0; cleanup PASS | [manifest and screenshots](evidence/committed-runs/M2D_RAMANAM-20261214T164517Z-a2a3c426/) |
| M2D-before-M2C order probe | PASS: 9/9, exit 0; cleanup PASS | [manifest](evidence/R03_order_probe_20261214T164609Z-9ffbafe3.json) |
| `pnpm verify:r03:owner-responsive` | PASS at all seven widths; cleanup PASS | [results](evidence/owner-responsive-after-20261214T164647Z-70513300/results.json) |
| `pnpm verify:m1` | **PASS, exit 0**; Node 24.24.0 clean install; all stages PASS | [manifest, log and screenshots](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/) · [captured command log](evidence/final-regression-20261214T221207/verify-m1.log) |

The M1 run ID is `20261214T164727Z-6e06b7b8`, on source commit `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`. Its committed manifest records Node `24.24.0-alpine`, pnpm `11.29.1`, all required stages PASS and cleanup `ok: true`: 13 owned processes, one owned Docker network and four run-owned databases removed. The final port inventory showed ports 3000, 3011, 3012, 5174, 5175, 8080 and 8443 free. The M1A suite passed 4/4 unit/component, 3/3 integration and its Socket.IO reload/disconnect/reconnect browser scenario; API restart persistence retained both records.

## Runtime, data and workflow proof

### Local startup

From a fresh PowerShell process, `pnpm dev:local` loaded the ignored root `.env` without manual variable import and validated `127.0.0.1:5434/dineflow_ramanam`. The read-only database proof returned `current_database=dineflow_ramanam` and seven completed migrations. The API and same-origin proxy readiness endpoints both returned HTTP 200. Brave displayed the Guest root as **API Ready / Connected to API (DB: up)** and loaded `/ops/login` from the same origin. The login preview cards were explicitly labelled “Illustrative product preview”; they were not treated as live table state. The command's Ctrl+C shutdown and M1 preflight confirmed the app ports were free afterward.

The default sandbox process initially received `ETIMEDOUT` reaching the host-mapped PostgreSQL port; Docker container health and an in-container read-only psql query were healthy. Through the already-authorized elevated local access path, the exact same committed command started successfully. Both logs are retained: [sandbox-isolated attempt](evidence/startup-reproduction-20261214T220537/pnpm-dev-local.log), [successful startup output](evidence/startup-elevated-20261214T220814/pnpm-dev-local.log), and [sanitized acceptance record](evidence/startup-elevated-20261214T220814/acceptance.json). README now documents `pnpm dev:local` as the normal startup. The individual `pnpm dev:api` remains available but is not the documented all-services/proxy startup.

**Start:** from `F:\DineFlow`, ensure DineFlow PostgreSQL containers are running (`pnpm db:up` if needed), then run `pnpm dev:local`.  
**Stop the app services:** press Ctrl+C in that command's PowerShell window. This stops only the four child services it started; it leaves database containers running.

### Database and two-table financial isolation

All destructive/browser verification used distinct harness-owned databases on the test/M1A ports. Post-run read-only Ramanam proof remained: seven migrations; 0 orders, 0 dining sessions, 0 service requests, 0 operational events and 0 outbox rows. No test, seed or migration targeted persistent `dineflow_ramanam`, legacy `dineflow_dev`, persistent `dineflow_test`, or the M1A baseline database.

The final M2D owned run produced two independent `DRAFT` Bills and kept both sessions in `CLOSING`:

| Table | Accepted orders | Served tasks | Bill items | Subtotal | CGST | SGST | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| T1 | 3 | 4 | 4 | 71,000 paise | 1,775 paise | 1,775 paise | **74,550 paise** |
| T2 | 1 | 1 | 1 | 17,000 paise | 425 paise | 425 paise | **17,850 paise** |

The DB proof also records four accepted orders, five ready-and-served tasks, zero ready/unserved tasks, five BillItems, two Bills, one completed WATER request and two open BILL requests. The workflow stopped at BILL/CLOSING; no M2E settlement was attempted. Full proof is in the [committed M2D manifest](evidence/committed-runs/M2D_RAMANAM-20261214T164517Z-a2a3c426/manifest.json).

### Real WebSocket and M1A compatibility

The M2D browser test listens to Playwright's actual `page.on('websocket')` event for `/socket.io/` and records received WebSocket frames, rather than treating a polling handshake or advertised upgrade as delivery. Waiter, Kitchen, Guest T1 and Guest T2 all connected and received authorized event frames including `kitchen.task.started`; the positive-control events and trace are preserved in [m2d-socket-event-trace.json](evidence/committed-runs/M2D_RAMANAM-20261214T164517Z-a2a3c426/screenshots/m2d-socket-event-trace.json). M2D integration assertions additionally cover room isolation, station authorization, revocation, expired credentials and rejected reconnection. The M1A browser E2E observed Socket.IO delivery, forced reconnect, reload and persisted state after API restart.

### Responsive evidence

The 779px before screenshot reproduces the prior clipped catalog. The after screenshots cover all required widths: [320px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-320.png), [390px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-390.png), [768px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-768.png), [779px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-779.png), [1024px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-1024.png), [1440px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-1440.png), [1920px](evidence/owner-responsive-after-20261214T164647Z-70513300/screenshots/owner-menu-1920.png). At every size document/body widths equal the viewport; at 320 and 390 the table itself scrolls within its panel so Availability actions are reachable. Keyboard Enter and Playwright touch `.tap()` activate the Available filter. The result artifact records zero page errors. Kitchen Start touch size is at least 44×44 at 390px, and tap activation passes in the M2D run.

## Residual limits and scope boundary

- R03-F002 retains the earlier failing run and three current `pg@8` concurrent-query deprecation warnings. Two full 36-test runs and the M2D→M2C 9-test order probe pass; this review did not root-cause the remaining warnings or reproduce the historical timeout.
- The public landing page remains the explicitly deferred P2 foundation shell. Cashier settlement/receipts remain M2E scope; Restaurant Pulse/analytics and exception workflows remain later approved scope. No settlement, payment, new business policy, M2E work, R03 tag or remote push was started.
- Full performance benchmarking and exhaustive cross-role failure injection were not repeated. Existing accepted evidence and the final tests above cover the material M0–M2D integration gates within their tested scope.
- Existing tags `m1-foundation-verified`, `m2b-verified`, `m2c-verified` and `m2d-verified` are unchanged. No application source changed after commit `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`. The evidence/documents are committed separately after this run; the pre-existing `Ramanam_Menu.pdf` remains untracked and preserved.

## Evidence index

- [Final regression logs](evidence/final-regression-20261214T221207/static-results.json)
- [M1 full harness, log and screenshots](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/)
- [M2A–M2C browser run and screenshots](evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/)
- [M2D full workflow, DB proof, screenshots and WebSocket trace](evidence/committed-runs/M2D_RAMANAM-20261214T164517Z-a2a3c426/)
- [Owner responsive results and screenshots](evidence/owner-responsive-after-20261214T164647Z-70513300/results.json)
- [Historical R03 continuation and failure evidence](10_CONTINUATION_RESULTS.md)
