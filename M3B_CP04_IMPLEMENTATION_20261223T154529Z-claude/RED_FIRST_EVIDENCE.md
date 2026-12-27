# Red first

The test file was written before any product code and run on **unmodified CP03**. `evidence/red/workspace-equals-head.json`: 132 API and package files compared with commit `397f6091`, none different (line endings ignored).

- Log: `evidence/red/int-baseline.log`. Test file as run: `evidence/red/release-pending-orders.int.test.ts.txt`, byte-identical to the candidate's.
- **22 of 53 failed, no time-out. The same file on the candidate: 53 of 53** (`evidence/int-cp04-1.log`).

| Fault, reproduced at run time | What CP03 did | Failing checks |
|---|---|---|
| **F-NEW-03** | `409 GUEST_CREDENTIAL_INVALID` for a waiting order of a released, expired, or noticed-expired phone, and after a submission that beat the release | 4 |
| **F-NEW-07** | An order expired by a read was then accepted, answer 200 | 1 |
| F-NEW-07, late acceptance (P-03) | Accepted at the deadline after waiting for visit, order, menu or bill | 4 |
| CP04-P-02 | An accepted order also announced as expired; two readers announced one expiry twice | 2 |
| CP04-P-04 and the guard | Accept, reject and withdraw each overwrote an expiry, and each succeeded at the deadline | 6 |
| CP04-P-01 | Floor said `NONE` for an expired phone | 2 |
| CP04-P-05 | The typed reason arrived in the guest's socket message | 1 |
| CP03-F-02 | A released and an expired phone skipped the table limit | 2 |

The 31 that passed on CP03 describe behaviour that was already right. They are regressions, not proof of a fix.

## How time and order are controlled

- The API runs in the test process. Its clock is set to an exact millisecond; nothing sleeps for time to pass.
- A separate connection holds one lock. The test goes on only when PostgreSQL reports the request as waiting. The observer is outside any transaction.
- "Overwrites an expiry" uses a direct database write for the expiry, because on CP03 no request can be stopped between its check and its write at that point.

## Earlier red attempts, kept in `evidence/failed`

| Log | Why it does not count |
|---|---|
| `setup-wrong-import.log` | Wrong file name in my import; no test ran |
| `red-run-with-slow-tests.log` | Some of my tests passed the 5-second limit and disturbed the next one |
| `red-run-two-timeouts-under-load.log`, `red-run-two-more-timeouts-under-load.log` | Two time-outs each on a busy machine |

I made those tests do less work. No time limit was raised and no expected result was changed.

The staff form is new, so it has no red run. Its faults on CP03 are covered by the floor check above.
