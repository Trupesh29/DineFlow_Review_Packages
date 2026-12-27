# R04 focused manual retest: environment readiness plan

**State at hand-off (2026-12-23 07:07Z): PROVISIONED, LOOPBACK ONLY, NOT LAN-EXPOSED.**
Application: the accepted candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7`, freshly built (`pnpm build`) from a
tree with no application changes; the precondition is enforced by `tools/env.mjs`. Dataset: Ramanam only.
Package (owner/SYSTEM/Administrators only): `F:\DineFlow-Review-Packages\R04_HANDOFF_ENV_20261223T065624Z-claude`.

## 1. Runtime configuration
| Component | Value |
|---|---|
| Run identity / label | `20261223T065624Z-r04env` / `dineflow.r04env.run=20261223T065624Z-r04env` (container and volume) + DB marker table `r04env_owner.marker` |
| Postgres | container `dineflow-r04env-pg-0656`, `postgres:17-alpine@sha256:f9cf3e1f…`, volume `dineflow_r04env_pgdata_0656`, **127.0.0.1:5468**, `--restart no` |
| Database / role | `dineflow_verify_r04env_0656` owned by `dineflow_r04env_rt` (**NOSUPERUSER, NOCREATEDB, NOCREATEROLE**). Postgres superuser used only for role/DB creation |
| API | `apps/api/dist/main.js`, **127.0.0.1:3068**, `NODE_ENV=development`, `TRUST_PROXY=loopback`, `DEMO_SEED_ENABLED=false` at runtime, CORS = the four loopback origins below (+ the approved LAN origin only after `expose-lan`) |
| Web (HTTP) | `tools/web-proxy-env.mjs`, **http://127.0.0.1:8118**: static guest/ops build + same-origin proxy of `/api` and `/socket.io` |
| Web (HTTPS) | same proxy with TLS, **https://127.0.0.1:8463**. Self-signed disposable certificate, SAN `DNS:localhost, IP:127.0.0.1`, valid to 2026-12-26 07:00 GMT, SHA-256 fingerprint `7B:94:7D:20:A4:2F:24:11:14:1F:BB:83:25:5C:47:C5:B3:02:3C:47:B9:17:ED:E7:41:C6:99:10:B4:22:DF:8A` (host OpenSSL 3.5.5) |
| Seed | Ramanam: 16 categories, 106 items (104 fixed, 2 price-required), 4 stations, 2 areas, 8 tables; 5 canonical accounts + 1 audit fixture chef = 6 |
| Lifecycle | `node tools/env.mjs status | backup <label> | restore <label> | stop | start | expose-lan <ip> | restore-dist`, run from `F:\DineFlow`. There is **no destroy mode** |

## 2. Synthetic accounts
`owner@ramanam.demo`, `manager@ramanam.demo`, `waiter@ramanam.demo`, `cashier@ramanam.demo`,
`kitchen@ramanam.demo` (Beverages and the other non-Dosa stations), `kitchen-dosa@ramanam.demo` (audit fixture chef,
Dosa station only).
All six share one generated synthetic password, stored only in `runtime\secrets.json` (field `staff`, owner-only).
It is not reproduced in any report. All six signed in successfully over HTTPS (`evidence/readiness.json`).
Guests need no account: each table has a permanent QR identifier.

## 3. Table fixtures (permanent QR targets)
| Table | QR identifier | Suggested use |
|---|---|---|
| T1 | `tbl_ytdb3UzxcXloM3ve` | Skydive guest lifecycle |
| T2 | `tbl_qDYYgwhvhoJ4YdrJ` | Skydive reconciliation (lost answer) |
| T3 | `tbl_YxDwwRub41swfZbc` | **Owner phone**: main ordering, reconciliation and checkout |
| T4 | `tbl_vihb-4bEKSHH6AXU` | Staff POS lost answer |
| T5 | `tbl_j36AdYYnSV5G6aT6` | spare |
| T6 | `tbl_sDEl64l6QHh_WvJJ` | spare |
| T7 | `tbl_IDUlpNg8pKnQf8zx` | Skydive staff POS table switch |
| T8 | `tbl_kYpuebl02olQxitA` | used by the readiness smoke test, then **restored to pristine** |
Guest URL: `<origin>/guest/table/<QR identifier>`. The repository has no QR-image library, and none was added. Use an
offline QR generator of your choice, or type or send the URL over a local channel. Never paste it into an online service.

## 4. Browser access URLs
| Who | URL | Notes |
|---|---|---|
| Skydive on this PC (browser automation) | `http://127.0.0.1:8118/` (guest), `http://127.0.0.1:8118/ops/login` (staff) | Loopback counts as a secure context, so no certificate prompt |
| Skydive alternative / HTTPS check | `https://127.0.0.1:8463/…` | Self-signed: the browser must ignore certificate errors for this origin |
| Owner phone (after LAN approval only) | `https://<APPROVED_LAN_IP>:8463/guest/table/tbl_YxDwwRub41swfZbc` (T3) | Accept the certificate warning once. Check the fingerprint printed by `expose-lan` |
| Staff tablet / desktop on the LAN (after approval) | `https://<APPROVED_LAN_IP>:8463/ops/login` | as above |
| Health | `…/api/v1/health/ready` | 200 = ready |

