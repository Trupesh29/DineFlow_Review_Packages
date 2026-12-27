# A. Too many reloads (M3G-N-13)

## What happens now (SOURCE_CONFIRMED)

1. `apps/operations/src/lib/realtime.ts:35-65` answers each live event at once with `invalidateQueries`. Five of the seven event groups include everything under `billing`.
2. The cashier page and the owner or manager page then ask for the list and for the open bill (`CashierBillingFeature.tsx:78-124`).
3. **The library drops the answer that is on its way and asks again** (`cancelRefetch` is true by default, `query.js`, `queryClient.js` of query-core 5.108.7). The dropped request still runs, because the page does not pass on the stop signal.
4. So while events come faster than answers, the screen shows nothing new, however many requests it sends.

**A payment waits in the same queue (INFERRED).** It uses the same browser connections as the reloads. W2 contains no payment, so nobody has measured this.

| W2 | Cashier now | Calculated with plan A |
|---|---|---|
| Events after the first order | 228 to 252 | same |
| Loads of the bill list | 225 to 249 | 57 to 88 at 300 ms an answer; 25 to 36 at 850 ms |
| Last state on screen after the last event | not measured apart | 0.4 to 0.6 s at 300 ms; 0.9 to 1.7 s at 850 ms |

The right column is a calculation from recorded event times (`evidence/reload-estimate.jsonl`), not a test.

The approved design already asks for this: "avoid global refetch storm via scoped/coalesced invalidation" (`ARCHITECTURE.md:111`) and "Use bounded/coalesced invalidation; test simultaneous snapshot and event arrival" (`ARCHITECTURE.md:128`).

## Options

| Option | For | Against |
|---|---|---|
| **A1. One reload at a time for each group, and one more if something happened meanwhile (recommended)** | No event is lost, no fixed delay, every answer is shown. One small file | New logic that needs exact tests |
| A2. Wait a fixed time, then reload once | Simple | Delays every change. With a steady stream it either starves or needs a second limit |
| A3. Fewer events cause a reload | Fewer requests | Unsafe: bill blockers depend on orders, kitchen and service requests |
| A4. Take the data from the event | No reload | Events carry no full data, and their order is not guaranteed |
| A5. Really stop dropped requests | Frees the browser queue | The server works on. The screen still starves |

## Rules of A1

One small module without React (`coalescedRefresh.ts`), used by `realtime.ts` for all staff screens.

1. **Every event is followed by a reload that started after it.** A reload that was already running does not count, whoever started it.
2. At most one automatic reload runs for each group. More events only set a mark. When the reload ends and the mark is set, one more starts.
3. A running automatic reload is never dropped, so its answer always reaches the screen.
4. No fixed waiting time. In normal service a change shows as fast as today.
5. **Actions of staff do not go through it.** Pay, finalise, reopen, correct, "Refresh" and choosing a bill reload at once, as today.
6. After a reconnect, everything reloads through the same path.
7. On sign-out, loss of access or leaving the page, all marks are cleared and nothing starts again.
8. If a reload fails, the library repeats it three times as today. Then a set mark starts one new reload. Without a mark, nothing repeats by itself.

**Longest delay:** the rest of the running reload plus one full reload. With failures, the library's repeats (1, 2 and 4 s) come on top.

The protection against older answers for the open bill (`CashierBillingFeature.tsx:117-120`) stays. Exact money, bill choice and payment messages are not touched.

## Tests, first red

| Case | Must hold |
|---|---|
| 200 events during one slow reload | Two reloads, last state shown |
| Event just before and just after an answer | A reload that began after the event |
| Reload started by a timer when the event comes | It does not count; one more follows |
| Steady stream for 30 s | The screen keeps changing |
| Failed reload with and without a mark | One more, or none |
| Payment during a stream | Sent at once; result shown; no older bill afterwards |
| Sign-out, lost access, other user, page left | No request afterwards, no data of the earlier user |
| Reconnect with a missed event | Right state without a reload of the page |
