# Requirement Traceability Matrix

| Acceptance requirement | Independent evidence | Result |
| --- | --- | --- |
| Financial arithmetic uses integer minor units and restaurant tax snapshots | M2E integration assertions and committed Ramanam browser scenario; T1 subtotal 71,000, CGST 1,775, SGST 1,775, total 74,550 minor units | PASS for exercised totals |
| Finalized bill is an immutable payable revision | M2E integration changes the menu price after finalization and verifies the bill revision remains 74,550 | PASS |
| Exact settlement, cash tender/change, UPI and card recording | Cash T1, UPI T2, card T3; database proof has three settled bills, three effective payments and three receipts | PASS for exercised methods |
| Receipt snapshot and reprint do not create a second payment | M2E integration re-fetches the same receipt identity; browser evidence shows cashier and guest receipt states | PASS |
| Duplicate, race, idempotency, rollback and monetary validation | M2E integration tests race finalization and settlement, replay/conflict idempotency keys, inject settlement failures and check constraints | PASS in focused run |
| Role, guest, tenant and origin protections | Focused M2E integration denies unauthenticated, waiter, kitchen, unapproved/revoked guest and cross-restaurant cases; valid manager settlement succeeds | PASS in focused suite |
| Table isolation and combined outstanding/collected values | T1/T2 independent bill states; T1+T2 collected 92,400 minor units; browser isolation screenshot and integration assertions | PASS |
| Connected billing and guest events | Integration observes finalized/settled events in cashier and correct guest rooms, and asserts kitchen receives no bill events; M2D Ramanam connected operations run passed | PASS for exercised delivery |
| Local M1 compatibility and M1A browser/realtime | pnpm verify:m1 run 20261215T052854Z-ab20c3dc, full run manifest PASS, patched Node 24.24.0 | PASS |
| Empty/zero-value visit has a safe terminal path | Disposable zero-total probe finalized total 0, then settlement returned 400 and inserted no payment/receipt; M2E exposes no recovery | FAIL — M2E-F01 |
| Manager billing entry is readily available | Manager can see Billing & Checkout navigation, but default active tab is tables and renders an Owner-only banner | PARTIAL — M2E-F02 |
| Success feedback matches refreshed persisted state | Finalize and settle toast screenshots capture the old queue/detail state before query invalidation resolves | PARTIAL — V02/V03 |
| Blocker metadata remains meaningful after finalization/settlement | FINALIZED and SETTLED UI shows two blocker badges emitted by unconditional lifecycle checks | FAIL — V04 |
| Settled guest receipt is not described as still preparing | Settled guest receipt still displays “Bill preparation is underway” because the session remains CLOSING | FAIL — V05 |
| Financial controls are reachable and safe at mobile width | 390px screenshots exist and responsive run checks overflow/touch targets; no settlement action was executed at that viewport | UNVERIFIED — M2E-G01 |
| Printed receipt output | Browser showed receipt and print control; print/save output was not captured | UNVERIFIED — M2E-G02 |
| Persistent database safety and owned-resource cleanup | Harness-safety tests passed; run manifests show cleanup of each run-owned DB/process/container; no persistent DB write was performed | PASS |

## Interpretation

The positive-value financial flow is accepted within the exercised scenarios. Overall M2E is conditional because the zero-value state can be created and stranded, and two explicitly requested product checks remain unverified.