**HTTPS is mandatory for the phone.** The apps create idempotency keys with `crypto.randomUUID()`, which browsers
expose only in a secure context. Verified: plain `http://` on a non-loopback host name gives `isSecureContext=false`
and `crypto.randomUUID` undefined, so a phone could not submit an order. The earlier R04P01 checklist proposed plain
HTTP on the LAN and must not be reused for this step.

## 5. LAN scope (requires your explicit approval; nothing is exposed now)
- **Candidate interface:** Wi-Fi `10.214.128.35/24`. **Windows currently classifies this network as `Public`.**
  `192.168.56.1` is a virtual host-only adapter that a phone cannot reach.
- **Before approval you need to confirm:** this Wi-Fi is a trusted private network (not public, hotel or campus
  guest Wi-Fi). If it is, set its Windows network profile to **Private** yourself. Alternatively, connect the PC and
  phone to a network you control (for example your own phone hotspot) and approve that address instead.
- **What gets exposed:** only HTTPS on `<APPROVED_LAN_IP>:8463`. API 3068, Postgres 5468 and HTTP 8118 stay on
  127.0.0.1. The protected databases (5433/5434/5435) are never touched or exposed.
- **Approval command** (run by me only after you approve the exact IP):
  `$env:DINEFLOW_R04_LAN_APPROVED='<IP>'; node F:\DineFlow-Review-Packages\R04_HANDOFF_ENV_20261223T065624Z-claude\tools\env.mjs expose-lan <IP>`.
  It refuses non-RFC1918 addresses, addresses not on this host, and any call without the matching approval variable.
  It issues a new certificate with `IP:<IP>` in the SAN, restarts the API with the added CORS origin, and starts one
  extra HTTPS listener bound only to that IP.
- **Firewall (your action, elevated PowerShell, only if the phone cannot connect):**
  `New-NetFirewallRule -DisplayName 'DineFlow R04 handoff 8463' -Direction Inbound -Protocol TCP -LocalPort 8463 -LocalAddress <IP> -RemoteAddress LocalSubnet -Profile Private -Action Allow`
  Remove it after testing: `Remove-NetFirewallRule -DisplayName 'DineFlow R04 handoff 8463'`. I will not change
  firewall or network settings.
- **Closing exposure:** `env.mjs stop` (stop-only), then `env.mjs start` brings the environment back loopback-only.
  LAN exposure is never restored automatically.

## 6. Database backup strategy
- `env.mjs backup <label>` runs `pg_dump -Fc` of the fixture DB into `backups\<label>.dump`. The TOC is verified with
  `pg_restore --list`, the SHA-256 is appended to `backups\SHA256SUMS`, and a backup is never overwritten.
- **Taken:** `seed-baseline` (`29654a26…`, 0 orders) and `handoff-baseline` (`9ad4db7c…`, 0 orders; after the
  readiness smoke test was rolled back).
- **Proposed checkpoints:** `post-skydive` after Skydive; optionally `restore handoff-baseline` so the phone test starts
  pristine; `pre-phone`; `post-phone`. Each restore checks the dump hash first, pauses the API, uses
  `pg_restore --clean --single-transaction` into the **fixture DB only**, then restarts. This was proven once:
  restoring `seed-baseline` returned the DB to 0 sessions / 0 orders with all 6 users and 106 items.
