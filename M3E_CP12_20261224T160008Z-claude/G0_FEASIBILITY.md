# G0: can two tabs decide together on plain HTTP?

**Yes.** IndexedDB runs one read-write transaction at a time for the whole origin, and exists on plain HTTP. Nothing on the server changes.

## What each origin offers (measured)

| Origin | Secure | Web Locks | IndexedDB | randomUUID | Result |
|---|---|---|---|---|---|
| http://192.168.56.1 (Chromium) | no | no | yes | no | 26 of 26 |
| http://192.168.56.1 (Edge) | no | no | yes | no | 26 of 26 |
| http://127.0.0.1 | yes | yes | yes | yes | 26 of 26 |
| https://192.168.56.1 | yes | yes | yes | yes | 26 of 26 |

The pages ran in two or more separate browser processes. The control, which looks first and writes afterwards, makes two orders each time, so the probe can see the failure.

## Steps

1. **Confirm pressed.** One transaction checks: same sign-in, same order revision that staff saw, no other order on its way. It writes key and exact content, first the readable copy, then the record. Only after the commit does a request leave.
2. **Answer: placed.** One transaction, only if the key still matches: the sent entries leave the order, the key is noted as settled, the record goes.
3. **Answer: refused.** The record goes, the order stays. A refused repeat proves nothing, so then the record stays.
4. **No answer.** The record stays, without any time limit. Staff repeat it (same key, same content) or ask the server.

No transaction is open during a request.

## When something ends in the middle

| Moment | Afterwards |
|---|---|
| Before the commit | Nothing sent, order unchanged |
| After the commit, before sending | Record shown in every tab; repeated with its key: one order |
| After the server stored it, before the answer | The same; the server answers with the first order |
| Whole browser killed after the commit | Record is there after the restart (tested by killing the process) |
| localStorage older than IndexedDB after a crash | Sent dishes come back for a moment and are removed again |
| No storage, full storage, aborted transaction | Nothing is sent; staff are told |
| Record or order that cannot be read | Blocks; removed only by staff |

## Limits

- **Web Locks are not used.** The order preferred them as an extra where they exist. They would add a second path that plain HTTP never takes, and IndexedDB already does the whole job on both. The server also accepts a key only once.
- **Old tabs.** A tab still running M3D knows only the localStorage copy and does not take part in the transaction. Its record is honoured, but two such worlds cannot be atomic. At the update every staff page must be reloaded; this belongs to the cutover steps.
- **Different browsers, devices or profiles** share nothing. Two staff members can each send an order for a table, as before.
- **Server memory.** Keys carry an expiry of one hour that nothing enforces, and nothing deletes them. A future clean-up job would make an old repeat a new order; it must keep keys of open visits.
- In production mode the server marks sign-in cookies as secure-only. A browser then does not return them over plain HTTP, so staff could not sign in there at all. The tests use development mode. This is a hosting decision (G03, G06), not changed here.
