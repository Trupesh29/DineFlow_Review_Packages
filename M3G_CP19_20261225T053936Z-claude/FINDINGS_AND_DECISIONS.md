# Findings

| Id | Rank | What | State |
|---|---|---|---|
| **M3G-N-09** | **P2, tests** | The reverse-order stage of the M2 gate fails always | **Needs your decision** |
| M3G-N-10 | P3, tests | M1 stage 7 tests the old trial before building it, so it relies on build output from earlier. It fails in a clean copy | Built once beforehand; gate unchanged |
| M3G-N-11 | P3, tests | M1 stage 2 runs all unit tests of three packages at once in a container: about 3 GiB more memory at the peak | Needs memory, no change |
| M3G-N-12 | P3, my mistake | My M3 gate run in M3F was not redirected. It created its own test database on the shared test server and removed it again. No protected table changed. The M3F packages do not say this | Recorded here. All runs in M3G are redirected |
| M3G-N-02 to N-07 | | From the planning | unchanged |

## M3G-N-09 in detail

- `m2b.int.test.ts` leaves table T1 with an open visit.
- `m2a.int.test.ts:223` then replaces the code of T1 and expects success.
- Since M3B (rule M3-QR-04) that is refused while a visit is open. **The refusal is right.**
- In the usual order m2a runs first, so nobody saw it. The full M2 gate was put off to M3G in every milestone since.

**Proof:** m2b, then m2a: fails, twice. Same database, only that visit closed: m2a passes, and the two files after it.

**Smallest correction I can see, not made and not tried:** in `m2a.int.test.ts:223` use table T8, which no file leaves open, in place of T1. One line, one file, every expectation stays.

**Why it needs a commit:** the gate runs only on a clean commit, because it builds part of itself from the commit. So either

- **A (recommended):** you approve the line; I prove it in both orders in a throw-away copy; Antigravity reviews and commits it; the full gates run on that commit.
- B: the same, but I may commit inside the throw-away copy only, to run the gates before the real commit.
- C: you accept in writing that this stage is not met. I advise against it: M3-REG-01 is P0.