- The repository build output that existed before this environment (frozen-M2 build, 176 files) is backed up in
  `dist-backup-original\` with a manifest. `env.mjs restore-dist` (allowed only while stopped) puts it back and
  verifies the manifest.

## 7. Resource ownership and lifecycle controls
- **Created by this run, and only these:** container `dineflow-r04env-pg-0656`, volume `dineflow_r04env_pgdata_0656`,
  the processes recorded in `runtime\state.json` (now API 61760, HTTP 41896, HTTPS 22648), loopback ports
  5468/3068/8118/8463, and the candidate build in the repository `dist` folders (original backed up).
- **Every action checks ownership first:** the container label before any Docker operation, the DB marker and
  identity before seeding, the process command line before stopping a PID, and the build-output hash before `start`.
- **Stop-only:** `env.mjs stop` stops this run's processes and runs `docker stop` on the labelled container. The
  container, volume, backups, evidence and build output are kept. Deleting any of them needs a separate decision
  from you.
- **Baseline comparison** (`evidence\preflight`, before-env vs env-ready): the only differences are the run-owned
  container, volume, loopback listeners and candidate build. Protected databases (data and catalog), the 12 other
  databases, roles, 10 tags, historical files, the 1,120 untracked files and all previous review packages are
  unchanged.
- **Incident during provisioning (disclosed):** the first `up` stopped at the repository's seed guard, because the DB
  name was not of the `dineflow_verify_*` form. The owned DB was **renamed** (not deleted) to
  `dineflow_verify_r04env_0656` and provisioning resumed in place with `env.mjs resume`. The guard itself was not
  touched. The readiness probe hung after its smoke test completed server-side; it was stopped by its own task id,
  and no Playwright process remained.
- Processes started from this session can end if the Claude app restarts. `env.mjs status` shows this, and
  `env.mjs start` restores the loopback environment.

## 8. Readiness evidence (`evidence\readiness.json`)
1. The 4 ports are bound to 127.0.0.1 only.
2. Health is ready over HTTP and HTTPS.
3. All 6 accounts sign in over HTTPS.
4. The HTTPS guest page is a secure context (`randomUUID` and Web Locks available).
5. Plain HTTP on a non-loopback name is not a secure context.
6. HTTPS end-to-end smoke on T8: guest first order 201, waiter accept 200, guest auto-promotion 200. The DB was then
   restored to pristine.

## 9. Remaining manual verification checklist
Run Skydive first (A), then the owner phone and tablet (B). Record for each step: device/browser, time, pass/fail,
and a screenshot or photo without tokens or cookies. Take `backup post-skydive` between A and B.

### A. Skydive focused browser verification (loopback, this PC)
| # | Step (URL base `http://127.0.0.1:8118`) | Pass when |
|---|---|---|
| A1 | Waiter opens T2. Guest at 390 px: Plain Dosa, Submit; waiter confirms | Guest shows "Verified table access active" |
| A2 | Guest adds 1 Plain Dosa; the browser drops the **response** of `POST /guest/orders` (request allowed through); cart edited 1 to 2 | No Submit button. "Check earlier order" shown, with "Your cart has changed since…" |
| A3 | Press **Check earlier order** (keyboard Enter) | "Your earlier order was received: ORD-…, 1 × Plain Dosa… Do you want to order it as well?" |
| A4 | **Yes, order these too**, then Submit; waiter accepts | Bill: 3 Dosas, subtotal ₹390.00 (39000 paise), never 4 or ₹520.00 |
| A5 | Repeat A2–A3 on another dish, then **Remove them** | No new order |
| A6 | Guest flow at 320 and 768 px | Notices and buttons fit, with no horizontal scroll |
| A7 | Staff POS T4 at 1024 px: lost answer, switch to T7 and back, re-enter 2 | Confirm disabled until checked. Note R04I-C-01: the warning may be above the fold |
| A8 | Waiter navigation at 390/768/1024/1440 | Five entries with counts (Live floor, Orders, POS, Serving, Requests) |
| A9 | Kitchen (`kitchen-dosa`) | Only Dosa tasks. No "Denied" flash while loading |
| A10 | Cashier: checkout T2 with an open BILL request, finalize, simulated cash once, double-submit | BILL request completed, one receipt, the second settlement is refused |
| A11 | Close the T2 visit, then mark clean; reopen the old guest tab | Table AVAILABLE; old guest bill refused; new visit starts with an empty cart |
| A12 | Manager sign-in | "Manager workspace"; configuration owner-only |
| A13 | Console | No page exceptions. Only expected 401 on first guest load |

