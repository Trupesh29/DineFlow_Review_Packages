# R04-H continuation: root-cause report for the two `m2f_browser` hangs

Failed run being explained: official gate `20261222T160610Z-445eb48a` → `M2F_RAMANAM/20261222T162733Z-b4ef1bab`
(preserved in the previous package, `evidence/gate2/`). Spec `tests/e2e/m2f-exceptions-recovery-closure.spec.ts`.
Both failures hit the 240 s test timeout. Neither produced a Playwright call log or an HTTP 409.

## Method

1. Reproduced with the official stage's fixture (owned disposable DB, same migrate/seed/nginx/API),
   with full Playwright trace and a 20 s action timeout for localization only (`tools/diag-m2f.mjs`,
   scope DIAGNOSTIC_ONLY). Seven unmodified runs on `595dec4` **passed 28/28**: not deterministic.
2. Compared request order between a passing and the failed run.
3. Built the pre-R04-H code `9ce0f7c` in an isolated worktree and ran both under the same injected
   API latency (100–400 ms, `tools/latency-proxy.mjs`; product and tests unchanged).
4. Forced the suspected conditions deterministically and ran red/green on the real test.

## RC1: `:118` queued cancel: the test waited for a request that is never sent

The spec holds "the next `GET /staff/orders*`" and awaits it after re-selecting table T1. TanStack
Query reuses a fetch that is already in flight for the same key. So if a realtime-triggered refetch of
T1's orders is still running, re-selecting T1 sends **no new request**, the route handler never fires,
and `await heldOrdersGetSeenPromise` (unbounded) hangs until the 240 s test timeout.

- Failed run: the POS order's realtime refetch batch (request #43, `orders?sessionId=`) arrived after
  T1 was selected. No further `orders` request and no cancel POST followed. The page snapshot shows
  T1 focused with both **Cancel item** buttons present and no reason field.
- Forced in flight (`evidence/repro/race`): the original gate reports "never requested" on **both
  `595dec4` and `9ce0f7c`**; a gate that first waits for in-flight reads captures the request.
- Red/green on the real test (`evidence/diag/rc1-red-*`, `rc1-green-*`): original → test timeout with
  the gate's signature; fixed → pass under the same forced condition.

**Classification:** test synchronization defect, pre-existing. Not an R04-H product regression.

## RC2: `:568` settled receipt: cascade from RC1

`:568` cooks and serves with `.first()` **Start preparing / Mark ready / Mark served** on the same
database. After `:118` stalls, T1's Filter Coffee is still queued and is older than T6's, so `:568`
prepares and serves T1's. T6 keeps an active kitchen task, `canFinalize` stays false, **Finalize bill**
never renders, and the unbounded click hangs. The `finally` block's teardown error then hid that.

Proof (`evidence/diag/h2-cascade-*`): stopping `:118` early makes `:568` fail at exactly
`getByRole('button', { name: 'Finalize bill' })`. The final DB shows T1 coffee `READY` and T6 coffee
`QUEUED`.

**Classification:** cascade. The L01 finalize/blocker logic behaved correctly.

## Related pre-existing races found under latency (also on `9ce0f7c`)

| Where | Observed | Cause | Disposition |
|---|---|---|---|
| `:342` manager post-prep cancel | `409 ALREADY_PREPARING` (sent `expectedVersion: 1`) | confirmed from a view not yet refreshed to PREPARING | **Fixed in spec** (wait for PREPARING) |
| `:717` waiter close T6 | `409 STALE_VERSION` | closed from a floor view not yet refreshed after begin-checkout | **Fixed in spec** (wait for CLOSING) |
| `:503` / `:609` guest **View cart** missing | button never appears | **product bug**, see F-CART below | **Not fixed**: needs authorization |
| `:533` guest water **Requested** missing | list stays empty | **product race**, see F-REQ below | **Not fixed**: needs authorization |

The server's 409 responses are correct optimistic-concurrency behaviour in both spec cases.

After the fixes, five latency runs on HEAD: 19/20 tests passed (the one failure is F-REQ).
Without injected latency: the official M2F stage passed 4/4 twice (DB proof PASS).

## New product findings (pre-existing, unchanged from `9ce0f7c`, not fixed)

**F-CART (proposed P2): a first-time guest's cart can be emptied.** `GET /guest/session` returns 401
for a visitor with no credential yet. `runEpochGuardedGuestQuery` treats every 401 as a lost session
and calls `clearPrivateGuestState`, whose default is `clearCart: true`
(`apps/guest/src/lib/guestPrivacy.ts`; the session query in `GuestTablePage.tsx` does not pass
`clearCartOnUnauthorized`). If the 401 lands after the guest added a dish, the cart is wiped.
Changing it touches the guest privacy/revocation clearing policy (the A10 requirement), so it was
not changed. Suggested fix for approval: clear the cart on 401 only if this browser previously held
an authenticated guest session; keep the revocation path and its tests unchanged.

**F-REQ (proposed P3): a new service request can fail to appear.** When the service-requests query is
on its very first fetch, `invalidateQueries` after a successful POST reuses that older in-flight fetch
(TanStack only cancels a refetch when data already exists). The guest sees no "Requested" until the
next live update. Suggested fix: cancel that query before invalidating in
`GuestServiceView.tsx`/`GuestBillView.tsx`.

Either could still make the M2F stage fail on a heavily loaded machine (the `:475`/`:568` tests).
