# Consolidated Findings Register

## Material blocker

| ID | Priority | State | Finding | Evidence |
| --- | --- | --- | --- | --- |
| M2E-F01 | P1 | OPEN | Empty bill can be finalized with total zero. Settlement rejects zero and leaves the bill FINALIZED without an M2E recovery path. | Zero-total probe 20261215T061510Z-ede61028; billing.service.ts:637–706 and :950–960 |

## Reproduced UI issues

| ID | Priority | State | Finding | Evidence |
| --- | --- | --- | --- | --- |
| V01 | — | NOT REPRODUCED | Earlier concern that queue/collected totals were wrong was not reproduced; current values match the run database. | M2E browser run and cashier-queue-1440.png |
| V02 | P2 | REPRODUCED | Finalize success toast appears before stale draft detail is refreshed. | finalize-toast-before-refresh-1440.png; CashierBillingFeature.tsx:108–119 |
| V03 | P2 | REPRODUCED | Settlement success toast appears while queue remains FINALIZED; later refresh shows SETTLED. | settlement-toast-before-refresh-1440.png; CashierBillingFeature.tsx:125–136 |
| V04 | P2 | REPRODUCED | Finalized/settled bills retain two workflow blocker badges, because lifecycle checks are added as blockers unconditionally. | settled-bill-blocker-count-1440.png; billing.service.ts:68–95 |
| V05 | P2 | REPRODUCED | Guest sees checkout-preparation banner above the settled receipt while the session remains CLOSING. | guest-settled-preparation-banner-390.png; GuestTablePage.tsx:289–292, 366 |
| M2E-F02 | P2 | OPEN | Manager with billing access defaults to the Owner-only configuration pane; billing is available only after navigation. | Manager probe 20261215T062355Z-3b4cd23a; OwnerWorkspace.tsx:22–24, 53–67 |

## Evidence and verification gaps

| ID | Priority | State | Gap | Evidence |
| --- | --- | --- | --- | --- |
| M2E-G01 | Essential | OPEN | Responsive layout was tested at 390px, but a financial settlement action was not completed at that viewport. | M2E mobile screenshots and R03 seven-width report |
| M2E-G02 | Non-blocking | OPEN | Print-media/save output was not captured; only receipt and print control were observed. | cashier receipt screenshot |

## Documentation drift

| ID | Priority | State | Finding | Evidence |
| --- | --- | --- | --- | --- |
| M2E-F03 | P3 | OPEN | M2E verification prose names billing:finalize and stale payment/receipt enum members; runtime uses billing:settle and current schema enums. | M2E implementation/migration verification docs compared with constants, role matrix and schema |

No new critical financial corruption, payment duplication, cross-tenant access or unauthorized settlement was demonstrated. Previously accepted M1, M2B, M2C, M2D, R03, F-B02 and F-B03 conclusions remain closed.
