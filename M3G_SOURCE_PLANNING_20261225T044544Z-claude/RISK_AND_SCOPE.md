# Risk and scope

| Risk | Rank | Answer |
|---|---|---|
| A gate writes into a protected database | R1 | Adapter with refusal by default; controls first; fingerprint before and after |
| M2 passes on the wrong API | R1 | Only from a clean commit (NG-05) |
| The M2F upgrade stage fails after months without a fresh run | R2 | Run alone first |
| Low memory looks like a product fault. Now 1.1 to 1.8 GiB free of 11.7 | R2 | One heavy job at a time; memory log; close other programs |
| The load program is the slowest part | R2 | Its own delay is measured and reported |
| A phone sees a real order | R1 | Own database only |
| A port stays open | R2 | You remove the rule; last step of the checklist |
| T3 never fails again | R3 | Reported as not reproduced |
| Docker's connection to Windows stalls (old 504) | R2 | A failure stays a failure. The proxy line is kept |

## Limits for the computer

| | Before a heavy job | Stop during a job |
|---|---|---|
| Free memory | 2 GiB wanted, 1.5 GiB least | Under 0.7 GiB for 30 s |
| Processor | Under 70 % | None; high is normal under load |
| Free disk C / D / F | 8 / 5 / 10 GiB | The same |
| Other work | No repository edits, no second reviewer | |

Between 1.5 and 2 GiB a job may start, and the report says so. The computer itself is never filled up on purpose, and no other program is stopped by me.

## Not in M3G

Real cutover, hosting, TLS for the outside, M3H, M4, and removing anything from the accept request or the old order check.

## New observations of this planning

| Id | Rank | What | Proposal |
|---|---|---|---|
| M3G-N-01 | P3, tests | HTTPS test proxy has no route for live updates | Own gateway for phones; no change |
| M3G-N-02 | P3 | Order inbox asks every 4 s even when connected | Measure; decide after the numbers |
| M3G-N-03 | P4 | 40 guest starts a minute for one address, fixed in the code | Hosting decision |
| M3G-N-04 | P3 | Cause of unexpected server errors is not logged | Your decision, OD-M3G-12 |
| M3G-N-05 | P3, tests | M2 gate cannot pass in a clean copy without 120 untracked files | Copy them; no change |
| M3G-N-06 | P3, tests | M2G opens its test site on every network address | Adapter; no change |
| M3G-N-07 | P3, tests | M3 gate names 31 test ids of M3B, not the other M3 requirements. For 32 of the 55 frozen requirements it names no test. Their tests do run and are counted by file (`GATE_INVENTORY_AND_COVERAGE.csv`) | External map, MG-25 |

None is a P0, P1 or P2. All come from reading; none was seen at run time.
