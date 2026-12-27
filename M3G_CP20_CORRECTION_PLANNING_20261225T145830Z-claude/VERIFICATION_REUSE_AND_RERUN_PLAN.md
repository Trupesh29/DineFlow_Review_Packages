# What must run again

Rule of the reviewed matrix: a product change ends every result that depends on it, and **both gates run again**.

## Reuse

| Evidence | After the correction |
|---|---|
| CP19 gates, T1 to T8, R04 map | History only. New gates needed |
| W7, T3 (20 and 10 runs) | Reuse only if the reviewer agrees: gateway and test unchanged. **But C and D change the API**, so I plan 5 new T3 runs |
| W0 | Repeat, 5 min, as the new reference |
| Watchdog, isolation | Same files: short control before use |
| Planted faults NG-01 to NG-09, NG-18 | Reuse with unchanged tools; the gates cover the product side |

## Load

| Run | How | Why | About |
|---|---|---|---|
| W0 | 1 × | reference | 6 min |
| W1 | 3 ×, with a real page and the full last minute | N01 to N03 | 34 min |
| W2 | 5 ×, unchanged, target 10 s unchanged | A, B | 9 min |
| W2 with payments | extra, 2 ×, three payments during the burst | payment in the queue | 4 min |
| W3 | 5 × | reconnect uses A | 8 min |
| W4 | 1 × | payments and turns | 10 min |
| W5 | 1 ×, with a check that can fail | memory | 21 min |
| W6 | 1 × | new limit | 11 min |
| W8 | 5 ×, unchanged; then with more actions | C | 7 + 4 min |
| W9 | 1 ×, limit as you decide | memory | 11 min |
| Polling | 5 min | reload logic changed | 7 min |

**The load program must change too.** It has its own copy of the page's reload rules (`client.mjs`). Without a change, W2 would measure the old behaviour. It should use the same `coalescedRefresh.ts`, call the new views and repeat failed reads as the page does. Before counting, compare it again with a real page, request by request, and count the requests open at once in the real browser.

## Gates on the finished candidate

1. Type check, lint, build, unit and integration tests, both orders.
2. M2 gate, full profile. It contains M1 and T1 to T8. **It needs committed code**, so I ask for a commit only in the throw-away copy, as in CP19. M1 stage 2 with four cores applies only if you allow it again, and never to load runs.
3. M3 gate, 647 checks, and the R04 comparison.
4. Books: own SQL after every run, and one paisa more must be found.

Row by row: ACCEPTANCE_AND_NEGATIVE_CONTROL_LEDGER.csv.

## Memory

- One heavy run at a time. Start at 1.5 GiB free or more; for W2, W6 and the M2 gate I wait for 2.5 GiB, steady for two minutes.
- Stop at the first reading under 0.7 GiB. No exception, no smaller load, at most one repeat with a proven outside cause.
- Before the start: Chrome closed, no Windows update running, and `dop-postgres` and `dop-redis` stopped **by you** if you do not need them.
