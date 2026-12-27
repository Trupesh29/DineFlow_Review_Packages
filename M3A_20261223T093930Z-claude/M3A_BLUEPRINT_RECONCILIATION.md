# M3 blueprint reconciliation

**Status: ACCEPTED BY THE OWNER, BY MEANING, on 2026-12-23.** It is not a verbatim historical transcript.

- Source: `DineFlow_M3_Blueprint_Reconciliation.md`, supplied by the owner on 2026-12-23. SHA-256 `63ead91255dab781e1736ff7193a9b81993bace94b0a34bdaa72db093239063c`. A copy is in `evidence/owner-input`.
- **The file describes itself as a reconstruction, not the original wording.** This document therefore compares meaning. It does not claim a match with the original text.

## P01 to P10

| Item | Requirements | Result |
|---|---|---|
| P01 Scope and foundation | Scope guards below; M3-RES-02 | Consistent. M3 extends the existing system |
| P02 Permanent QR | M3-QR-01 to M3-QR-07, M3-SEC-04 | Covered |
| P03 Single-device access | M3-ACC-01 to M3-ACC-09, M3-POS-05 | Covered. "Reconciliation records preserved" added to M3-ACC-07 |
| P04 Guest experience | M3-GST-01 to M3-GST-07, M3-NOTE-01 to M3-NOTE-04 | Covered. Request duplicate suppression is now named |
| P05 Staff POS | M3-POS-01 to M3-POS-07, M3-SYNC-07 | Covered after adding duplicate POS submission, order source and the 320 width |
| P06 Synchronization | M3-SYNC-01 to M3-SYNC-07, M3-SEC-03 | Covered after adding four scenarios |
| P07 Architecture | M3-MIG-01 to M3-MIG-03, M3-SEC-01, M3-SEC-02, M3-NOTE-05 | Covered. One conflict: note length |
| P08 Milestones and Git | [M3B handoff](M3B_HANDOFF.md), [architecture](M3A_ARCHITECTURE_DELTA.md) | Consistent. "No parallel writing agents" added |
| P09 Verification | [Verification plan](M3A_VERIFICATION_PLAN.md) | Consistent: 12 domains, T01 to T12, PH01 to PH16. Physical classes approved (D-12) |
| P10 Freeze and themes | M3-REG-02 | Covered. Colour-only accents approved for M3F (Q-01) |

**Scope guards, checked by review:** inventory, advanced owner intelligence, gateway, multi-restaurant, production deployment, landing redesign, accounts, loyalty, modifier engine, Redis, Kafka, microservices, offline submission.

## The 17 scenarios

Identities follow the owner's file. **SYNC-nn is a scenario. M3-SYNC-nn is a requirement.**

| ID | Scenario | Tests | Milestone first tested | Earlier plan |
|---|---|---|---|---|
| SYNC-01 | Simultaneous claims | M3-S03 | M3B | Matched |
| SYNC-02 | Guest and POS together | M3-S01, M3-S02 | M3D | Matched |
| SYNC-03 | Guest duplicate submission | **M3-S18**, M3-S11, M3-T06 | M3D | Partly; test added |
| SYNC-04 | POS duplicate submission | **M3-S19** | M3E | **Missing; added** |
| SYNC-05 | POS table switch mid-submit | M3-S16 | M3E | Matched |
| SYNC-06 | Availability race | M3-S08 | M3D | Matched |
| SYNC-07 | Price race | M3-S09 | M3D | Matched |
| SYNC-08 | Checkout and guest order | M3-S07 | M3F | Matched |
| SYNC-09 | Checkout and POS order | **M3-S20** | M3F | **Missing; added** |
| SYNC-10 | Release and submission | M3-S05 | M3B | Matched |
| SYNC-11 | Station routing | M3-S17, M3-I-NOTE-02 | M3D | Matched |
| SYNC-12 | Reconnect | M3-S14, M3-S06 | M3C | Matched |
| SYNC-13 | Old event after turnover | M3-S15 | M3F | Matched |
| SYNC-14 | Late response after revocation | **M3-S21** | M3C | Partly; test added |
| SYNC-15 | Logout | M3-E-SEC-02, M3-E-SEC-03 | M3F | Was a separate test, now linked |
| SYNC-16 | Numbering | M3-S12 | M3D | Matched |
| SYNC-17 | Simultaneous settlement | M3-S13 | M3F | Matched |

All 17 run together in M3F. **Kept as additional audit tests:** M3-S04 (claim and closure) and M3-S10 (confirmation and cancellation).

## Differences and conflicts

| # | Blueprint | Source or package | Resolution |
|---|---|---|---|
| 1 | Note limit "provisional 200" | The contract and the guest screen already use 240 (`repo:packages/contracts/src/orders/index.ts:26`) | Settled by D-18: 240 is kept |
| 2 | Notes may need a schema change | `order_items.instructions` already exists and is stored per line | No migration needed |
| 3 | Notes give no allergen guarantee | The note field says nothing about it (`gst:features/menu/DishDetailSheet.tsx:258-270`) | M3-NOTE-05 added |
| 4 | Candidate endpoints | Equivalents exist for all but the claim | See below |
| 5 | Waiter and POS include a 320 regression | The package listed 390 and up. The M2 responsive test already includes 320 | 320 added |
| 6 | Guest red about `#883224`, ivory about `#F7F3E9` | Existing `#7a2e2e` and `#f9f5ef` | Existing tokens take precedence, as in the work order |
| 7 | Waiter `#D9E1CA`, Owner `#EFDFD2` | White text on them has contrast 1.35 and 1.30 | Not usable as button colours with white text. See the [theme inventory](M3A_THEME_INVENTORY.md) |
| 8 | Registry size 55 requirements, 97 tests | Latest measured: see the [matrix](M3A_REQUIREMENTS_MATRIX.md) | Counts follow the content |

**Endpoints**

| Candidate | Use instead |
|---|---|
| `GET /public/tables/:locator` | Existing `GET /guest/tables/:qrId` |
| `POST /guest/access/claim` | New `POST /guest/sessions/claim`, beside the existing guest session routes |
| `GET /guest/access/status` | Existing `GET /guest/session` |
| `GET /staff/sessions/:id/guest-access` | Existing `GET /staff/sessions/:id` |
| `POST /staff/sessions/:id/guest-access/release` | Existing `POST /staff/sessions/:id/revoke-guest` |

## Still uncertain

- The original wording of P01 to P10 and of the 17 scenarios
- Items the file itself marks provisional: exact API, schema, numbering, commands, colours, note limit, atomic price review. The M3A audit now proposes each one. The note limit and the use of the colours are now approved

## Owner confirmations

D-04, D-12, D-18 and Q-01 are approved. D-16 is pending the independent review. See the [decision register](M3A_DECISION_REGISTER.md).
