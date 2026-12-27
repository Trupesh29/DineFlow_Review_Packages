# Audit Coverage & Findings Template (R04)

> **Distinction:** Mark browser-observed checks as `[BROWSER]` and preparation/API/DB checks as `[CODEX-PREP]`. Never mark a check `PASS` without direct observation.

## 1. Coverage Matrix

| ID | Scope | Priority | Expected State / Behavior | Mode | Actual Result | Status | Screenshot Ref | Severity |
|---|---|---|---|---|---|---|---|---|
| S1-01 | T1 Guest QR & Provisional Order | P0 | Guest opens T1 QR, submits 2-station order (₹190 subtotal), enters `PROVISIONAL` | `[BROWSER]` | | NOT TESTED | | |
| S1-02 | Waiter Guest Approval & Order Accept | P0 | Waiter approves guest & confirms order before kitchen sees it | `[BROWSER]` | | NOT TESTED | | |
| S1-03 | Dual-Station Kitchen Prep & Ready | P0 | `kitchen-dosa` & `kitchen` start/ready respective tasks | `[BROWSER]` | | NOT TESTED | | |
| S1-04 | Explicit Serving & Service Request | P0 | Ready is not served; Waiter serves; Guest sends & Waiter completes request | `[BROWSER]` | | NOT TESTED | | |
| S1-05 | Cashier Checkout, Settle & Receipt | P0 | Finalize ₹199.50, simulated payment, receipt visible; paid != available | `[BROWSER]` | | NOT TESTED | | |
| S1-06 | Turnover & Old Guest Denial | P0 | Close -> `CLEANING` -> `AVAILABLE`; old guest browser denied | `[BROWSER]` | | NOT TESTED | | |
| S2-01 | T2 Manager Cancel / Waiver | P0 | Cancel queued item or waive served item; bill & audit reflect change | `[BROWSER]` | | NOT TESTED | | |
| S2-02 | T3 Historical Unpaid Settlement | P0 | Locate T3 `UNPAID_EXCEPTION` bill (₹63.00) in Cashier & settle | `[BROWSER]` | | NOT TESTED | | |
| S2-03 | T4/T6 Station & Table Isolation | P0 | `kitchen-dosa` sees T4 only; `kitchen` sees T6 only; 403 cross-station | `[BROWSER]` | | NOT TESTED | | |
| S2-04 | Owner Menu/Staff/Table Accuracy | P1 | 16 cats, 106 items (104 fixed, 2 MRP), 4 stations, 8 tables, 2 areas | `[BROWSER]` | | NOT TESTED | | |
| S2-05 | Refresh / Reconnect Resilience | P1 | Page reload preserves session & realtime updates | `[BROWSER]` | | NOT TESTED | | |
| S3-01 | Public Site (`/`) Mobile/Desktop | P1 | Clean layout, no horizontal overflow, clear CTA | `[BROWSER]` | | NOT TESTED | | |
| S3-02 | Guest T5 Mobile/Tablet UX | P1 | Menu/cart/focus/overflow clean at 390px & 768px | `[BROWSER]` | | NOT TESTED | | |
| S3-03 | Waiter/Kitchen/Cashier/Owner UX | P1 | Navigation, overflow, focus, feedback at target widths | `[BROWSER]` | | NOT TESTED | | |
| PREP-01 | Isolated DB, API, Nginx, Seed | P0 | Dedicated PG 5436, API 3010, Nginx 8090, Ramanam counts exact | `[CODEX-PREP]` | Verified | PASS | N/A | - |
| PREP-02 | RBAC & Realtime Smoke (T8) | P0 | 4x 403 cross-role/station, Socket.IO connected, T8 lifecycle -> `AVAILABLE` | `[CODEX-PREP]` | Verified | PASS | N/A | - |

## 2. Findings Log
- *(Add findings as `[FINDING-01]`, Severity `P0/P1/P2/P3`, Role/Viewport, Steps, Expected vs Actual, Screenshot Ref)*

## 3. Unfinished / Untested IDs
- *(List any IDs not reached before time ceiling)*
