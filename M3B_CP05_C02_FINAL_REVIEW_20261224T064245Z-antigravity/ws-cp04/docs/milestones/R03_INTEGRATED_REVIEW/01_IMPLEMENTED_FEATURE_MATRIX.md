# Implemented Feature Matrix

## Final stabilization action-level matrix — 2026-12-14

This matrix is authoritative for the final R03 acceptance checkpoint `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`. Detailed evidence, cleanup manifests, limitations and commands are in [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md).

| Surface / role | Final observed behavior | Status | Evidence |
|---|---|---|---|
| Local runtime | Fresh PowerShell `pnpm dev:local` loads ignored `.env`, validates the Ramanam target, starts API/Guest/Operations/proxy; API and proxied readiness return 200; Ctrl+C cleans owned processes. | **PASS** | [startup record](evidence/startup-elevated-20261214T220814/acceptance.json) |
| Guest public root | Same-origin root shows “API Ready” and “Connected to API (DB: up)” when backend is ready. | **PASS** | Final Brave inspection; M1 foundation browser run |
| Operations login | Same-origin `/ops/login` renders the staff form. Preview cards are labelled illustrative, not live floor state. | **PASS** | Final Brave inspection; [M1 screenshots](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/screenshots/) |
| Owner configuration | Category, dish, variant and modifier creation persists across reload and reaches guest/POS catalogs; owner is authorized and Manager is denied `admin:manage`. | **PASS** | [M2 browser run](evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/manifest.json), first two scenarios |
| Guest/waiter ordering and POS | QR guest order verification/promotion, additional order, POS, rejection/withdrawal and guest isolation pass. | **PASS** | [M2 browser run](evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/manifest.json) |
| Kitchen, service and connected delivery | Two independent visits progress through kitchen preparation, serving, WATER and BILL/CLOSING. Authenticated WebSocket frames reach waiter, kitchen and each guest; touch KDS actions meet 44px. | **PASS** | [M2D manifest](evidence/committed-runs/M2D_RAMANAM-20261214T164517Z-a2a3c426/manifest.json) and screenshots/event trace |
| T1/T2 bills | T1 subtotal/CGST/SGST/total = 71000/1775/1775/74550 paise; T2 = 17000/425/425/17850 paise. Separate orders, tasks, BillItems and Bills are asserted. | **PASS** | [M2D DB proof](../../evidence/verification-runs/M2D_RAMANAM/20261214T164517Z-a2a3c426/manifest.json) |
| Owner responsive catalog | No page-level horizontal overflow at 320, 390, 768, 779, 1024, 1440 or 1920px; Availability remains reachable within catalog scroll; keyboard/touch filter passes. | **PASS** | [responsive results](evidence/owner-responsive-after-20261214T164647Z-70513300/results.json) and screenshots |
| M1A compatibility | M1A unit 4/4, integration 3/3, realtime browser Socket.IO reconnect/reload and API restart persistence pass from the full M1 harness. | **PASS** | [M1 manifest](evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/manifest.json) |
| Reliability | Final complete integration runs pass 36/36; M2D-before-M2C order probe passes 9/9. Historical timeout remains unreproduced; three concurrent-query deprecation warnings remain. | **PASS WITH DOCUMENTED RESIDUAL RISK** | [integration log](evidence/final-regression-20261214T221207/integration-tests.log), [order probe](evidence/R03_order_probe_20261214T164609Z-9ffbafe3.json) |
| Cashier settlement/receipts, public landing expansion and analytics | Not part of the M0–M2D accepted scope; remain future authorized milestone work. | **DEFERRED BY APPROVED SCOPE** | Blueprint and milestone decisions |

## Historical continuation action-level matrix (superseded by the final matrix above)

This action-level matrix supersedes the coarse snapshot below for current status. `10_CONTINUATION_RESULTS.md` records the workflow and environment details. Writes were performed only in the owned disposable Ramanam database unless explicitly marked read-only.

