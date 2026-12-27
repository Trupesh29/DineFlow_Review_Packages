# CP16 — Realtime Menu, Waiting Phone & Clean `MF-23` Proof

## Assessment: PASS (`FRESH_INDEPENDENT`)
- **`menu-events.int.test.ts`: 11/11 PASS** (`10s`) — all 7 missing menu mutation paths emit outbox events in-transaction (station IDs only, no prices/names), rolled-back mutations emit nothing, dish move notifies both old and new stations, zero cross-restaurant leakage.
- **`menu-live.spec.ts`: 6/6 PASS** (`@price`, `@stale`, `@order`, `@reconnect`, `@waiting`, `@old`).
- **Clean independent `MF-23` reproduction (`evidence/mf23-clean.json`):**
  - Executed on fresh exact-final scratch `F:\DineFlow-m3f-ind-scratch` (superseding tainted CP16 lab run).
  - Mutation: removed `if (getGuestPrivacyEpoch() !== startEpoch) ...` from `apps/guest/src/lib/guestPrivacy.ts`.
  - Original & restored SHA-256: `e4983e1b9ce7ff69334820f1ea857d6ed74e4ba34f01ebd5ed9b86629139f773` (`restoredExact: true`).
  - Mutant exit: `1` (`1 failed | 17 passed (18)`) — caught on intended assertion: `does not put the CSRF token back after revocation`.
  - Post-restore green rerun: `greenExit: 0` (`18/18 PASS`).
