# Source Attribution & Commit Lineage

- **Branch:** `feat/m2f-exceptions-closure`
- **Phase 3 Audited Candidate SHA:** `d76dc461f0fe04b995425c45e79cfb48706b9bdd`
- **Phase 3 Evidence Baseline Commit:** `d1801dbbe892fb703c556c9f67eb99432f24c0ad`
- **RT-01 / F01 / F02 / A10 Implementation & Test Commit:** `c27000767c9ca47625205de20c298e196e274efd`
- **RT-01 Test Teardown Cleanliness Commit (Immutable Tested Source SHA):** `cc690527704acbe8f393d636a50b92e90abab09c`

## Modified / Created Files (`d1801db` → `cc69052`)

| File | Change Summary |
|---|---|
| `apps/api/src/realtime/socket-auth.ts` | Expose server-side `tokenHash` and `expiresAt` on `AuthenticatedGuestSocketContext` |
| `apps/api/src/realtime/realtime-revocation.service.ts` | Enforce single-instance `Adapter` boundary, monotonic sequence fencing, pending-handshake registry, and strict admitted-only `emitToAuthorizedRooms` |
| `apps/api/src/realtime/realtime.gateway.ts` | Register pending handshake before first `await`, pre/post-join scope fencing & authoritative PostgreSQL rechecks, synchronous atomic commit to `df:ready`, fail-closed error cleanup |
| `apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts` | New 4-test deterministic integration suite for RT-01 barriers (staff + guest + adapter + teardown) |
| `apps/api/package.json` | Include `realtime-auth-revocation.int.test.ts` in `test:int:raw` |
| `scripts/verification/run-int-tests-altorder.mjs` | Include `realtime-auth-revocation.int.test.ts` in alternate integration order |
| `apps/api/src/modules/billing/tests/m2f.int.test.ts` | Full 17-table sorted scoped snapshots (`captureScopedSnapshot`) & realtime positive-control probes for F01/F02 |
| `apps/guest/src/lib/guestPrivacy.ts` | Monotonic privacy epoch guard (`clearPrivateGuestState`, `runEpochGuardedGuestQuery`) |
| `apps/guest/src/lib/realtime.ts` | Clear private state, CSRF token, and table/session queries via `clearPrivateGuestState` on `guest.revoked` |
| `apps/guest/src/features/bill/GuestBillView.tsx` | Guard `bill` and `receipt` queries against `401` and stale post-revocation responses |
| `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx` | Epoch-guarded queries, session-drop UI/cache/cart clear, `pageshow`/`visibilitychange` revalidation, `320px` `DishCard` & tab-bar responsive fix |
| `tests/e2e/m2f-exceptions-recovery-closure.spec.ts` | Add `A10 Extended` browser test (`#root` React Query cache inspection, stale GET race, `goBack`/`goForward`, forced WS probe, `320px`/`390px` responsive/keyboard, Family B T6 isolation) |
| `scripts/verification/verify-m2f-ramanam.mjs` | Filter closed `T6` session (`ds.status = 'CLOSED'`) and verify updated settled receipt totals |

## Preserved Verified Tags

`m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`, `m2e-verified` — all unchanged.
