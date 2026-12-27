# CP17 — Durable Logout Security, `N-07` Disposition & 89-Route Matrix

## Assessment: PASS (`FRESH_INDEPENDENT`)
- **Durable local logout lock (`signOutLock.ts`, `AuthContext.tsx`, `SignOutPage.tsx`, `lib/api.ts`):**
  - Dual-stored in `localStorage` + IndexedDB (`exclusively`), **zero credentials** (random 128-bit ID + timestamp only).
  - Workspace unmounts immediately; `opsApi.stopWhile(() => readLock() !== null)` blocks all requests except `/auth/logout` and `/auth/me`.
  - `saysSignedOut(err)` requires `401` with `SESSION_EXPIRED` or `UNAUTHENTICATED` (ignores proxy/generic 401s).
  - CSRF token retained until revocation is confirmed (`M3F-N-03` closed).
  - `useOpsRealtime(Boolean(user))` active across **all** Owner tabs (`M3F-N-01` closed).
  - Unconfirmed sign-out persists across reload/new tab/crash (`M3F-N-02` P1 closed).
- **Deviation — Omission of `"Back to work"` button:** Independently assessed as **strictly safer** on shared restaurant tablets (prevents resuming an unrevoked session). Recommend explicit owner ratification at freeze.
- **Fresh independent evidence:**
  - `route-access.int.test.ts` (**89×9 matrix**, dynamically introspected from live Express router): **5/5 PASS** (`16s`).
  - `SignOut.test.tsx`: **17/17 PASS**.
  - `sign-out.spec.ts`: **5/5 PASS** (`@quiet`, `@elsewhere`, `@orders`, `@payment`, `@people`).
- **`M3F-N-07` independent classification:** `reconcileStaffPosOrder` (`orders.service.ts:399, 456-464`) checks `idempotency_records` scoped to `(restaurantId, sessionId, key, staffId)` and returns `{ outcome: 'NOT_COMMITTED' }` if absent, revealing zero cross-restaurant existence or data and mutating zero rows in any other restaurant. **Classified safe P4 (anti-enumeration).** Recommend explicit owner acceptance at freeze.
