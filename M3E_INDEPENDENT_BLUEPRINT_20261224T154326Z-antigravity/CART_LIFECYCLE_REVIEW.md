# M3E Cart Lifecycle Review (CP12 — R1)

- **Cart key:** `dineflow-pos-cart-v1:<restaurantId>:<staffId>:<visitId>` (include `restaurantId` for defense-in-depth alongside `staffId` and immutable `visitId`; never table number alone).
- **Storage hardening:** Add schema version + defensive `try/catch` around `JSON.parse` in both cart store and `posSubmission.ts:20,41`; treat corrupted/unreadable storage as empty fail-closed with clear operator notice.
- **No credentials or sensitive customer data** in `localStorage`.
- **Late-response fix (`R04I-C-04` A→B→A):** Never subtract solely by `lineKey` against the current cart after an async response. Track an explicit immutable submission snapshot / `lineId` / cart `revision` so that returning to A and adding a fresh Dosa while A's previous request is in flight **preserves the new Dosa** when the late response resolves.
- **Closed / `CLOSING` visit carts:** Keep visible and read-only until explicit discard or sign-out (`OD-E3`); never migrate to a new visit at the same table.
- **Sign-out vs expiry (`OD-E4`):** Explicit sign-out removes that staff member's carts across tabs (via `storage` event / state wipe); session expiry (`401`) retains drafts for the same authenticated user; different user login clears prior user's drafts.
- **Attempt records:** Keep `dineflow-pos-submission-v1:<visitId>` across sign-out so an unanswered kitchen order is never silently forgotten.
