# M3A implementation readiness

**`M3A CONDITIONAL — SPECIFIC READINESS GAPS REMAIN`**

The architecture can carry M3 without a rewrite, and the baseline is intact as far as it could be checked. The Ramanam database upgrade (D-17) is accepted, and a 95-table baseline is authoritative. The seven M3B decisions are approved with conditions. The blueprint and all 17 scenarios are reconciled by meaning. What remains is the independent review, D-16 and final owner acceptance.

## What stands in the way

| Gap | To close it |
|---|---|
| ~~Database fingerprints and the Ramanam upgrade~~ | Closed on 2026-12-23. See the [closure record](D17_CLOSURE_RECORD.md) |
| ~~Seven decisions for M3B~~ | Approved on 2026-12-23. See the [decision register](M3A_DECISION_REGISTER.md) |
| ~~Blueprint P01 to P10 and the 17 scenarios~~ | [Reconciled by meaning](M3A_BLUEPRINT_RECONCILIATION.md). The original wording stays unverified |
| ~~D-04, D-12, D-18, Q-01~~ | Approved on 2026-12-23 with conditions: [decision register](M3A_DECISION_REGISTER.md) |
| **D-16** | Pending the independent review: [proposed list](M3A_D16_FINDINGS_FOR_APPROVAL.md) |
| Independent review of this package | Ready to start: [review handoff](M3A_ANTIGRAVITY_REVIEW_HANDOFF.md) |

## Readiness by area

| Area | Result | Note |
|---|---|---|
| Git, files, refs, historical files | Ready | No drift between start and end of this audit |
| Docker, build output, earlier packages | Ready | Metadata and file hashes only |
| Databases | Ready | Authoritative baseline: 95 tables in 4 databases, plus 12 historical databases. The 89-table R04 baseline is kept as history. Ramanam is current, with 10 of 10 migrations |
| Architecture | Ready | One visit, one order engine, one bill already shared by guest and POS |
| Direct claim and release | Designed, decisions approved | Uses existing tables and the existing unique index; no migration |
| Permanent QR | Designed, decisions approved | Library still to be verified. Permanent address deferred, so codes are test only |
| Notes | Ready | Storage and contract exist; POS input is missing |
| POS carts | **Provisional P1** | Minimal correction planned for M3B, before acceptance. Not reproduced yet |
| Order numbers | Ready | One additive migration in M3D |
| Synchronization | Ready | Needed changes are marked in the [race table](M3A_SECURITY_AND_CONCURRENCY.md) |
| Theme | Approved for M3F | Colour-only role accents. Contrast rules in the [theme inventory](M3A_THEME_INVENTORY.md) |
| Verification | Ready to extend | M2 controller and registry can be reused |

## Counts

- 58 requirements: 15 implemented in source, 23 partial, 20 missing
- 109 proposed tests: all NOT_RUN as M3 tests. All 17 scenarios have at least one
- Open limitation: RAM-UPG-F01, non-blocking, cause not established
- Findings: 0 P0, 1 provisional P1, 5 P2, 9 P3

## Facts, recommendations, unknowns

**Facts from source**
- The database already refuses a second approved device per visit.
- An expired device frees that slot, so the claim rule must look for it.
- POS orders already go straight to the kitchen under the same pricing, bill and idempotency rules as guest orders.
- No staff screen can release or replace a guest device today.
- Order numbers can collide.

**Recommendations**
- Build the claim on the existing visit lock and index.
- Do the POS correction first in M3B. It is independent of the claim work and removes a risk that exists today.

**Unknowns**
- Whether every detail of the live schemas matches the migration files
- Whether the findings marked "by reading" occur in practice
- Whether Prisma reports the proposed sequence as drift
- The cause of RAM-UPG-F01

## Safety of this audit

- No repository file, index, commit, tag, branch or remote was changed.
- The audit itself opened databases only read-only. The later Ramanam upgrade was separately authorized (D-17) and is recorded in its own package.
- No package was installed and no test or build was run.
- Everything written is in this package. Details: [RESOURCE_RECONCILIATION.json](RESOURCE_RECONCILIATION.json), [COMMAND_RESULTS.json](COMMAND_RESULTS.json).

## Next action

Independent review by Antigravity, then the owner decides D-16 and final acceptance. **M3A is not finally accepted.** The proposed M3B scope is in [M3B_HANDOFF.md](M3B_HANDOFF.md). **M3B has not been started.**
