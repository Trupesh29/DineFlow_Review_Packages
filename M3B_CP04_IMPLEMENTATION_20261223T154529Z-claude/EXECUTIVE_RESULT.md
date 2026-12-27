# M3B CP04: result

**Verdict: CP04 IMPLEMENTATION READY — INDEPENDENT ACCEPTANCE REQUIRED — NON-DEPLOYABLE**

Uncommitted and unstaged on `Trupesh2`, base `397f6091f7710143020a668afdac48d2c8800f4c`. Five files changed, five new. No migration, no dependency, no CP05 work.

## What staff and guests notice

- The floor says **"Phone expired, waiting for release"** instead of "Not yet verified".
- **Release phone** opens a small form: the waiting orders, a required reason, a warning during checkout. Only the phone shown is released.
- A waiting order can still be accepted or rejected after its phone was released or expired, within its own 15 minutes. The old phone stays locked out.
- An order ends in exactly one state. A refused action leaves nothing behind.

## Gates

| Gate | Result |
|---|---|
| Both findings failing on unmodified CP03 first | 22 of 53 checks failed, none by time-out |
| Same checks on the candidate | 53 of 53 |
| 19 required checks and D-H | All passed, see `VERIFICATION_RESULTS.md` |
| Whole API suite | 166 of 166 (113 earlier + 53) |
| Race checks repeated | 23 checks, 20 times each, 460 counted runs, none failed |
| Browser: CP04, CP03, CP02, CP01, money scenarios | All passed; money equals the CP03 record |
| Protected data and resources | Unchanged; nothing of this run remains |

## Not run

Full M1 and M2 gates, load repeats (M3G), real phones and printed codes, response-time comparison, the independent CP03 base check, staff screen recovery for CP03-F-01.

## Blocks release

`POST /guest/orders/initial` is still mounted. CP05 must close it. CP03 and CP04 may not be deployed.

## Limits to know

1. The deadline is judged at the decision inside the transaction, after every lock wait. The commit itself can finish a moment later.
2. After a release the old phone may press Start Ordering again, like any phone. That is G06-REQ-06 and R-01.
3. Other staff screens learn of a release on their next refresh (M3C).
4. The typed reason stays in the audit record and in the internal event record. That event goes to no screen today. **M3C must not forward its content** when it starts sending it to staff.
5. The unedited older browser specs still expect the old admission and fail until CP05, as recorded in CP03. They were run as adapted copies.
