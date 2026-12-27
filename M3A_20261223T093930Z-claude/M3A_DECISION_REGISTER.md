# M3A decision register

The single list of owner decisions. Options and evidence for the approved seven: [decision brief](M3B_DECISION_BRIEF.md). **An approved decision does not authorize implementation.**

## Approved on 2026-12-23, with binding conditions

| ID | Decision | Binding conditions |
|---|---|---|
| D-02 | A minimal **Release device** control is part of M3B | Release preserves submitted and pending orders, kitchen tasks, service requests and financial records. F-NEW-03 is fixed in the same milestone |
| D-03 | An expired device must be released by staff before another browser may claim | The database slot being free is not permission to claim |
| D-05 | QR rotation is refused during an active visit | Refused **transactionally by the backend**, not only by the screen |
| D-06 | `qrcode.react` 4.2.0 | Subject to compatibility, licence, dependency and scanning checks. PNG, SVG and printing stay mandatory. If a check fails, stop and ask |
| D-07 | A configurable HTTPS guest base address | Permanent domain deferred. No LAN address in the code. No domain purchase required. Codes are marked "test only" until then |
| D-10 | New record G06; G03 stays as history | Drafted outside the repository: [G06 proposal](G06_DIRECT_CLAIM_PROPOSED.md). Staff confirmation of every order stays mandatory |
| D-13 | Move to direct claim only with zero open visits | The preflight fails closed: any error or doubt stops the deployment |

| D-04 | Staff may confirm or reject a previously submitted order after the device's access **expires or is released** | Expired or revoked guest access is never restored. The order's own 15-minute waiting limit is unchanged |
| D-12 | PH01 to PH07, PH09 to PH13 and PH15 are mandatory on a real phone. PH08, PH14 and PH16 use browser automation | All 16 checks and their acceptance criteria stay. A check that was not done is NOT_TESTED, never PASS |
| D-18 | The preparation note limit stays at 240 characters | Notes must not imply an allergy guarantee (M3-NOTE-05) |
| Q-01 | Option B: role colours in M3F, as a **colour-only** change | Shared white and ivory surfaces, accessible text contrast, semantic status colours and the Manager theme are kept. No visual redesign. Colour use: [theme inventory](M3A_THEME_INVENTORY.md) |
| Blueprint | The consolidated P01 to P10 reconciliation is accepted **by meaning**, not as a verbatim historical transcript | 58 requirements, 109 planned tests and 17 scenarios are preserved. No verification requirement is weakened |

## Other directions of the same date

| Subject | Direction |
|---|---|
| F-NEW-01 | Treated as a **provisional P1** financial-integrity risk. A minimal fail-closed correction and a deterministic reproduction come before M3B acceptance. Full visit-scoped carts stay in M3E |
| Baseline | The accepted 95-table baseline is preserved |
| RAM-UPG-F01 | The regression requirement M3-G-REG-04 is preserved |
| Git | Branch Trupesh2 and all historical tags are preserved |
| Appearance | No visual redesign. Role colours only, under Q-01 |
| M3A | **CONDITIONAL**, pending independent review, D-16 and final owner acceptance |

## Settled earlier

| ID | Decision |
|---|---|
| D-01 | Fingerprints are taken with the R04 method, read-only |
| D-17 | Ramanam upgrade accepted and closed. See the [closure record](D17_CLOSURE_RECORD.md) |

## Pending

| ID | Question | Status |
|---|---|---|
| **D-16** | Severity and milestone of F-NEW-02 to F-NEW-11 | **Pending independent review**, by owner direction. The [proposed list](M3A_D16_FINDINGS_FOR_APPROVAL.md) is not approved |

F-NEW-01 is outside D-16. It stays a provisional P1 and needs a deterministic reproduction and a minimal fail-closed correction before M3B acceptance.

## Open, not blocking M3A

| ID | Decision | Recommendation | Needed for |
|---|---|---|---|
| D-08 | Order number format | `ORD-000123` from a database sequence, never reset, gaps allowed | M3D |
| D-09 | A sold-out control for Kitchen? It has permission but no screen | Yes, for its own station | M3D |
| D-11 | Claim rate limits when all diners share one address | 40 a minute per address and 10 a minute per table | M3B; the default applies if you say nothing |
| D-15 | Where do M3 gate runs store evidence? | `docs/evidence/verification-runs/M3`, as M2 does | M3B; the default applies if you say nothing |
