# The stop gate for part C1

| Probe | Rounds | Others that failed | Slowest answer to others |
|---|---|---|---|
| W8: 12 changes on a visit locked for 5 s | 5 | **none** (CP20: 8, 17, 11, 14, 14) | 1.7 s |
| 60 orders at once from one phone | 5 | **none** of 800 | 2.4 s |
| The same 60 orders, and the visit is held for 5 s | 5 | **31, 34, 36, 34, 34** of 160 each | 4.8 s |

**Result: STOP.** Your rule: if requests that have nothing to do with the busy visit fail, no further step. They do in the third probe.

## Why

- C1 ends each wait after 2 s. That frees the connections for twelve changes, but not for sixty: the next ten take the free connections at once and wait 2 s too.
- Everybody else stands behind them and gives up after 3 s. All 283 disturbed requests have the same cause in the new log: `DB_POOL_TIMEOUT`.
- Without a held visit, sixty orders are finished in under 1 s, so nobody waits too long.

## What stayed right

- Books right after all seven runs. As many orders as answers; the same key gave one order.
- Every failed request left exactly one cause line (578 of 578 in the third probe).

## How likely is the third probe

It needs both at once: one phone that sends 60 orders in the same moment, which the page cannot do, and something that holds this visit for seconds. In CP20's normal service the longest wait for a connection was 58 ms. So it is an attack or a fault, not daily work. **That is a reason for your decision, not for me to pass the gate.**

## Limits of the third probe

- The load program does not repeat failed work of cooks and waiters, so some dishes stayed open at the end ("came to rest: no"). Three simulated phones showed nothing after a failed read; the real page repeats it. Both are properties of my program.
- The old version was not put through the two 60-order probes. In the test with twelve changes it got stuck completely (`evidence/C/red-visit-lock.json`).
