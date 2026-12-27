# Concurrency, transactions, money

| Question | Proof on the final candidate | Result |
|---|---|---|
| Two orders, one moment, any mix of guest and POS | 4 regressions | Both placed, own numbers, right visit |
| Many at once | 32 orders, 8 visits, two application instances, all from the same start number | 32 placed, 32 numbers; each visit exactly 2 tasks, 2 bill lines, 33,600 paise, 4 events, 4 deliveries, 4 audit entries |
| Separate processes and a restart, nothing forced | 576 orders through two processes, one restarted midway, up to 48 in one second | 576 stored, 576 numbers, bills exact, no violation, no deadlock. **The CP05 candidate lost 9 under the same load** |
| Waiting for an unfinished order | First order stopped after taking its number | The second gets the next number at once |
| Giving up | Failure injected after the kitchen task | No order, item, task, charge, event or audit entry; the number is free again |
| Idempotency, guest and POS | Three equal requests at once and one later | One order, one number; changed content gives 409; another key gives another order |
| Another day, same clock time | Old order kept, clock moved one day | Next number; old order unchanged in every field |
| A second is full | 900 numbers used | Goes on in the next second |
| Nothing free | 1,800 used | 503 `ORDER_NUMBER_UNAVAILABLE`, nothing stored, key not used up |

**Locks.** The new claim never waits, so it has no place in the lock order and cannot join a deadlock. It uses a lock space of its own and cannot meet the idempotency locks. The insert no longer waits for another order's insert, which it could before.

**Cost.** One short extra query per order. Time per burst of 48 orders was about the same as before (`millisecondsPerRound`).

**Not covered by this proof.** An application of the old version running beside the new one does not take the claim, so an insert could wait for it as before; the unique index still protects. The cutover order (stop everything first) excludes that case.

Raw: `evidence/green/two-processes-c01*.json`, `gate/api.json`, `number-repeats*`; old version: `evidence/red/`.
