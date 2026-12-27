# R03 Continuation Results

> **Historical snapshot:** this document records the state before final R03 stabilization. Its earlier conditional verdict and findings are superseded by [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md), which records the committed corrections and final independent regression results. The original observations below are retained to preserve review history.

**Review date:** 2026-12-14 (Asia/Kolkata)  
**Accepted application checkpoint:** `df54fb338905f1c59366d964d0d95ac96ca0fb55`  
**Current repository HEAD:** `aa8ad438924429be15c887c492954408bd28218b` (R03 documentation checkpoint; no application source edits in this continuation)

This continuation updates the preliminary findings in this directory. It does not replace the earlier historical test results or claim a complete M0–M2D product audit.

## Persistent Ramanam readiness

- The ignored root `.env` exists and is Git-ignored. Its sanitized target is PostgreSQL `127.0.0.1:5434/dineflow_ramanam`, dataset `ramanam`.
- Owner authorization was given to apply the committed M2D additive migration after a verified backup. Backup: `F:\DineFlow\.verification-cache\R03\backups\dineflow_ramanam-R03-20261214-174652.dump` (113,080 bytes; readable validation completed before migration).
- `dineflow_ramanam` now reports `current_database() = dineflow_ramanam`, DB role `dineflow`, restaurant `ramanam | Ramanam`, and all 7 current migrations complete. The six pre-existing migration checksums matched committed SQL before the additive M2D migration. The new migration is `20261214090000_m2d_service_requests`.
- Post-migration counts remain zero for `orders`, `dining_sessions`, and `service_requests`. `dineflow_dev`, `dineflow_test`, and the M1A database were not migrated, reset, seeded, or deleted.
- The actual API `/api/v1/health/ready` returned HTTP 200 with `{"status":"ready","database":"up"}`. The public Ramanam QR route showed table T1, Main Hall, and all 106 catalog items. No guest bootstrap or visit was created on the persistent DB.

## Runtime startup result

The README tells the operator to copy `.env.example` and then run `pnpm dev:api`. In a fresh process, `pnpm dev:api` does not load `.env`; the API `validateEnv()` requires `DATABASE_URL` and Node watch mode repeatedly restarted the process. The API starts successfully only after the ignored `.env` entries are imported into the PowerShell process environment. That local-only workaround was used without printing or changing credentials. The direct command therefore remains unreproducible as documented; this is the remaining R03-F001 blocker.

The existing Vite dev servers were already running and were confirmed in Brave at `http://127.0.0.1:5175/` and `http://127.0.0.1:5174/ops/login`. Duplicate `pnpm dev:guest` / `pnpm dev:ops` attempts were correctly refused by their Vite PID locks. With the API started against `.env`, the guest root changed from “Checking” to “API Ready” and the real QR menu loaded. The earlier run-owned review proxy was removed after its review run. For the current local environment, `dineflow-local-proxy` was started from `infrastructure/verification/nginx-http.conf.template`, replacing the Docker host upstream with `192.168.65.254`; the config and built assets were mounted read-only. Through `http://127.0.0.1:8080`, the browser showed the guest root and `Connected to API (DB: up)`, the Operations login page, API readiness JSON (`ready`, database `up`), and a valid Socket.IO polling handshake (`0{...}` with `upgrades:["websocket"]`). The earlier review proxy's IPv6 upstream failures motivated this local IPv4 binding. This confirms current same-origin browser routing and the Socket.IO HTTP handshake, but not WebSocket event delivery or automatic proxy startup. The proxy remains running for owner inspection. The guest root screenshot was visually captured in the browser session but was not written as a binary artifact; saved screenshot evidence remains incomplete.

## Manual product workflows observed

All writes below used the uniquely named disposable Ramanam review database `dineflow_verify_r03_20261214t123641z_c992bc8`, never persistent Ramanam.