| Role | Route | User action | Expected behavior | Observed result / status | Evidence |
|---|---|---|---|---|---|
| Public | `/` | Open public root | Explain product entry and deferred public landing | Foundation page disclosed P2 deferral; **DEFERRED BY APPROVED SCOPE** | Browser on `:5175`; R03 continuation |
| Guest | `/guest/table/:qrId` | Open real persistent T1 QR and browse menu | Resolve Ramanam/T1 and render active menu without creating a visit | Ramanam, Main Hall T1, 106 menu items; DB visit/order counts stayed zero; **PASS (read-only)** | Browser + persistent DB query |
| Staff | `/ops/login` | Load sign-in form | Present staff sign-in and server-determined role routing | Form loaded; **PASS** | Browser on `:5174` |
| Staff, unauthenticated | `/ops/owner` | Navigate directly to protected route | Deny unauthenticated workspace access | Returned to `/ops/login`; **PASS** | Browser on `:5174` |
| Waiter | `/ops/waiter` | Sign in and view floor/session work | Render authorized waiter scope and active sessions | Login succeeded; T1/T2 operations were isolated in disposable stack; **PASS (observed workflow)** | R03 review browser run |
| Waiter | `/ops/waiter` | Attempt `/ops/kitchen` and `/ops/owner` | Deny workspaces outside waiter role | Both redirected to `/ops/forbidden`; **PASS** | R03 review browser run |
| Waiter | `/ops/waiter` | Open T1 for guests | Create one active visit on available table | Opened in disposable DB; **PASS** | R03 review browser + pre-cleanup DB proof |
| Guest + Waiter | Guest QR + `/ops/waiter` | Submit initial two Masala Dosas and Sweet Fresh Lime Soda; verify reference; accept | Preserve provisional/approval boundary and deliver accepted order to waiter | UI order submitted, waiter verified reference and accepted; guest received update; **PASS (workflow)** | R03 review browser + DB proof |
| Waiter POS | `/ops/waiter` | Add Filter Coffee for T1 | Create staff POS order against correct visit | POS order accepted at ₹80; **PASS** | R03 review browser + DB proof |
| Guest + Waiter | Guest QR + `/ops/waiter` | Submit Thatte Idli after approval and accept | Permit further approved-guest ordering | Accepted at ₹210; guest received state update; **PASS** | R03 review browser + DB proof |
| Kitchen + Waiter + Guest | `/ops/kitchen`, `/ops/waiter`, guest QR | Prepare, mark ready and serve all four T1 lines | Route by station; keep ready and served state distinct | Four tasks routed, READY and served; guest saw updates; **PASS (workflow)** | R03 review browser + pre-cleanup DB proof |
| Guest + Waiter | Guest QR + `/ops/waiter` | Complete WATER, then request BILL | Complete ordinary request and keep BILL open pending checkout | WATER completed, BILL outstanding, T1 CLOSING; **PASS** | R03 review browser + DB proof |
| Owner | `/ops/owner` | Change Rasam price and restore | Update catalog price/version and persist | ₹160→₹161→₹160; reload showed restored value; **PASS** | Disposable owner UI and audit history |
| Owner | `/ops/owner` | Toggle Tomato Soup availability and restore | Update availability and counts | Available→Sold out→Available; counts returned to 104 available/0 sold out; **PASS** | Disposable owner UI |
| Owner | `/ops/owner` | Inspect PRICE_REQUIRED items | Prevent enabling without configured price | Two items identified; save/enable disabled without price; **PASS** | Disposable owner UI |
| Owner | `/ops/owner` | Create table/area, edit capacity, rotate QR, disable table | Persist configuration and invalidate old QR | All observed in disposable DB; old QR rejected; **PASS (tested operations)** | Disposable owner UI and QR rejection |
| Owner | `/ops/owner` | Change and restore Dosa station assignment | Persist user/station assignment | Both saves succeeded; restored Dosa assignment; **PASS** | Disposable owner UI |
| Owner | `/ops/owner` | Read restaurant settings and audit | Show demo settings and actions | Ramanam/INR/Asia-Kolkata and demo CGST/SGST 2.5% shown; audit entries visible; tax not changed; **PASS (read-only)** | Disposable owner UI |
| Owner | `/ops/owner` | Add category/dish, variants or modifier group | Persist supported menu structures | Not operated in this continuation; **NOT VERIFIED** | No evidence |
| Manager | `/ops/owner` | Sign in and attempt configuration access | Honor explicit permission model | Manager shell loaded; `admin:manage` denied with Owner-role message; **PASS (authorization boundary)** | Disposable manager UI |
| Cashier | `/ops/cashier` | Sign in and inspect current actions | Show current cashier shell; settlement remains deferred | Sign-in passed; workspace had navigation/header but no queue rows/actions; settlement not tested and is deferred; **PARTIAL / DEFERRED** | Disposable cashier UI |
| Guest 2 + Waiter + Kitchen | T2 QR, `/ops/waiter`, `/ops/kitchen` | Open second visit, submit/prepare/serve one Masala Dosa and complete T2 WATER | Keep table/session/order/request state independent | T2 Dosa served and T2 WATER completed while T1 remained CLOSING with BILL open; **PARTIAL (isolation observed)** | Separate guest browser + UI/DB proof |
| Guest 2 + Waiter | Two active table routes | Compare independent Bills and check out one visit | Keep totals and lifecycle independent | Independent bill totals and checkout isolation not checked; **NOT VERIFIED** | No evidence |
| Local runtime | API :3000, guest :5175, ops :5174 | Start from documented `.env` setup and `pnpm dev:api` | Load ignored config and connect to Ramanam | `.env` targeted Ramanam; bare command watch-restarted without `DATABASE_URL`; manual PowerShell env import started API; **FAIL AS DOCUMENTED** | R03-F001 reproduction |
| Same-origin local proxy | `:8080` guest, `/ops/login`, API ready, Socket.IO polling | Load both builds and proxy same-origin API/realtime traffic | Guest root rendered API/DB ready, Operations login rendered, readiness JSON returned `ready`, Socket.IO returned polling session with WebSocket upgrade; **PASS (current routing)**; automatic proxy startup and WebSocket event delivery **NOT VERIFIED** | Browser through `http://127.0.0.1:8080`; continuation record |
| Responsive UI | Owner menu at 779×858 | Review catalog columns | Keep all actions/columns reachable without page overflow | Horizontal scrollbar; Availability edge clipped; **FAIL (R03-F003)** | CUA visual observation; no saved image |
| Reliability | Integration | Run complete `pnpm test:int` | Complete six-file suite on an owned disposable DB | Fresh 36/36 exit 0; earlier slow-run variance not reproduced; **PASS THIS RUN / UNRELIABLE HISTORY RETAINED** | Run `20261214T130204Z-dea35438`; R03-F002 |

