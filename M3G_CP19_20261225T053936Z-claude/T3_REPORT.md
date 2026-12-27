# RAM-UPG-F01, the failure nobody could explain

**Registered runs: 20 of 20 passed under load. Not reproduced on the gateway of the M2 harness.**

**On the gateway of that day: reproduced once in ten runs, with its cause.**

| | Failure of 23 December | Run 10 today |
|---|---|---|
| Message | `fetch failed` | `fetch failed` |
| Seen by the API | no | no |
| Server errors | none | none |
| Place | `scenarios.ts:399` | `scenarios.ts:330` |
| Error code | not recorded | `ECONNRESET` |
| Connection had been idle | not recorded | 6.1 s |
| Gateway closes idle connections after | 5 s | 5 s |

**How it happens:** the test program keeps a connection for later. While it waits, the gateway closes it after 5 seconds. If the test program is busy at that moment, it does not notice, uses the closed connection, and the request is lost before it reaches anything.

**Alone, without DineFlow** (`evidence/t3/sweep.json`): 9 of 18 requests lost when the client was blocked across the 5 seconds, 0 of 18 with 120 seconds. My first sweep found nothing, because its client closed the connection first; it is kept.

**What may be said:** the same failure, in the same arrangement, is explained by the test gateway. **What may not be said:** that the run of 23 December had this cause. Its code was not recorded. It is very likely, not proven.

**Product:** nothing was half written. The dish stayed as it was, and no order, bill or payment was doubled. The product's own proxy settings keep connections for 65 seconds.

Load: scenarios T1, T2 and the finance checks beside it. In the second batch 22 companion jobs ended at once because of a name used twice; the 22 after them ran for 272 seconds, against 278 in the first batch.
