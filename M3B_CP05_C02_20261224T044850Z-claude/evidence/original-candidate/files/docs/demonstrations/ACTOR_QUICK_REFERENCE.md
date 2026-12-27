# DineFlow — Demonstration Actor Quick Reference

Use the configured local environment credential (`DEMO_STAFF_PASSWORD`, default documented in local dev env configuration; never commit or expose credentials in presentation slides).

## 1. Staff Roles & Workspaces

| Role | Account Login | Workspace Route | Primary Live Responsibilities |
|---|---|---|---|
| **Owner** | `owner@ramanam.demo` | `/ops/owner` | Table availability enable/disable, QR rotation, menu availability & pricing, audit review, financial exception recovery |
| **Manager** | `manager@ramanam.demo` | `/ops/owner`, `/ops/cashier`, `/ops/waiter` | Post-start cancellation (`POST_PREP_WAIVER`), served item waiver (`SERVED_WAIVER`), `UNPAID_EXCEPTION` closure, historical bill settlement, settlement reversal |
| **Waiter** | `waiter@ramanam.demo` | `/ops/waiter` | Activate table (`AVAILABLE` → `OCCUPIED`), accept or reject guest QR orders, release a guest's phone, submit POS orders, cancel `QUEUED` items (`PRE_PREP_CANCEL`), acknowledge/complete water/napkins/assistance requests, serve `READY` dishes, close settled visits & mark `CLEANING` → `AVAILABLE` |
| **Cashier** | `cashier@ramanam.demo` | `/ops/cashier` | Begin checkout, verify zero blockers, finalize immutable `BillRevision`, settle verified Cash/External UPI/External Card payments, resolve `PAYMENT_UNCERTAIN`, issue non-fiscal receipt |
| **Kitchen (Primary)** | `kitchen@ramanam.demo` | `/ops/kitchen` | Station-scoped tickets for `Idli & Steaming`, `Main Kitchen`, and `Beverages` (`Dosa` excluded during dual-kitchen split) |
| **Kitchen (Dosa)** | `kitchen-dosa@ramanam.demo` | `/ops/kitchen` | Strictly scoped to `Dosa` station only; `403` blocked from reading or mutating other stations |

## 2. Seeded Ramanam Table Map

| Table | Dining Area | Capacity | Notes for Live Demo |
|---|---|---:|---|
| `T1` | Main Hall | 4 | Standard QR ordering, Water service request, Bill request & Cash settlement with change |
| `T2` | Main Hall | 4 | Hybrid QR + POS ordering across 3 stations + External UPI settlement |
| `T3` | Main Hall | 4 | Exception demo: `PRE_PREP_CANCEL`, Kitchen Block/Post-prep waiver, Served waiver & open-request closure guard |
| `T4` | Main Hall | 4 | Financial exception: Payment uncertainty → Failed → `UNPAID_EXCEPTION` departure → clean turnover (`T4-B`) → Manager historical recovery |
| `T5` | Main Hall | 6 | Group 4-station dining (`Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages`) & External Card settlement |
| `T6` | Courtyard | 4 | Family A → settled & clean → Family B turnover privacy isolation check |
| `T7` | Courtyard | 4 | Guest offline/reconnect state convergence check |
| `T8` | Courtyard | 2 | Public browse while unactivated + `DISABLE` guard (`409 TABLE_DISABLED` / `404 INVALID_QR`) |
