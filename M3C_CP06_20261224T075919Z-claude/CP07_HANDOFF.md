# CP07: not started

Nothing of CP07 is in this candidate. The reason written on release, the routing and all realtime source files are unchanged.

## Where things are now (lines moved, because dead code above them is gone)
| What | Place |
|---|---|
| Release writes the free text into the event | `sessions.service.ts:1111`, `reason: input.reason` |
| Free text in the audit entry, to keep | `sessions.service.ts:1102` |
| Closing a visit writes `SESSION_CLOSED_…` | `sessions.service.ts:1299` and `1445` |
| Direct cut of the guest's own socket, safe | `realtime-revocation.service.ts:311` |
| Gateway has no rule for `guest.revoked` | `realtime.gateway.ts`, `resolveTargetRooms` |

**Two producers of `guest.revoked` are left, not three.** The third (`reason: 'replaced'`) was inside `promoteGuestCredential` and went with it. Stored events with that reason can still exist, so the strict projection has to cope with it.

The gateway's rule for `guest.promotion.ready` has no sender any more; it can go in CP07.

## Test fixtures
- To test a released or replaced socket: release, then claim (`realtime-auth-revocation.int.test.ts`, RT-01 case 2).
- Old credentials and orders: `historicalFirstOrder` in `testing/guest-admission.ts`.

## Still open elsewhere, unchanged
M3D: D-08 sequence, `ORD-000123`, M3-MIG-01. M3E: R04I-C-04. M3F: R04F-A13, F-NEW-08. M3G: RAM-UPG-F01 / M3-G-REG-04, full M1 and M2 gates, load, real phones and codes, response times, **and whether the check of an old unanswered first order can be retired (D-C02)**. M4: G05-REQ-11. CP03-F-03: real database cutover.
