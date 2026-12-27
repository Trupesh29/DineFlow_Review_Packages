# R04 A13 disposition: 401 responses after staff sign-out

**Disposition:** P3, non-blocking. Registered for M3 as R04F-A13 (see `M3_FOLLOWUP_REGISTER.md`). The owner accepted
this disposition on 2026-12-23.

**Full diagnosis:** `F:\DineFlow-Review-Packages\R04_FINAL_CLAUDE_20261223T082505Z-acceptance\A13_DIAGNOSIS.md`.

## Observation

During Skydive, after a manager signed out:
- `GET /api/v1/auth/me` returned `401`;
- `GET /api/v1/billing/bills` returned `401`;
- no uncaught page exception was reported.

## Classification of the 401 responses

1. **Expected `401` while starting up.** `GET /auth/me` on `/login` is the check for an unauthenticated user.
   `AuthContext.tsx` maps that `401` to "no user".
2. **Request still in flight at sign-out.** A billing `GET` that the server answered with `200` while the session
   was still valid was delivered after sign-out. Its data was not rendered.
3. **New protected request: this is A13.**
   - The server revokes the session and emits `staff.revoked`. That event reaches the client before the logout
     response does.
   - The handler in `apps/operations/src/lib/realtime.ts` invalidates `['auth','me']` and removes the protected
     queries while the views are still mounted.
   - Each mounted view refetches once and is refused with `401`.
   - Then `logout()` clears the query cache and `ProtectedRoute` navigates to `/login`.
   - This cause is inferred from the code and from timing: the requests start within 1 ms of the `staff.revoked`
     frame and 6–7 ms before the logout response. It was not confirmed with a stack trace.

## Verified safe

Checked with real-browser probes against an owned, disposable loopback runtime that was removed afterwards.

- No protected `2xx` response for any request started after logout.
- No bill data remains in the DOM after sign-out.
- No retry loop and no uncaught exception.
- Browser Back and a deep link to `/ops/owner` both show no private data.
- A kitchen or cashier account then signed in on the same tab sees no stale manager data. Kitchen is redirected to
  `/ops/forbidden`.
- The old manager cookie is refused by the server for `/billing/bills` and `/auth/me`.

The Skydive API log shows the same pattern after all 17 sign-outs, for every role.

## Evidence limits

- Tested in desktop Chromium only, over loopback HTTP. The test was not repeated on the phone or over LAN HTTPS.
- Sign-out was exercised for the manager role from the billing view. For the other roles, the evidence is the
  Skydive log.
- A non-voluntary session expiry was not exercised. That path goes through `handleUnauthorized` and is outside A13.

No application change was made for A13 in R04.
