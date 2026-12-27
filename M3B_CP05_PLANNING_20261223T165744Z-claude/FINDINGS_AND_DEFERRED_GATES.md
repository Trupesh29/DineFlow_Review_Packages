# Findings and deferred gates

## New, from reading; nothing was run

| ID | Severity proposed | Finding | Place |
|---|---|---|---|
| CP05-P-01 | P1, coverage gap | Mandatory M3-RES-02 / M3-G-RES-02 has no implementation; `scripts/verification/m3` holds only the cutover check | D5-9 |
| CP05-P-02 | P3 | CP04-R-01 also exposes `guest-claim` and `r04h`; file order depends on a cache or on file size | D5-6 |
| CP05-P-03 | P3 | `m2e.int.test.ts:602-606` proves nothing: invalid request, answer ignored | D5-12 |
| CP05-P-04 | P3 | Accepting a stranded order gives staff a text that leads nowhere, and POS entry without rejection could make food twice | D5-4 |
| CP05-P-05 | Decision | Frozen texts disagree on the route; "G06" has two meanings | D5-1, D5-7 |
| CP05-P-06 | Correction | My CP03 count of 97 calls cannot be reproduced | Migration plan |

CP05-P-02 does not mean the product is wrong. All known failures come from the tests' own leftovers.

## Must close in CP05

| Item | State |
|---|---|
| **CP03-F-01** (P2) and the old route | Open, **release blocker** |
| **CP04-R-01** (P3) | Open; independent 157 of 166, exit 1 |
| G06 cleanup | Open |
| Staff screen recovery | NOT_RUN; mandatory |

## Closed; keep as regression

F-NEW-01, 02, 03, 05, 07; CP04-P-01 to 05; CP03-F-02.

## Later

| Item | When |
|---|---|
| CP03-F-03 schema check | Built in CP05 (D5-5); used before cutover, with your authorization |
| Never forward the raw release reason to guests or unauthorized staff | M3C, binding |
| Verification, replacement and promotion routes | M3C (D5-8) |
| R04I-C-02 / R04I-C-04 / R04F-A13 | M3D / M3E / M3F |
| RAM-UPG-F01, M3-G-REG-04, full M1 and M2 gates | M3G |
| G05-REQ-11 | M4 |

## Open gaps

| Gap | Proposed time |
|---|---|
| Independent CP03 base check | CP05 acceptance (D5-11) |
| Independent QR and POS browser runs after CP04 | CP05 acceptance |
| Real phones, printed codes | M3G and before any demonstration |
| Response-time comparison | No frozen date; M3G proposed |

## Release blockers

The old route and CP03-F-01; a missing M3B gate; milestones M3C to M3G; the cutover check on the real database; your release decision.
