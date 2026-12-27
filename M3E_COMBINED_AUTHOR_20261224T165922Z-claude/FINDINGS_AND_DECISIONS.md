# Findings that remain

| Id | Finding | Where it belongs |
|---|---|---|
| CP14-F-01 | The server tells no screen about a changed price; staff see it with the next change of the order or when the old price is refused | M3F or M3G, a server change |
| CP12-F-03 | Floor, inbox, cashier and guest actions use `crypto.randomUUID`, which plain HTTP does not have. They fail on a plain HTTP address; staff order entry works | Hosting decision G03, G06, or M3G |
| CP12-F-04 | In production mode sign-in cookies are secure-only, so plain HTTP cannot be used for sign-in at all | The same decision |
| CP12-L-01 | A staff tab still running M3D does not take part in the coordination. All staff pages must be reloaded at the update | Cutover steps (CP03-F-03) |
| CP12-L-02 | Order keys must be kept while a visit is open; a future clean-up job must respect that | Whoever writes that job |

Corrected on the way and described in the phase packages: CP12-F-01, F-02, CP13-F-01, F-02, CP14-F-02, F-03.

Web Locks are not used: IndexedDB does the whole job on every origin, and a second path would exist only where it is not needed.

Three accepted test files changed: two lines and a helper in `draftVisit`, a button name and a fuller made-up answer in `draftVisit` and `lostAnswer`, and the registry of the gate. One expectation changed, because OD-E1 and OD-E3 changed the rule.
