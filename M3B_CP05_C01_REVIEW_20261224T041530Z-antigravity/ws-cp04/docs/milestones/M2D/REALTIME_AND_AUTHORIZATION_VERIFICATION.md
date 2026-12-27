# M2D — Realtime & Connected Authorization Verification

## 1. Handshake & Room Membership

- `RealtimeGateway` authenticates cookies (`df_staff_session` / `df_guest_session`), enforces `CORS_ORIGINS`, and joins server-computed rooms only (`restaurant:{id}:role:{role}`, `station:{id}`, `guest:session:{id}`, `guest:credential:{id}`).
- Unauthenticated and untrusted-Origin sockets are disconnected immediately (`m2d.int.test.ts`).
- `PROVISIONAL` guest sockets join `guest:credential:{id}` only (for `guest.promotion.ready` invalidation) and never `guest:session:{id}`.

## 2. Connected-Socket Revocation (`m2d.int.test.ts`)

- **Station assignment removal:** Removing `Dosa` from `kitchen@ramanam.demo` via `PUT /api/v1/admin/users/:id/stations` immediately removed `station:<dosaId>` from the connected kitchen socket; subsequent `kitchen.task.ready` on `Dosa` was delivered to the guest socket and NOT to the kitchen socket.
- **Staff logout:** `POST /api/v1/auth/logout` emitted `staff.revoked` and disconnected the active staff socket.
- **Guest replacement:** Promoting a replacement credential emitted `guest.revoked` and disconnected the old `APPROVED` guest socket; subsequent `kitchen.task.started` events were delivered to the new `APPROVED` socket and NOT to the revoked socket.
- **Payload hygiene:** Verified invalidation payloads (`{ eventId, type, occurredAt, resourceType, resourceId, version, sessionId, stationId }`) contain no raw cookies or bearer tokens.