## Historical coarse snapshot

Source-derived routes are in `apps/guest/src/app/App.tsx` and `apps/operations/src/app/App.tsx`. Test and browser evidence is distinguished from the manual R03 walkthrough.

| Feature | Role | Route | API/domain | Expected | Observed / status | Evidence | Findings |
|---|---|---|---|---|---|---|---|
| Public landing | Public | `/` | PublicRootPage | Public brand entry; full landing is P2 | Foundation shell says landing deferred; **DEFERRED BY APPROVED SCOPE** | Visible CUA browser during owned M2D run | — |
| QR entry/menu | Guest | `/guest/table/:qrId` | guest tables/menu/session | Public locator, approved session privacy | Sample route says use a real QR; E2E valid/invalid QR and guest flows passed; **PARTIAL** | M2 browser run + visible shell | — |
| Login/role routing | Staff | `/ops/login`, `/ops/{waiter,kitchen,cashier,owner}` | auth, role guards | Role-specific access | Route and guards source-inspected; login and each workspace not manually exercised in visible browser during R03; **NOT VERIFIED** | Source; prior acceptance | — |
| Owner config | Owner/Manager | `/ops/owner` | restaurant/menu/tables/stations | Authorized config persists | Owner area/table/menu/station mutation and reload passed in disposable E2E; **PASS (automated browser)** | `20261214T120322Z-07cd97e2` | — |
| Guest QR ordering / POS | Guest, Waiter | guest route, `/ops/waiter` | orders, sessions, bill | Pending guest approval, staff POS and isolated credentials | Scenario A–D browser test passed including separate browser, promotions, POS, reject/withdraw; **PASS (automated browser)** | `20261214T120322Z-07cd97e2` | — |
| Kitchen preparation / serving | Kitchen, Waiter, Guest | `/ops/kitchen`, `/ops/waiter`, guest route | kitchen/service/outbox | Station scoped queued→preparing→ready→served, guest tracking | M2D browser workflow and persisted totals passed; **PASS (automated browser)** | `20261214T120404Z-cd36e675` | — |
| Service requests / BILL | Guest, Waiter | guest route, `/ops/waiter` | service/session/billing boundary | Ordinary request lifecycle; BILL stays outstanding pending cashier | WATER completed, BILL outstanding, waiter controls restricted, CLOSING copy asserted; **PASS (automated browser)** | M2D run above; API 36/36 prior run | — |
| Cashier finalization/settlement | Cashier | `/ops/cashier` | future billing scope | Manual settlement and receipt | Not in M0–M2D frozen implementation; **DEFERRED BY APPROVED SCOPE** | Blueprint/M2 scope | — |
| Restaurant Pulse/analytics | Owner | `/ops/owner` | future analytics | Explainable operational signals | **DEFERRED BY APPROVED SCOPE** | Blueprint v0.2 | — |
| Normal local runtime | All | API :3000, guest :5175, ops :5174, proxy :8080 | Postgres | Ramanam and current migrations | App listeners absent, no `.env`, DBs 6/7 and 5/7 migrations; **FAIL READINESS** | Gate 0 read-only checks | R03-F001 |
