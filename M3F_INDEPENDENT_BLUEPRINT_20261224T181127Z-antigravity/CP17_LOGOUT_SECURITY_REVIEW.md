# CP17 — Logout & Authorization Security Review (R1)

## Source Verification (All `NOT_RUN` for Runtime Reproduction)
- **`M3F-N-02` (Recommend upgrading P2 → P1):** `AuthContext.tsx:49-57` clears drafts, removes queries, and sets `['auth','me'] = null` inside `finally`, even when `POST /auth/logout` fails. The server session and cookie remain valid — on a shared tablet, reloading reopens the workspace.
- **`M3F-N-03` (P3):** `packages/api-client/src/client/api-client.ts:178-184` drops `this.csrfToken = null` in `finally` even on failed logout, causing a retry to fail with `403`.
- **`M3F-N-01` (P2):** `OwnerWorkspace.tsx:28` calls `useOpsRealtime(Boolean(user) && activeTab === 'billing')` — an Owner on Tables, Menu, Stations, or Settings never receives remote session revocation events. (Manager is always on Billing.)

## Proposed State Machine (with Independent Hardening)
`AUTHENTICATED` → `LOGGING_OUT (locally locked)` → `REVOKED_CONFIRMED` | `LOGOUT_UNCONFIRMED (locked, retry)`
1. **Immediate local lock:** Hide workspace, unmount screens/timers/socket, cancel in-flight reads including `/auth/me`, and set a **durable local logout-lock marker** (origin-scoped, **zero credentials** — prevents reload-while-offline from reopening the workspace).
2. **Request gate:** While locked, operations API client permits only `/auth/logout` and `/auth/me`. Requests stopped here **certainly never left** (distinct error class so first-try POS submissions can clear their intent record safely; never clear repeat attempts).
3. **Server logout attempt:** Keep CSRF token until revocation is confirmed.
4. **Confirmed (`204` or authoritative `401` on `/auth/me`):** Clear unsent POS drafts in all tabs (`releasePosCarts()`), keep unanswered submission records (`dineflow-pos-submission-v1:*`), clear query cache & CSRF token & lock marker, navigate to login.
5. **Unconfirmed (network error / 5xx):** Check `/auth/me`:
   - `401` → treat as confirmed (step 4).
   - `200` → still signed in; show `"Sign-out failed"` with `Try again` and explicit `Back to work`.
   - No answer → stay on locked blank screen: `"Sign-out is not confirmed. This device may still be signed in."` with `Try again` (persists across reload!).
6. **Owner realtime fix:** Move `useOpsRealtime(Boolean(user))` to cover **all** Owner tabs, not only Billing.