- **Canonical T1 visit:** waiter opened the table; guest browsed the real menu, submitted two Masala Dosas at ₹170 each plus Sweet Fresh Lime Soda at ₹80, and the waiter approved after verifying the displayed reference. Waiter POS added Filter Coffee at ₹80. The approved guest then submitted Thatte Idli at ₹210; waiter accepted it. Kitchen routed the four lines to the correct stations, marked them READY, and waiter served each. Guest status updated through the connected browser workflow.
- **Financial state before disposable DB cleanup:** three accepted orders, four accepted lines, four READY and served kitchen tasks, zero ready/unserved tasks, four bill items, one DRAFT Bill, subtotal 71,000 paise, CGST 1,775 paise, SGST 1,775 paise, total 74,550 paise (₹745.50). WATER was completed, BILL remained open, and T1 was CLOSING. This is the actual DB proof captured before cleanup; it is not a persistent Ramanam record.
- **T2 isolation:** a second guest browser and waiter-created T2 visit submitted one Masala Dosa. The Dosa station showed T2, advanced it to READY, and waiter served it; the guest saw the served state. T2 WATER was completed while T1 BILL remained open and T1 remained CLOSING. UI/data isolation across those orders and requests was observed. Independent bill totals and checking out one table while the other remained active were not verified.
- **Waiter and kitchen sign-in:** `waiter@ramanam.demo` and `kitchen@ramanam.demo` reached their role workspaces. Waiter saw distinct T1/T2 operational work. Kitchen saw the T2 dosa task. A waiter direct visit to `/ops/kitchen` and `/ops/owner` redirected to `/ops/forbidden` with the role restriction message.
- **Owner sign-in and disposable configuration:** owner reached the workspace. The UI showed 106 items, 104 available, 0 sold out, and 2 PRICE_REQUIRED. Rasam price changed ₹160→₹161→₹160; Tomato Soup changed Available→Sold out→Available. In disposable configuration, an area/table was created, capacity edited, QR rotated (old QR rejected), then the table was disabled. Vikram Singh's Dosa station assignment was removed and restored. Audit entries and settings were viewed; tax settings were not changed. Reload preserved the configuration state before the entire disposable database was dropped.
- **Manager:** manager sign-in reached the Owner & Manager shell, but the API/UI displayed that M2A configuration requires `admin:manage` (Owner role). The permission boundary was explicit.
- **Cashier:** cashier sign-in succeeded. The workspace displayed Billing queue, Transactions, and Receipts navigation, but the body contained only the workspace header/authorization notice and no queue rows or actions. Settlement and receipts remain deferred; this observation does not classify deferred settlement as a defect.
- **Read-only normal-site checks after persistent migration:** guest root showed API Ready; the real Ramanam T1 QR showed Ramanam / Authentic South Indian and the 106-item menu; operations login page loaded; an unauthenticated direct `/ops/owner` visit returned to `/ops/login`. These checks did not sign in or create sessions on persistent Ramanam.

## Reliability and performance

- Fresh complete `pnpm test:int` run `20261214T130204Z-dea35438` used disposable DB `dineflow_verify_int_20261214t130204z_dea35438`: 6 files, 36/36 passed, exit 0, 56.53 seconds. The prior slow failing run and its retry-count/FK residue evidence remain preserved as R03-F002. The fresh run did not reproduce the failure; three `pg` deprecation warnings about `client.query()` while another query was executing appeared. No timeout or assertion changes were made.
- Local-only HTTP timing sample, 10 serial requests per URL, from the active development runtime. These are request/response samples on this machine, not browser paint metrics or production benchmarks:

  | Request | HTTP | Response bytes | Min | Median (p50) | Max (p95 of 10) |
  |---|---:|---:|---:|---:|---:|
  | API `/health/ready` | 200 | 73 | 5.1 ms | 8.1 ms | 151.5 ms |
  | Guest menu for real T1 QR | 200 | 74,556 | 20.3 ms | 27.8 ms | 64.9 ms |
  | Guest route HTML | 200 | 565 | 5.1 ms | 6.1 ms | 77.0 ms |
  | Operations login HTML | 200 | 577 | 5.4 ms | 8.2 ms | 24.5 ms |

  The previously tried menu request without a QR query was rejected with `INVALID_QR` as designed; it was not used in the timing table. Order/acceptance/kitchen/serving and connected-event latency were not timed.

## Responsive finding and limits

At the Brave window's 779×858 viewport, the Owner menu catalog displayed a horizontal scrollbar and clipped the right edge of the Availability column. The screenshot was visually inspected in the browser tool but was not saved as a binary evidence file. Source inspection points to the table wrapper at `apps/operations/src/features/owner-config/MenuCatalogPanel.tsx:233-241`; the root cause requires a UI correction/retest to confirm. Record as R03-F003, P3, confirmed responsive usability issue.

This continuation did not finish all owner forms (new category/dish, variants/modifiers), invalid-credential and expired/revoked-session browser recovery, every requested negative race, service failure/restart recovery, cashier settlement (deferred), all six responsive widths, keyboard/focus/accessibility measurements, full visual-board comparison, per-workflow performance, checkout isolation between T1/T2, or a new M1A compatibility run. Prior M1A freeze evidence remains accepted and was not reopened.

## Cleanup and working tree

Review run `20261214T123601Z-ba191015` cleaned its setup-failure database automatically. Run `20261214T123641Z-c992bc8d` remained marked RUNNING after the orchestration session exited before its cleanup handler completed. Its manifest and resident DB marker both named the same unique run and disposable DB; that DB and the run-specific Nginx container were then removed manually under the task's cleanup authorization. The manifest now records manual reconciliation; evidence logs and config remain preserved. Final inventory contains no `dineflow_verify_r03_*` DB and no run-specific R03 Nginx container. Persistent dev/test/M1A and unrelated HealthLens/DataVision containers were left running. The API (started with imported `.env` values), pre-existing Vite dev servers, and `dineflow-local-proxy` remain running for owner inspection. Docker inventory showed the proxy bound to `127.0.0.1:8080`, plus healthy dev/test/M1A PostgreSQL containers. Final read-only Ramanam query returned database `dineflow_ramanam`, restaurant slug `ramanam`, 7 completed migrations, and zero orders, dining sessions, or service requests.

The pre-existing untracked `Ramanam_Menu.pdf` was preserved. No application source, migrations, lockfiles, accepted tags, or historical evidence screenshots were modified.
