# Every attempt that failed

No product fault was found. Raw notes in the order they happened: `evidence/failed/attempts.txt`.

| When (UTC) | What | Kind | What followed |
|---|---|---|---|
| 04:5x | The observer script was not written | tool | no test ran |
| 05:0x | Static checks started with a relative path | invocation | none of the six started |
| 05:04 | Journey traces not unpacked, so empty lists looked like clean ones | tool | the runner now fails without a trace |
| 05:1x | Old versions started with a wrong file path | invocation | no test ran |
| 05:12 | Candidate e84233a8: **12 of 13** order-number checks, one over 5 s | **test without margin** | measured, then the test was changed |
| 05:16 | 18 of 18 timed runs over 5 s while measuring | diagnosis | each ran into the next; repeated with the limit lifted, scratch copy only |
| 05:19 | Candidate f10c5e83: **9 of 13** | **computer saturated** | cause searched before anything else |
| 05:25 | Final candidate 110ce1fa: **7 of 13** | **computer saturated** | CPU 100 % throughout, round trip 8 ms instead of 0.5 |
| 05:30 | Cycle 1: harness 107 of 109 | setup | folder `.verification-cache` missing in a fresh copy; whole cycle started again |
| 06:11 | Cycle 2, step 13, twice: database name, then empty folder already there | tool | no test had started; continued at that step |

## The saturated computer
After a file in `F:\DineFlow` changed, the open Antigravity IDE started git processes by the dozen for up to a few minutes. Both slow windows followed an edit; the quiet probe between them did not. When the git processes ended, CPU went from 100 % to 18 % and the round trip back to 0.6 ms within seconds (`evidence/load/`).

**What I did about it:** no more edits in the repository, and a start condition fixed before the final cycle: CPU below 60 % and at most 3 git processes, three times in a row. It only decides when a step may start and never repeats one.

## The final cycle
Cycle 2 is the evidence. Every step ran its tests once and passed. The final candidate did fail once before it, in the 05:25 trial above; that is not hidden by the cycle.
