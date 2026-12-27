# DineFlow — M2G Authorization, Station Scope & Realtime Privacy Proof

**Candidate SHA:** `3a434b097b3581638b7743f019f360c9eda8f7e0`  
**Verified Master Simulation Run:** `20261217T154226Z-b0207eeb`

---

## 1. Multi-Role & Station-Scope Separation Verified

| Security Boundary | Actor / Endpoint | Expected Result | Observed Verification |
|---|---|---|---|
| Dual-station Kitchen isolation | `kitchen-dosa@ramanam.demo` (`Dosa`) vs `kitchen@ramanam.demo` (`Idli & Steaming`, `Main Kitchen`, `Beverages`) | UI shows only assigned station tabs; cross-station `GET /api/v1/kitchen/stations/:stationId/tasks` and `POST /api/v1/kitchen/tasks/:id/start` return `403` | PASS (`CP01` UI check & `CP04` HTTP `403` checks on `bevTask` / `dosaTask`) |
| Blocked kitchen readiness guard | `POST /api/v1/kitchen/tasks/:id/ready` on `PREPARING · BLOCKED` `Malabari Parotta with Kurma` | Returns `409 Conflict` | PASS (`CP04`) |
| Waiter post-prep cancellation guard | Waiter `POST /api/v1/staff/order-items/:id/cancel` on `PREPARING` Parotta | Returns `403 Forbidden`; only Manager/Owner resolves | PASS (`CP04`) |
| Cashier `UNPAID_EXCEPTION` close guard | Cashier `POST /api/v1/staff/sessions/:id/close` (`UNPAID_EXCEPTION`) on `T4-A` | Returns `403 Forbidden` | PASS (`CP06`) |
| Cashier historical recovery guard | Cashier `POST /api/v1/billing/bills/:id/settle` on closed `T4-A` | Returns `403 Forbidden`; Manager succeeds (`201`) | PASS (`CP08`) |
| Stale pricing & idempotency guard | `T2` POS replay (`idempotency-key`) & `expectedPricingVersion: 999` | Same order ID returned on replay; `[409, 412]` returned on stale price version | PASS (`CP03`) |
| Inactive / unactivated `T8` guards | Public QR before activation, Owner `PATCH /admin/tables/:id { active: false }`, activation while disabled | Public browse shows 0 add controls; inactive QR returns `404`; inactive activation returns `409` | PASS (`CP06`) |

---

## 2. Post-Closure Privacy & Stale In-Flight Response Fencing

- **Guest Revocation (`T1`, `T4-A`, `T6-A` via `verifyGuestPrivacyAfterRevocation`):**
  - After Waiter session close + clean, old guest tabs immediately show table-closed/not-open state without `"Verified table access active"`.
  - TanStack Query cache contains `0` entries under `['guest', 'orders' | 'bill' | 'receipt' | 'service-requests']` with data (`inspectGuestQueryCache`).
  - `localStorage['dineflow-guest-cart-v1']` for closed `T6-A` is cleared (`Neer Mor / Butter Milk` removed before `T6-B` enters).
  - Pre-closure `oldGuestCookie` receives `401` on `/api/v1/guest/orders` and forced WebSocket handshake fails without `df:ready`.
- **Delayed Network Interception (`CP06` on `T6-A` & `Waiter2`):**
  - Playwright held pre-closure `GET /api/v1/guest/orders` (`g6a`) and `GET /api/v1/staff/floor` (`waiter2Page`), closed `T6-A`, then released both in-flight responses.
  - Neither stale response re-populated closed guest private cache nor overwrote fresher `Waiter2` table state.
- **Additional Integration Coverage (`final-08` & `final-09` on `3a434b0`):**
  - Full RT-01 Socket.IO/PostgreSQL suite (`realtime-auth-revocation.int.test.ts`, 10/10 PASS in both orders) verified handshake revocation, A->B->C station reconciliation fencing, and fail-closed synchronization disconnects.
