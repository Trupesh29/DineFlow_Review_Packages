# CP20 evidence, checked again

Labels: **RECALCULATED** = I computed it again from the raw requests, without the CP20 report code. **SOURCE_CONFIRMED** = read in the code at `beb3b47`. **INFERRED** = a conclusion nobody has tested. CP20 itself stays AUTHOR_VERIFIED. I wrote it, so this is not an independent check.

## Results

| Run | Reported | Recalculated | Agrees |
|---|---|---|---|
| W1, 3 rounds | Reads p95 178 / 183 / 207 ms, pooled 186 | Whole run with its start: 186 / 191 / 218 ms; no 5xx, no dropped request | yes |
| W2, 5 rounds | Slowest answer 32 to 52 s | 46.5 / 52.1 / 31.9 / 31.9 / 34.5 s | yes, but see E-02 |
| W3, 5 rounds | All back within 5 s | 19 to 22 requests cut in each round, all expected; 0, 6, 2, 11, 0 double presses refused | yes |
| W4 | 24 payments, 24 receipts | No 5xx, no dropped request in the repeat | yes |
| W5 | 374 to 384 MiB | Same; ten connections, all idle in 941 of 1,211 seconds and at the end | yes, but see E-05 |
| W6 | 300 clients under 500 ms, 400 not | No 5xx in 52,575 requests | yes |
| W7 | Taken from CP19 | 20 runs under load (MG-04) and 10 on the old gateway (MG-06), commit `74c0753`. The only later change is one line in a test | yes, equivalent |
| W8, 5 rounds | 8 / 17 / 11 / 14 / 14 answers of 500 | Same, also in the server log | yes, but see E-01 |
| W9 | Targets met | Same | yes, but see E-07 |
| Polling | Within 10 % | Same | yes |
| Books, MG-38 | Right after all 24 runs and the 3 that did not count | Read from the 27 result files | yes |

27 starts are recorded: 24 counted, 3 not. Ledger: 44 checks, of which 23 AUTHOR_VERIFIED, 1 CONDITIONAL, 20 NOT_RUN; 18 planted faults, 16 caught, 2 NOT_RUN (NG-10, NG-17). Nothing is promoted here.

## Points to correct or to weigh

| Id | Point | Effect |
|---|---|---|
| **E-01** | CP20 says that "other tables" got a 500 in W8. **That was too wide.** All 64 errors went to staff (waiters, manager). The 50 order reads of phones at other tables all succeeded, in at most 162 ms | Correct the wording of M3G-N-15. Staff screens cover the whole restaurant, so the harm is still real |
| **E-02** | W2 is worse than its slowest answer shows. The last answer for the bill screens came 49 to 86 s after the first order. Up to 504 requests of one screen were open at once. The kitchen was also over 10 s in rounds 1 and 2 (11.0 and 14.6 s) | A correction for the bill screens alone may not be enough. Plan A covers all staff screens |
| **E-03** | "Six requests at a time" is a setting of my load program. For the real browser I counted requests (216 and 216) and the longest wait (32.5 s), not the number open at once | INFERRED for real browsers. Measure it next time |
| **E-04** | The load program does not repeat failed reads. The real staff pages do, three times (library default, no other setting in `providers.tsx`) | W8 shows less load than real pages would make |
| **E-05** | W5 checks "at most 10 connections", but the pool can never have more than 10. The check cannot fail | The raw data does support the result. Replace the check |
| **E-06** | The end of W1 took 13 to 18 s and not 1 min. W5 and W9 use the same code | No counted minute is missing. Owner decides |
| **E-07** | W9 limited the JavaScript heap to 256 MiB. The process reached 311 MiB. The plan says "API limited to 256 MiB" | MG-37 has a reservation. Owner decides |
| **E-08** | NG-13 and NG-14 ran at 16:39, before the tools were fixed at 16:51 | Repeat both with the next tools. NG-12 and NG-15 were repeated |
| **E-09** | The bill-history run has all 75 measured reads, 15 at each of five sizes. Only its closing was cut. A Windows update ran at the same time | Exploratory. Time and size are usable. The 951 MiB are an observation, not proof of a cause |
| **E-10** | At closing, the program waits 30 s for open answers but does not fail if one is left | No such case in the data. Make it a check |
| **E-11** | The books are checked by the same SQL twice, in two processes | An independent reviewer should write their own |

## Tool versions

| Runs | `run.mjs` | `world.mjs` |
|---|---|---|
| W0, W1, W2 | `936c61f7ed01` | `153d26850644` |
| W3 | `a8e1fec81df7` | `153d26850644` |
| W4, W5, W6, W8, W9, polling | `a8e1fec81df7` | `fcc8cfe26e9c` |

| Change | When | Does it touch earlier counted runs? |
|---|---|---|
| W8 no longer reports `no5xx` and `notStopped` as passed | Before all counted runs | No |
| Wait for table turns (`busyTurns`) | Before all counted runs | No |
| Books check finds a missing order | Before all counted runs | No |
| W3: a second press during the cut is expected and counted | After W3 round 1 failed | No. Only W3 uses it |
| Closing order | After W4 failed | It can only remove a false failure. Earlier runs had none |

**Nothing in CP20 has to be repeated for itself.** After a product change, all of it lapses for the changed parts anyway (EVIDENCE_REUSE_MATRIX.csv, last row).

## Stops and failures

- W2 round 3: Chrome used the memory; stopped at 0.645 GiB; one repeat, approved by you. W3 round 1 and W4: faults of my program, repeated in full. All first results are in `evidence/failed`.
- The watchdog stops at the first reading under 0.7 GiB and starts at 1.5 GiB or more. In its tests everything was gone after 187 to 205 ms, and after 2.03 s when a program ignored the signal. In real use: 298 and 331 ms. I find no "1.8 s" in the evidence.
- The CP19 exception was not used. No four-core limit was set.
- `dop-postgres`, `dop-redis` and their network belong to `F:\DataObservability` and are still there. Not touched.
