# How a sign-out goes

1. **Noted** in localStorage and IndexedDB: a random number and the time. No name, no credential.
2. **Hidden:** the app shows only the sign-out page. Screens, timers and connection are gone; loaded data and requests that wait for a network are dropped.
3. **Closed:** the client sends nothing but `/auth/logout` and `/auth/me`.
4. **Asked.** Only 204, or a 401 in the server's own words, counts.
5. **Confirmed:** unsent orders, data, token, then the note.
6. **Not confirmed:** Try again. Also by itself on loading and when the network returns.

| File | Part |
|---|---|
| `signOutLock.ts` | The note |
| `AuthContext.tsx` | The steps |
| `SignOutPage.tsx` | What people see |
| `lib/api.ts` | What may be sent; late answers |
| `api-client.ts` | Token kept until confirmed |
| `posCarts.ts` | Clears only for the sign-out still open |
| `WaiterPosPanel.tsx` | "Never left" against "no answer" |
| `OwnerWorkspace.tsx` | Connection on every tab |

The server did not change.
