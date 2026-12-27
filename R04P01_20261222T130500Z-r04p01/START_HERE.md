# DineFlow R04-P01 — Start Here

**Verdict:** `R04 AUDIT ENVIRONMENT READY — SKYDIVE NOT STARTED — NOT PUSHED`

## 1. Quick Access & Startup
- **Audit Origin (Loopback):** `http://127.0.0.1:8090`
- **Public Landing:** `http://127.0.0.1:8090/`
- **Operations Portal:** `http://127.0.0.1:8090/ops/login`
- **S1 Guest Table (T1):** `http://127.0.0.1:8090/guest/table/tbl_-U-3ydQOOtr8gPvA`
- **Credentials & Fixture Details:** See `SCENARIO_ACCESS.md` (restricted local file in this package).
- **Runtime Status:** Isolated PostgreSQL (`dineflow-r04-postgres-20261222t1305` on `127.0.0.1:5436`), Nginx (`dineflow-r04-nginx-20261222t1305` on `127.0.0.1:8090`), and NestJS API (`127.0.0.1:3010` / `0.0.0.0:3010` via daemon) are running.
- **Process Persistence Note:** Docker containers survive terminal exit; the NestJS API runs as a background daemon in the preparation session and may stop if that session terminates. To restart only the API if needed: `node F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\start-api.mjs`.

## 2. Skydive Prompts & Time Plan (150 Min Total Ceiling)
1. `R04_SKYDIVE_01_CORE_OPERATIONS.md` — **50 min ceiling** (S1: Full guest-to-turnover lifecycle on T1)
2. `R04_SKYDIVE_02_MANAGEMENT_EXCEPTIONS.md` — **50 min ceiling** (S2: Manager cancel/waiver on T2, historical unpaid on T3, station isolation on T4/T6, Owner config)
3. `R04_SKYDIVE_03_PRODUCT_EXPERIENCE.md` — **40 min ceiling** (S3: Responsive & UX inspection across public, guest T5, and ops roles)
- **Reserve:** **10 min** for owner triage/stop-early buffer.

## 3. Known Limitations & Prerequisites
- **Skydive Reachability:** Localhost (`127.0.0.1:8090`) reachability from Skydive is **UNKNOWN** until tested by the connectivity gate in each prompt. If unreachable, stop immediately without spending audit budget troubleshooting.
- **Browser Isolation:** Cross-role flows require separate browser profiles/contexts (e.g. Guest vs Waiter vs Kitchen vs Cashier). Do not fake concurrency in one shared cookie jar.
- **Scope:** Read-only audit; no code changes, no real payments, no interaction with protected databases (`5433`, `5434`, `5435`).
