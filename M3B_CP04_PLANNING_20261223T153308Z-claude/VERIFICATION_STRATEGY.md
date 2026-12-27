# CP04 verification plan

**Proposal. Every CP04 test is NOT_RUN.**

## Acceptance matrix

Tests marked *new* need an ID when the scope is approved. Owner of every implementation row: the implementer; acceptance: Antigravity.

| Test | Requirement | Layer | Must hold | Observable result | Evidence |
|---|---|---|---|---|---|
| M3-I-ACC-08 | D-02, G06-07 | API + database | Access ends at once | 401 on every private guest route; socket closed; bootstrap dead; one audit with actor and reason | Integration log |
| Release roles, *new* | G06-07 | API | Only three roles | Waiter, Manager, Owner 200; Cashier, Kitchen, guest and signed-out refused; nothing written | Integration log |
| Release repeated, *new* | G06-07 | API | One effect | Second call writes nothing; a replaced phone is never hit | Integration log |
| M3-I-ACC-07 | D-03 | API + screen | Expired phone blocks until release | Floor says expired; claim refused; after release claim works | Integration, component |
| M3-I-ACC-09 | D-04, F-NEW-03 | API + database | Records untouched | Full comparison of orders, items, tasks, requests, bills, payments; then accepted once, or rejected | Snapshots |
| Unverified stays refused, *new* | CP03-F-01 | API | No loosening | Old-style unverified order still refused | Integration log |
| M3-S05 | D-04 | API, two orders | One defined result | Release first: 401, no order. Submission first: order can be decided | Barrier log |
| M3-I-SYNC-03 | F-NEW-07 | API, two orders | One final state | Expiry first: refused, no task, charge, audit or event. Acceptance first: accepted, **no** `order.expired` | Barrier log, row counts |
| Deadline while waiting, *new* | D-C | API | No late acceptance | Deadline passes while acceptance waits: refused, nothing written | Barrier log |
| Two sweeps, *new* | F-NEW-07 | API | One announcement | Exactly one event | Integration log |
| Reject and withdraw against expiry, *new* | D-E | API | Same guard | One final state | Barrier log |
| M3-T03 | D-02, G06-09 | Browser | Phone change works | Old page clears; new phone claims, sees orders and bill; cart not moved | Browser report |
| Staff decide after release, *new* | F-NEW-03 | Browser | Works from the real screens | Release, then accept in Orders; one kitchen task; exact bill total | Browser report |
| Release form, *new* | D-A, D-D | Component | Clear and safe | Reason required; waiting orders listed; stale phone message; checkout warning; lost answer recovers | Component log |
| Widths and keyboard, *new* | Design 7 | Browser | Usable | 320 to 1440 px, keyboard only | Screenshots |
| Reason stays private, *new* | D-F | API | Guest never receives it | Fixed word on the socket | Integration log |
| Limiter, *new* | D-G | API | Table limit applies to a released phone; live phone can still recover | Status counts | Integration log |

Each comparison needs a negative control that proves it would notice a changed row or an extra event.

## Must stay green

Earlier results are **historical**, not CP04 results: API unit 58, guest 90, operations 41, API integration 113, claim browser 9, no-locks repeats 20, T1 to T8 8, preflight 5 and 10. They are rerun after implementation.

Keep unchanged: CP03 claim, CP02 QR, CP01 POS safety, R04 lost-answer suites, second-browser privacy, money totals.

Expected to fail until CP05, as in CP03: the unedited older browser specs that verify the phone first. They run as adapted copies and are reported as such.

## How it is run

1. Isolated copy, frozen lockfile. Generate the Prisma client and build shared packages **before** type checks and builds.
2. Owned, labelled, disposable databases. Protected ones only fingerprinted, and only if you authorize it.
3. Races use separate connections. The watcher is **not** inside a transaction: CP03 proved that such a watcher misses new connections.
4. Red first on the current commit, then green. Failed logs are kept.
5. No retry to green, no raised time limit. A timing-sensitive case is repeated at least 20 times.
6. One suite per working copy at a time.
7. Clean-up must leave nothing, or the run fails. Then the evidence index is sealed.

## Independent verification

After you authorize implementation and I hand over: Antigravity reviews the lock order, both race directions, the eligibility rule and the form. A targeted Codex check of the two races is suggested, because they feed the kitchen and the bill.

Also schedule, outside CP04: the independent base check that CP03 tests fail on `a30c4a6`, and a look at how staff recover a CP03-F-01 order in the real screens.
