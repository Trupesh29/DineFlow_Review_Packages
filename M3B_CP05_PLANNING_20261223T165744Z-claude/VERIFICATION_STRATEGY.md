# CP05 verification strategy

**55 checks, all NOT_RUN:** `VERIFICATION_MATRIX.csv`.

| Group | Checks | Purpose |
|---|---|---|
| RED | 5 | Faults shown on `d4c46dd` first. Two expected results are **predictions** and are reported either way |
| LEG | 6 | Route closed, no other entrance, old attempts still answered |
| PEND | 6 | Staff recovery, no stranding, no double order |
| PRE | 4 | Cutover check on real isolated databases |
| R01 | 7 | Test isolation, both orders, planted failures |
| G06 | 4 | Record, parity, untouched history |
| MIG | 4 | Migrated tests keep their assertions |
| GATE | 2 | M3B gate, with planted missing, skipped, stale and failed tests |
| REG | 12 | CP01 to CP04, all suites, money, whole guest journey |
| PRIV, RES | 3 | Privacy restriction; protected resources; cleanup |
| IND | 2 | Open independent checks |

## CP04's 20 checks and 9 challenges

| CP04 | Kept by |
|---|---|
| 01 to 11, 16 to 18, D-H | `release-pending-orders.int.test.ts`, unchanged except check 06, which uses the fixture: C5-REG-03 |
| 06 | Also C5-PEND-05 |
| 12, 13, 15 | C5-REG-08 |
| 14, 19 | C5-REG-04 |
| Challenges 1, 2: locks | No lock changes; C5-REG-05 |
| 3: past approval | C5-PEND-05 |
| 4: refusals | 18-table comparison: C5-LEG-01, C5-REG-03 |
| 5: form | C5-REG-04, 08 |
| 6: reason | C5-PRIV-01 |
| 7: limiter | C5-REG-03 |
| 8: late rejection | C5-PEND-06 |
| 9: author choices | Accepted by the owner; C5-REG-04, 08 |

## Rules

- Isolated copy; frozen lockfile; Prisma client and shared packages built before types.
- Own labelled databases, containers, networks and volumes; an explicit allow-list of targets; a failed cleanup fails the run.
- Red before green, same test files. Failed logs kept.
- No retry to green, no raised limit, no skipped test.
- **Runner cache off** for every counted API run, and the file order written down.
- Races: separate connections, a watcher outside any transaction, counted repeats.
- Browser: page errors and HTTP 5xx must be zero; expected console messages are listed.
- Money: exact paise, worked out by hand, never by production code.
- Fresh read-only fingerprints before and after, **if you authorize them** in the implementation instruction.
- One heavy suite at a time on this computer: load caused time-outs in CP03 and CP04.

## Proposed counts

From authority: "at least 20" only for RAM-UPG-F01, in M3G. **Mine:** 20 for races and the two-tab scenario; the full API suite in two orders. See D5-10.
