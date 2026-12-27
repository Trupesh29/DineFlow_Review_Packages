# Findings and deferred gates

## Seen while planning (by reading; not reproduced)

| ID | Severity proposed | Finding | Where | Proposed |
|---|---|---|---|---|
| CP04-P-01 | P2 | An expired phone is shown as "Not yet verified", so staff cannot see why nobody can order | `sessions.service.ts:346,376`; `WaiterFloorPanel.tsx:427` | CP04 MUST 2 |
| CP04-P-02 | P2 | Expiry can announce an accepted order as expired, or announce twice | `orders.service.ts:171-187` | CP04 MUST 5 |
| CP04-P-03 | P2, part of F-NEW-07 | Acceptance reads the clock before waiting for locks | `orders.service.ts:977`; `order-acceptance.service.ts:69,124` | CP04 MUST 4 |
| CP04-P-04 | P3 | Reject and withdraw also write by id only; reject has no deadline check | `orders.service.ts:810,1050-1068` | D-E |
| CP04-P-05 | P3 | The staff's typed release reason reaches the guest's browser | `sessions.service.ts:1471`; `realtime-revocation.service.ts:318` | D-F |

## Inherited

| Item | State | Place |
|---|---|---|
| F-NEW-03, F-NEW-07 (P2) | Confirmed by reading; run-time reproduction pending | **CP04** |
| CP03-F-01 (P2) | Reproduced through the API. CP04 does **not** fix it. Staff screen recovery not verified | **CP05**, mandatory |
| CP03-F-02 (P3) | Confirmed by reading, not end to end. Proposal: only a live holder skips the table limit. Regression: a released or expired phone is counted; a live phone can still recover; the address limit always applies | CP04 (D-G), before the M3B freeze |
| CP03-F-03 (P3) | The preflight does not check schema. Pair it with `prisma migrate status` and a check that `one_approved_credential_per_session` exists | Before cutover |
| G06 record and older assertions | Open | CP05 |
| R04I-C-02 / R04I-C-04 / R04F-A13 | Open | M3D / M3E / M3F |
| RAM-UPG-F01, M3-G-REG-04 | Open | M3G |
| G05-REQ-11 | Open | M4 |

## Release blocker

`POST /guest/orders/initial` stays mounted under **CONTROLLED DEFERRAL TO CP05**. Neither CP03 nor CP04 can be released. CP05 must close the route, move its callers with their assertions, settle remaining old-style orders and prove none can be stranded.

Three separate counts, not to be mixed: 97 indirect calls in 9 test files (author); 37 direct route matches in 11 files and 21 service-name matches in 6 files (review).

## Not run

- Every CP04 test, and any test at all in this phase
- Independent check that CP03's tests fail on the base commit (author reports 26 of 28)
- Staff screen recovery for CP03-F-01
- Full M1 and M2 gates; RAM-UPG-F01 repeats (M3G)
- Real phones and printed codes
- Whether response times reveal the state of the holder

CP03's early setup failures and the reviewer's probe typo stay in their sealed packages as they are.
