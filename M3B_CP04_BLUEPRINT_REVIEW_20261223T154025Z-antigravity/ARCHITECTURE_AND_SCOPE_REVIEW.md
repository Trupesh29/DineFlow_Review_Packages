# M3B CP04 — Architecture & Scope Review

*(Source-grounded static design review against commit `397f6091`. Zero runtime claims made.)*

## 1. Existing Architecture Verification
- **Release API (`sessions.controller.ts:142-152`, `sessions.service.ts:1412-1475`):** Guarded by `orders:confirm` (Waiter, Manager, Owner). Locks `dining_sessions FOR UPDATE`, checks `cred.version === input.expectedVersion`, sets `status='REVOKED'`, revokes linked `guest_bootstraps`, writes `audit_logs` (`staff.guest.revoked`), enqueues `event_outbox` (`guest.revoked`), then severs live socket in memory via `realtimeRevocation.revokeGuestCredential`. No orders/tasks/requests/bills/payments are touched.
- **Lock Hierarchy Check:** Approved order is `idempotency → table → visit → credential/order/task/request → menu items (sorted by id) → bill`. Proposed CP04 order (`visit → order → menu items → bill`) is a **strict subset** with zero cycle risk. The expiry sweep takes order row locks without holding any higher lock.
- **Contract Readiness:** `guestAccessStatus` in `packages/contracts/src/sessions/index.ts:85` already permits `'EXPIRED'`, so fixing `sessions.service.ts:346,376` is non-breaking. No database migration is required (`approvedAt`, `revokedAt`, `revokeReason`, `expiresAt`, `version` all exist).
- **Privacy & Confidentiality:** Confirmed `realtime-revocation.service.ts:318` emits raw `{ reason }` to guest socket. Independently noted that `sessions.service.ts:1464` also stores `reason` in `event_outbox.payload` for `guest.revoked` (acceptable for internal staff audit/outbox as long as guest rooms never receive raw outbox payloads).

## 2. Independent Verification of Three Newly Reported Gaps
| Gap | Evidence (`397f6091`) | Impact | Scope Relevance |
|---|---|---|---|
| **CP04-P-01:** Expired phone displayed as "Not yet verified" | **SOURCE-CONFIRMED** (`sessions.service.ts:346,376`; `WaiterFloorPanel.tsx:427`) | Staff cannot see why the table is blocked from claiming (`D-03`). | **Core MUST #2** |
| **CP04-P-02:** False / duplicate `order.expired` announcements | **SOURCE-CONFIRMED** (`orders.service.ts:154-188` loops over `findMany` results instead of rows actually updated) | Accepted orders can emit `order.expired`; concurrent sweeps can emit duplicates. | **Core MUST #5** |
| **CP04-P-05:** Staff release reason sent to guest socket | **SOURCE-CONFIRMED** (`sessions.service.ts:1471` → `realtime-revocation.service.ts:311-318`) | Private staff notes reach guest browser WS frame (even though UI ignores it). | **Proposed D-F** |

*(No runtime reproduction claimed; all three are static source findings.)*

## 3. Minimal UI & Scope Boundary Check
- Adding `ReleasePhoneForm.tsx` inline inside `WaiterFloorPanel.tsx` (already 709 lines) is clean, minimal, and preserves existing design tokens and components.
- Guest app, kitchen, cashier, `apps/api/prisma`, realtime routing, and legacy `POST /guest/orders/initial` remain untouched.
- Live cross-screen staff updates (`guest.revoked` to staff rooms) correctly remain in **M3C**.
