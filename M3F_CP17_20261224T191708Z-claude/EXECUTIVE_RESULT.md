# M3F CP17: safe sign-out and access

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **M3F-N-02 (P1) was real and is corrected.** Before: after a failed sign-out the login page appeared, one session was still active, and a reload opened the workspace again. Now the work disappears at once in every tab. "Sign-out is not confirmed" stays until the server confirms: over reloads, new tabs and without a network.
- **R04F-A13:** after the sign-out request no workspace asks for anything. Before: up to five requests.
- **M3F-N-01:** the owner is told on every tab when the sign-in ends elsewhere.
- **M3F-N-03:** Try again works, also after a reload.
- **Orders and payments:** 30 sign-outs around a sent order made no second order and forgot none. A payment is stored once or not at all, and is never repeated for the next person.
- **M3-SEC-01:** all 89 routes against nine kinds of people. No route answered wrongly. A new route fails the test until somebody decides about it.

Results: units 78, 100, 153; harness 134; browser tests on a plain HTTP and a secure address.
