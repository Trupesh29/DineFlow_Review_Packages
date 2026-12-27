# Sign-out (R04F-A13, M3-SEC-03)

## Today

1. Request leaves. 2. Server revokes and tells the socket. 3. The page removes its data **while the screens are still there**, so each asks again and gets 401. 4. The answer arrives. 5. Unsent orders and data are cleared, login page.

R04 measured two to four such requests. No data leaked. New from reading: a **failed** request ends the same way as a good one (M3F-N-02).

## Proposed order

1. **Mark "signing out".** The route guard shows "Signing out…" instead of the workspace. All screens, timers and the connection end at once, in one place; the 22 queries need no change.
2. Cancel open reads, also `/auth/me`, so a late answer cannot bring the person back.
3. From now on the operations client sends nothing but the sign-out and `/auth/me`. A request stopped here **certainly never left**.
4. Send the sign-out.
5. **Confirmed:** clear unsent orders in all tabs, clear data and token, login page.
6. **Not confirmed:** ask `/auth/me`.
   - 401: it did work. As step 5.
   - 200: still signed in. Say so, offer "Try again" and "Back to work".
   - No answer: stay on a page without any work on it. "Sign-out is not confirmed. This device may still be signed in." Try again.

The token is dropped only in step 5.

## What must not be lost

| Moment of sign-out | Result |
|---|---|
| Confirm pressed, record not written | Nothing sent; order cleared with the rest after step 5 |
| Record written, request stopped by step 3 | It never left, so the record ends. Only for a first try, never for a repeat |
| Request on its way | Record stays, for the same person's next sign-in |
| Payment on its way | The server stores all or nothing; the bill shows it |
| Browser offline | Step 6, no answer |
| Sign-out failed | Unsent orders stay until it is confirmed (refines OD-E4) |

No automatic repeat, no other person's records, no change to the 401 rule of M3E.

## Revoked from elsewhere

Stays as it is for this page, with one correction: the owner workspace keeps its connection on every tab, not only on Billing (M3F-N-01).

## Files

`AuthContext.tsx`, `ProtectedRoute.tsx`, `lib/api.ts` (a subclass there; the shared client stays), `lib/realtime.ts`, `OwnerWorkspace.tsx`, and in `WaiterPosPanel.tsx` the difference between "never left" and "no answer". The server does not change.

**Limit:** a person who loses the network can walk away from a page that says "not confirmed". The server cannot be told without a network; the sign-in then ends by its own time.
