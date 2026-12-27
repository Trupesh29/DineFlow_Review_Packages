# R03 Consolidated Findings Register

## Final status — 2026-12-14

Final evidence and run manifests are in [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md). Older observations below are retained as historical state from before stabilization.

### R03-F001 — Local startup and database selection

- **Priority / final status:** P1, **CLOSED**.
- **Correction:** `.env` loads only in development; database commands require an explicit `DATABASE_URL`; `PrismaService` no longer defaults to legacy `dineflow_dev`; `pnpm dev:local` validates Ramanam and starts all four services.
- **Verification:** fresh PowerShell process reached API and same-origin proxy readiness 200; Brave displayed Guest API Ready and `/ops/login`; database identity and seven migrations were read-only verified. The non-elevated sandbox TCP timeout and successful authorized local run are both preserved.
- **Evidence:** [startup acceptance](evidence/startup-elevated-20261214T220814/acceptance.json), [startup output](evidence/startup-elevated-20261214T220814/pnpm-dev-local.log), and [M1 manifest](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/manifest.json).

### R03-F002 — Historical timing and fixture-cleanup failure

- **Priority / final status:** P2, **HISTORICAL FAILURE NOT REPRODUCED; NON-BLOCKING RESIDUAL RISK**.
- **Evidence:** the historical timeout, FK residue and retry count discrepancy remain preserved. The final standalone integration run passed 36/36 in 50.37s; M1 Stage 3 passed 36/36 in 38.22s; the explicit M2D-before-M2C ordering probe passed 9/9 with cleanup PASS. Retry assertions/timeouts were not changed or weakened.
- **Remaining risk:** three `pg@8` warnings about overlapping `client.query()` calls remain in each full integration run. The earlier menu transaction's concurrent queries were made sequential, and the outbox pause now waits for in-flight dispatch, but remaining warning call sites/root cause were not isolated. Monitor under constrained load and before any future `pg@9` upgrade.
- **Evidence:** [final integration log](evidence/final-regression-20261214T221207/integration-tests.log), [M1 log](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/verify-m1.log), [order probe manifest](evidence/R03_order_probe_20261214T164609Z-9ffbafe3.json).

### R03-F003 — Owner menu catalog responsive clipping

- **Priority / final status:** P3, **CLOSED**.
- **Correction:** contain the table's minimum width in its own overflow region; preserve controls and approved tokens; move the split editor to `xl`; switch the mobile navigation breakpoint to `lg` and ensure touch targets meet 44px.
- **Verification:** 320/390/768/779/1024/1440/1920 screenshots and metrics show no page-level overflow; Availability is reachable by table scrolling; keyboard and touch filtering pass; no page errors.
- **Evidence:** [responsive results](evidence/owner-responsive-after-20261214T164647Z-70513300/results.json), before and after screenshots under `evidence/owner-responsive-*`.

## Historical register before final stabilization

## R03-F001 — Normal API startup does not load the documented `.env`

- **Priority / status:** P1, confirmed; persistent target/schema portion resolved, documented startup remains blocked.
- **Domain / roles:** Runtime reproducibility; all roles.
- **Expected:** Copy `.env.example` to ignored `.env`, run the documented `pnpm dev:api`, and start against current Ramanam without silently using `dineflow_dev`.
- **Observed:** `.env` exists, is Git-ignored, and targets `dineflow_ramanam` / `ramanam`. The owner-approved backed-up M2D migration is applied, and `/api/v1/health/ready` returns `ready / database: up`. But bare `pnpm dev:api` in a fresh process starts `node --watch dist/main.js` and repeatedly restarts because the API requires `DATABASE_URL`; the package script and API do not load `.env`. Importing `.env` into the PowerShell process before starting succeeds. The README describes copying `.env` then starting services, but not that import step. The default Prisma fallback still names `dineflow_dev`.
- **Source/config:** `README.md:60,111`; `apps/api/package.json:7`; `apps/api/src/config/env.ts:45-50`; `apps/api/prisma.config.ts:10-12`; `.env.example`.
- **Reproduction:** In a fresh PowerShell process at `F:\DineFlow`, run `pnpm dev:api`. Observe watch restarts and no API listener. Then import `.env` key/value pairs into the process environment and rerun; Nest starts at `127.0.0.1:3000`, browser health is HTTP 200, and the Ramanam guest menu loads.
- **Impact:** A developer following the documented setup cannot reproduce a clean startup; alternative fallback configuration risks the wrong database. Current running local processes are working only because environment was imported manually.
- **Smallest recommendation:** Add a safe, repository-supported `.env` loading step to the local API command/setup and remove or guard the misleading Prisma fallback for normal development. Keep test DB selection separate. No code or README correction was made in this review.
- **Regression:** From a fresh shell with only `.env` present, run the documented startup; assert the configured database identity is `dineflow_ramanam`, readiness is HTTP 200, and guest/ops routes are reachable. Confirm missing config fails once with a clear error rather than a watch loop.

