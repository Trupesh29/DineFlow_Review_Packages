# M3B handoff

**Not authorized.** The seven decisions are approved, but M3A is not finally accepted and no implementation instruction has been given.

## Goal

Every table has a permanent QR. A guest scans it, browses, presses **Start Ordering**, and becomes the one ordering device for that visit without a waiter check. Staff can release that device. **Staff still confirm every order.** A POS order can no longer reach the wrong table.

## Before starting

1. M3A is finally accepted by the owner, after the independent review and the D-16 decision.
2. The owner gives a separate M3B instruction that names the branch.
3. D-04 is approved: pending orders stay confirmable after release **and** expiry; guest access is never restored.
4. HEAD is still `6f15076bfbf62ee243dd88793ddfbe07f1de7569` on Trupesh2, or the change is explained.
5. Fingerprints equal the authoritative 95-table baseline: `tools/db-fingerprint.mjs` against `evidence/databases-95.json`.

## In scope

| Part | Content | Binding condition |
|---|---|---|
| POS safety | Reproduce F-NEW-01, then the minimal correction ([plan](M3B_POS_SAFETY_PLAN.md)) | Fail closed. Full carts stay in M3E |
| QR library | Verify `qrcode.react` 4.2.0 before use | Any failed check: stop and ask |
| QR output | Preview, copy, PNG, SVG, print one or all | All mandatory |
| Guest address | Configurable, HTTPS | No LAN address or domain in the code. Codes marked "test only" |
| Rotation | Reason and confirmation | Refused by the backend, in the transaction, for OPEN and CLOSING visits |
| Claim | New route, one transaction, database uniqueness, repeatable after a lost response | Never on scan |
| Expiry | An expired device blocks new claims | Only staff release lifts it |
| Release | Minimal control with a reason, using the existing API | No change to orders, tasks, requests, bills or payments |
| Pending orders | F-NEW-03: still confirmable or rejectable after release or expiry (D-04) | Same milestone as release. Access is never restored |
| First-order route | Replays and reconciles old attempts; refuses new ones | R04 safety kept |
| Transition | Preflight for zero open visits | Fails closed; reads only |
| Record | Copy the [G06 proposal](G06_DIRECT_CLAIM_PROPOSED.md) into the repository | G03 is not edited |

Files: [M3A_ARCHITECTURE_DELTA.md](M3A_ARCHITECTURE_DELTA.md). Contract: [M3A_API_CHANGE_PLAN.md](M3A_API_CHANGE_PLAN.md). Transactions: [M3A_SECURITY_AND_CONCURRENCY.md](M3A_SECURITY_AND_CONCURRENCY.md).

## Out of scope

Full release dialog, staff screen updates on release, and removal of the old replacement routes (M3C). Notes, numbering and the migration (M3D). Visit-scoped carts (M3E). Menu events, sign-out and any colour change (M3F). **No database migration and no visual redesign.**

## Suggested order

1. POS safety: failing reproduction, then correction.
2. QR library verification.
3. Failing claim tests, then the claim transaction and route.
4. Release, expiry and pending orders, tested together.
5. Guest page and claim helper.
6. First-order route, with the admission tests updated in the same step.
7. Guest address, QR output, rotation.
8. Preflight and G06.
9. Targeted gate, reconciliation, evidence package. Stop for review.

## Done when

| Area | Tests |
|---|---|
| POS safety | M3-U-POS-07, M3-E-POS-06, both shown failing before the correction; 7 existing lost-answer tests unchanged |
| QR | M3-G-DEP-01, M3-I-QR-01 to 04, M3-E-QR-05, M3-U-QR-06, M3-E-QR-07, M3-E-QR-08 |
| Claim | M3-T01, M3-S03, M3-S04, M3-I-ACC-01 to 06, M3-E-ACC-10, M3-I-ACC-11 |
| Release and expiry | M3-T03, M3-S05, M3-I-ACC-07, M3-I-ACC-08, M3-I-ACC-09 |
| Transition | M3-I-MIG-04 |
| Regression | R04 lost-response suites, each changed admission assertion with its replacement |
| Resources | M3-G-RES-01 and 02, against the 95-table baseline |

RAM-UPG-F01 is re-tested in M3G by M3-G-REG-04. It stays open until then.

## Rules that carry over

- Claude Code and Codex do not stage or commit. Antigravity handles separately authorized commits.
- No push, tag or branch switch without instruction. All historical tags stay.
- Tests use only their own disposable resources.
- No protected database is changed.
- Only one agent writes source in this working tree at a time.
