# M2G Requirements Coverage — Final

Accepted source/test SHA: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`.

## Gates

| Gate | Result | Evidence |
|---|---|---|
| G01 protected resources | PASS | 89 tables match both historical fingerprint algorithms; 120/120 historical SHA-256 checks match; seven prior annotated tags unchanged; owned resources reconciled |
| G02 static, unit, diagnostics and failure controls | PASS | Full M1 exact-source workflow; unit/component 39/39; dev-config 7/7; harness safety 13/13; M2G report contract 7/7; M2G live ownership controls 3/3 |
| G03 integration and security | PASS | Standard 56/56 within M1 and alternate-order 56/56 exact-source; M1A compatibility/realtime browser and API checks passed |
| G04 isolated Ramanam scenarios | PASS | T1–T8 passed with cleanup true; run IDs below |
| G05 concurrent master | PASS | Exact-source `20261218T083600Z-ae57ae37`, CP01–CP09, report validation and cleanup true |
| G06 responsive and demo scope | PASS for software checks | Exact-source `20261218T100224Z-dfcdad96`, 24/24, representative role actions; phone/LAN remains manual |
| G07 final full M1 regression | PASS | Exact-source `pnpm verify:m1`, run `20261218T082251Z-c19dfcfb`, all manifest stages PASS and cleanup true |

## Isolated M2G scenarios

| Scenario | Run ID | Result |
|---|---|---|
| T1 QR, waiter, Cash, service | `20261217T194407Z-4b0c21be` | PASS; cleanup true |
| T2 QR/POS multi-round, UPI, idempotency | `20261217T194633Z-c2776bd5` | PASS; cleanup true |
| T3 block/unblock, cancellation, waiver | `20261217T194813Z-edf2527f` | PASS; cleanup true |
| T4 unpaid departure, turnover, historical Card recovery | `20261217T195327Z-a12b0786` | PASS; cleanup true |
| T5 multi-station Card and station scope | `20261217T195554Z-00c2af2c` | PASS; cleanup true |
| T6 party turnover, held old response, privacy | `20261217T195800Z-4002d25a` | PASS; cleanup true |
| T7 disconnect/reconnect convergence | `20261217T200028Z-c9f3f764` | PASS; cleanup true |
| T8 inactive/disabled/public-access guards | `20261217T200236Z-403ac334` | PASS; cleanup true; no visit/payment |

Those isolated runs are preserved under `docs/evidence/verification-runs/M2G_RAMANAM/`. Their scope was unchanged by the later M1 test-budget and safety-probe run-ID commits; the exact-source concurrent master supplies the final cross-role regression.

## Exact-source master invariants

All six roles used separate authenticated contexts. The exact-source `scenario-results.json` reports CP01–CP09 PASS. `invariant-matrix.json` reports INV-01 through INV-10 PASS, with INV-09 finalized only after observed cleanup. `financial-ledger.json` has no page errors, unexpected console errors, or HTTP 5xx; expected 401/offline negative-control events are classified separately.

The six roles are Guest, Waiter, Kitchen, Cashier, Manager and Owner. The master covers T1–T8: QR and POS ordering, idempotency, station boundaries, prep exceptions, service requests, checkout, closure and revocation, table turnover, reconnect, disabled/public access, exact money reconciliation, and owned cleanup.

## Responsive coverage

All 24 approved role/viewport pairs passed: Guest 320/390/768; Waiter 320/390/768/1024/1440; Kitchen 768/1024/1440/1920; Cashier 390/768/1024/1440; Manager 390/768/1440; Owner 390/768/1024/1440/1920. Representative actions included Guest Orders-to-Menu, Waiter occupied-table selection, Kitchen station selection, and Cashier transactions-to-checkout navigation. `responsive-qa-results.json` records 24/24, no page/console errors, and no HTTP 5xx. Representative accepted-SHA screenshots are in `screenshots/`.

A physical phone is not covered by a browser viewport. The live-demo rehearsal remains manual.