## R03-F002 — Integration suite had one slow-run timing/fixture failure

- **Priority / status:** P2, intermittent; not reproduced by the fresh continuation run.
- **Domain:** Test reliability.
- **Source:** `apps/api/src/modules/sessions/tests/m2b.int.test.ts` (outbox retry assertion near the recorded line 515), M2C cleanup and the outbox dispatcher.
- **Expected:** Serial complete PostgreSQL integration run passes reliably without cross-file cleanup residue or timing-dependent retry counts.
- **Observed:** Historical run `20261214t113238z` had hook/test timeouts, FK residue, and `retried = 2` instead of `1`; the subsequent accepted run `20261214t114007z` passed 36/36. Fresh R03 run `20261214T130204Z-dea35438` also passed 36/36 on owned DB `dineflow_verify_int_20261214t130204z_dea35438` in 56.53s, exit 0. It showed three `pg` deprecation warnings. No controlled slow-load reproduction or root cause was established.
- **Recommendation:** Preserve the failing run and investigate dispatcher timer interaction, explicit dispatch, retry timing, fixture isolation and cleanup under controlled constrained load. Do not weaken assertions or increase timeouts without root cause.
- **Regression:** Repeat the complete command under representative load with per-file output; verify one retry, no residue, and cleanup after all M2D fixtures exist.

## R03-F003 — Owner menu table overflows at a narrow viewport

- **Priority / status:** P3, confirmed visual usability issue; saved screenshot unavailable.
- **Domain / role:** Frontend responsive layout; Owner.
- **Route:** `/ops/owner` → Menu catalog.
- **Source:** `apps/operations/src/features/owner-config/MenuCatalogPanel.tsx:233-241`.
- **Expected:** At narrow/tablet widths, catalog columns and their controls remain reachable without page-level horizontal overflow obscuring content.
- **Observed:** At a 779×858 Brave window, the page displayed a horizontal scrollbar and the Availability column was clipped at the right edge until horizontal scroll. The browser screenshot was inspected during the session but not stored as a binary artifact.
- **Reproduction:** Open Owner → Menu catalog at a 779px-wide browser window; inspect the bottom horizontal scrollbar and rightmost Availability cells.
- **Root cause:** Catalog table's intrinsic column widths exceed the available main content area at this viewport; the UI exposes horizontal scrolling rather than a narrow-width row/card treatment.
- **Smallest recommendation:** Provide a responsive row/card or contained horizontal-scroll treatment that leaves actions discoverable. Preserve the existing DineFlow theme and tokens.
- **Regression:** Recheck 320, 390, 768, 1024, 1440 and 1920 CSS-pixel widths, keyboard access, and touch-target reachability; retain viewport screenshots.

## Approved scope / non-findings

- Public landing remains an explicitly deferred P2 foundation shell.
- Cashier settlement/receipts, Restaurant Pulse, analytics and exception workflows remain future scope and are not reported as defects.
- Prior accepted F-B02/F-B03, G03–G05 and M1/M2D baseline results are not reopened. No new architecture rewrite or infrastructure replacement is supported by this evidence.
