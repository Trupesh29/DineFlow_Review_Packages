# M3A independent review handoff

**Ready for independent review by Antigravity.** This is not a final M3A freeze and does not authorize M3B.

## State

| Item | Value |
|---|---|
| Verdict | `M3A CONDITIONAL — SPECIFIC READINESS GAPS REMAIN` |
| Repository | Branch Trupesh2, HEAD `6f15076bfbf62ee243dd88793ddfbe07f1de7569`, no tracked changes |
| Database baseline | 95 protected tables, accepted. Reference: `evidence/databases-95.json` |
| Scope | 58 requirements, 109 planned tests, 17 scenarios. No M3 test has been run |
| Author | Claude, who also wrote R04 code. Do not rely on the author's conclusions |

## What the owner has approved

D-02, D-03, D-04, D-05, D-06, D-07, D-10, D-12, D-13, D-17, D-18 and Q-01, with conditions, and the blueprint reconciliation by meaning. See the [decision register](M3A_DECISION_REGISTER.md). **Review whether the plans follow these decisions, not whether to reopen them.** Report it if a decision proves unsafe or impossible.

## What needs your independent opinion

| # | Task | Expected output |
|---|---|---|
| 1 | **D-16:** each of F-NEW-02 to F-NEW-11 in the [list](M3A_D16_FINDINGS_FOR_APPROVAL.md) | Per finding: agree or not, with severity, milestone and source evidence. Look hard at F-NEW-07 |
| 2 | **F-NEW-01:** all three paths in the [POS safety plan](M3B_POS_SAFETY_PLAN.md) | Confirmed or rejected by reading; whether the planned correction closes every path |
| 3 | **F-NEW-04:** the lock conflict in the [security design](M3A_SECURITY_AND_CONCURRENCY.md) | Confirmed or rejected |
| 4 | **Claim design** | Any way to hold two devices, claim over an expired one, or regain released access |
| 5 | **D-04:** pending orders after expiry or release | Whether staff confirmation can work without restoring guest access |
| 6 | **Reconciliation:** `evidence/owner-input` against the [mapping](M3A_BLUEPRINT_RECONCILIATION.md) | Any clause missed or read too generously |
| 7 | **Scenarios:** SYNC-01 to SYNC-17, especially M3-S18 to M3-S21 | Any scenario its tests would not prove |
| 8 | **Admission tests:** the replacement table in the [verification plan](M3A_VERIFICATION_PLAN.md) | Any assertion weakened |
| 9 | **M3B size:** 21 requirements in the [handoff](M3B_HANDOFF.md) | Whether to review the POS correction separately |

## Checks to repeat

1. Every file hash against `EVIDENCE_INDEX.json`. Earlier indexes are in `evidence/history`.
2. `node tools/validate.mjs <package> <repository>`. It reads only, and rechecks citations, links and identifiers. It proves that references exist, **not** that statements are true.
3. Database fingerprints only if the owner allows access for the review.

## Known limits

- Findings marked "by reading" are not reproduced.
- The blueprint file is a reconstruction, not the original text.
- RAM-UPG-F01 is open. Its cause is unknown, and M3-G-REG-04 must re-test it in M3G.
- The backup copies share one physical disk.
- `qrcode.react` has not been installed or tested.

## Result format

Write to a new package `F:\DineFlow-Review-Packages\M3A_REVIEW_<UTC-run-id>-antigravity`. Do not change this one. Give findings by severity with source evidence, an opinion on each D-16 item, what was not checked, and one of:

- `M3A REVIEW: NO BLOCKING ISSUE FOUND`
- `M3A REVIEW: CHANGES REQUIRED BEFORE ACCEPTANCE`

Final acceptance and the D-16 decision belong to the owner.

## Do not

Edit source, install packages, change a database, stage, commit, tag, push or start M3B.
