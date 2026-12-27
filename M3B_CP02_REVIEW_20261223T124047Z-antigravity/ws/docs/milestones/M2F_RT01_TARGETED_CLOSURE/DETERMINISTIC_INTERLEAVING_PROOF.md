# RT-01 Deterministic Interleaving & Linearization Proof

## Deployment Topology & Scope Boundary

DineFlow executes as a NestJS modular monolith backed by a single Socket.IO WebSocket gateway instance using Socket.IO's default in-memory `Adapter` (`apps/api/src/realtime/realtime.module.ts`, `compose.yaml`). Process-local handshake tracking and sequence fencing do not assume cross-replica coordination; `RealtimeRevocationService.bindServer` enforces this boundary fail-closed by asserting `adapter.constructor.name === 'Adapter'` at server initialization (tested negatively against a mock `RedisAdapter` in `realtime-auth-revocation.int.test.ts`).

## Linearization Protocol (`RealtimeRevocationService` & `RealtimeGateway`)

1. **Handshake Start (`beginHandshake(client)` before any `await`):**
   - Captures `entry.startSeq = this.currentSeq` and inserts `client.id` into `pendingHandshakes` synchronously with `client.data = { pending: true }`.
   - Registers a `disconnect` listener (`earlyDisconnected`) before async work begins.
2. **Fence Update on Every Revocation:**
   - Every revocation (`revokeStaffSession`, `revokeUserStaffSessions`, `revokeGuestCredential`, `revokeSessionGuests`) is called synchronously immediately after its PostgreSQL transaction commits.
   - Each increments monotonic `++this.currentSeq`, stores `{ seq, reason, updatedAt }` in its scoped map (`staffSessionRevokedSeq`, `userRevokedSeq`, `guestCredentialRevokedSeq`, `guestSessionRevokedSeq`), scans both `pendingHandshakes` (marking `entry.aborted`) and admitted `server.sockets.sockets`, clears `socket.data = { revoked: true, admitted: false, pending: false }`, leaves non-self rooms synchronously, and schedules the 20ms flush disconnect (`unref()`).
3. **Pre-Join Scope Bind & Authoritative Recheck:**
   - `bindHandshakeScope(entry, scope)` atomically checks `entry.socket.disconnected || entry.aborted !== null || isScopeRevokedSince(scope, entry.startSeq)` before saving `entry.scope`. Thus, even if revocation committed while `validateSessionToken` / `authenticateGuestHandshake` had not yet returned identity (`scannerMatchCount === 0` at barrier), `seq > entry.startSeq` catches it immediately upon return.
   - `reverifyStaffSocket` / `reverifyGuestSocket` queries current PostgreSQL state (`revokedAt`, `expiresAt`, `user.active`, `restaurant.active`, station assignments, guest `tokenHash`, `status`, `session.status !== 'CLOSED'`).
4. **In-Flight Room Join Isolation & Post-Join Linearization Point:**
   - `await this.joinClientRooms(client, rooms)` runs while `entry` is still in `pendingHandshakes` and `client.data.admitted !== true`.
   - `emitToAuthorizedRooms` verifies `!socket.disconnected && !pendingHandshakes.has(socket.id) && data.admitted === true && !data.revoked && data.expiresAt > nowMs && targetRoomSet.has(room)`. Even during an async `joinClientRooms` yield where `client.rooms` temporarily holds a protected room, zero private invalidations can be emitted to that socket.
   - After `joinClientRooms` resolves, `reverifyStaffSocket` / `reverifyGuestSocket` executes again in PostgreSQL.
   - Finally, in one synchronous turn with zero subsequent awaits, `commitHandshake(entry, data)` verifies `!disconnected`, `!entry.aborted`, `!isScopeRevokedSince`, and `expiresAt > nowMs`, atomically deletes `pendingHandshakes` entry, sets `client.data.admitted = true`, and calls `client.emit('df:ready', ...)`.
   - On any error or rejection, `abortHandshake` / `finally` removes all non-self rooms, marks `revoked: true`, disconnects `client`, and calls `finishHandshake(client.id)` so `getPendingHandshakeCount()` returns to `0`.

## Deterministic Barrier Coverage (`apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts`)

| Scenario | Barrier Location | Revocation Mechanism | Verified Assertions |
|---|---|---|---|
| Non-in-memory adapter | `bindServer` | Mock `RedisAdapter` | Throws fail-closed adapter boundary error |
| Exact Codex `RT-01` race | Inside `validateSessionToken` after DB read returns valid Manager | `authService.revokeUserSessions` | Multi-pending sockets (`sA`, `sB`) rejected: zero `df:ready`, zero room membership, zero `bill.finalized` delivery while Waiter receives positive control, reconnect denied, fresh post-revocation session permitted |
| Pre-validation revocation | Before handshake validation | `authService.revokeUserSessions` | Rejected before room join/readiness |
| Session-specific mid-join barrier | Inside `joinClientRooms` after rooms added | `authService.logout(sessionB)` | `sessionB` rejected & zero delivery even mid-join before barrier release; sibling `sessionA` for SAME user gets `df:ready` + delivery; Waiter positive control delivered |
| Direct account disablement | Between pre/post `reverifyStaffSocket` | `prisma.user.update({ active: false })` | Authoritative DB recheck rejects admission cleanly |
| Immediate post-admission revocation | 0ms after `df:ready` before 20ms disconnect timer | `authService.revokeUserSessions` + immediate `dispatchPending` | Positive Waiter receives `bill.finalized`; revoked socket receives `staff.revoked`, disconnects, zero private delivery |
| Guest session closure (dual barrier) | `authenticateGuestHandshake` & `joinClientRooms` | `POST /staff/sessions/:id/close` (`NO_CHARGE`) | Both pending sockets on T6 receive `guest.revoked`, zero `df:ready`, zero delivery mid-join & post-close while T7 guest control receives delivery |
| Guest replacement / stale promotion | `authenticateGuestHandshake` on prior `APPROVED` & stale `PROVISIONAL` | `POST /guest/session/promote` replacement | Replaced `APPROVED` gets `guest.revoked` & zero `df:ready`/events; stale `PROVISIONAL` token rejected by `tokenHash`/`status` check; new replacement device receives positive delivery |
| Guest expiry mid-handshake | `authenticateGuestHandshake` | `guestCredential.expiresAt = past` | Rejected without `df:ready` or room join |
| Teardown hygiene | `afterEach` | Socket close & cleanup | `revocationService.getPendingHandshakeCount() === 0` after every test |