### B. Owner physical phone and tablet (after LAN approval; base `https://<IP>:8463`)
| # | Step | Pass when |
|---|---|---|
| B1 | Phone opens the T3 URL; accept the certificate warning once (fingerprint matches) | Menu loads, 16 categories, nothing cut off |
| B2 | Plain Dosa, Submit (first visit) | "Awaiting confirmation"; the order appears on the waiter tablet |
| B3 | Waiter confirms on the tablet | Phone shows "Verified table access active" without a reload |
| B4 | Add 1 Plain Dosa; turn airplane mode on right after pressing Submit, off after about 5 s | The phone warns "We could not confirm your earlier order (1 × Plain Dosa)…" |
| B5 | Increase the cart to 2 | No Submit; "Check earlier order" shown |
| B6 | Check earlier order | Received/not received shown with order number |
| B7 | Yes, order these too, then Submit | One new 1-Dosa order. Bill never shows 4 Dosas or ₹520.00 |
| B8 | Close the browser during the warning, then reopen it from the QR | The same notice is shown and nothing was resent |
| B9 | Request water and the bill from the phone | Both appear in the tablet's **Requests** tab with a count |
| B10 | Kitchen and serving on the tablet | Tasks progress to served |
| B11 | Cashier: begin checkout (BILL request completed), finalize, **simulated** settlement once | One receipt; a repeat is refused |
| B12 | Close the visit and mark clean; rescan the T3 QR (turnover) | Table AVAILABLE; the phone starts a new visit with an empty cart and no old notice |
| B13 | Tablet: Staff POS lost answer (Wi-Fi off at Confirm) | Warning shown, check settles it, no duplicate |
Completing B closes **M2-UX-02 (MANUAL_PENDING)** if all steps pass. A formal screen-reader pass and a full contrast
audit stay separate and are not claimed by this checklist.

## 10. Afterwards
`env.mjs backup post-phone`, then `env.mjs stop` (stop-only). Remove any firewall rule you added. Restoring the
repository build output (`restore-dist`) and deleting the container, volume or backups are separate decisions for you.

## 11. LAN exposure record (owner-approved 2026-12-23)
- **Approval:** owner approved `10.214.128.35` (Wi-Fi "Potanu Vaparo 326") and confirmed the network is trusted.
- **Exposed at 07:12:05Z:** `https://10.214.128.35:8463` only (web proxy PID 44048). New certificate: SAN
  `DNS:localhost, IP:127.0.0.1, IP:10.214.128.35`, valid to 2026-12-26 07:12 GMT, SHA-256 fingerprint
  `0B:F7:50:DE:43:B2:89:83:B5:65:09:FC:04:DA:54:1C:C0:4F:8B:55:FF:48:06:04:99:60:05:5F:5E:25:5F:05`.
  The API (PID 53472) was restarted with the added CORS origin. API 3068, Postgres 5468 and HTTP 8118 remain on
  127.0.0.1, and connecting to them via 10.214.128.35 was verified closed.
- **Verified through the LAN origin** (`evidence/lan-check.json`): the certificate matches; health 200; waiter sign-in
  200; the T3 guest page is a secure context (`randomUUID` and Web Locks present) and the menu loads; the staff login
  page renders. Only a staff sign-in session was created; there are still no orders or visits.
- **Firewall facts (read-only check, nothing changed):** at exposure time Windows still classified this Wi-Fi as
  **Public**. Pre-existing rules named "Node.js JavaScript Runtime" (not created by this run) allow any node.exe
  inbound TCP and UDP on any port from any address on the **Public** profile, so no new rule was needed. Two
  consequences:
  1. While the profile is Public, any device on this Wi-Fi can reach 8463 (synthetic data only). It can also reach
     any other Node process on this PC that listens on a non-loopback address.
  2. If you switch the profile to **Private**, those Public-only rules stop applying and the phone will be
     **blocked** until you add the scoped Private rule from section 5.
  Consider reviewing the broad Public-profile Node.js rules after testing. That is your decision; it was not changed.
- **Ending exposure:** `node tools\env.mjs stop` (stop-only), then `node tools\env.mjs start` for loopback only.
  Remove any firewall rule you added.
