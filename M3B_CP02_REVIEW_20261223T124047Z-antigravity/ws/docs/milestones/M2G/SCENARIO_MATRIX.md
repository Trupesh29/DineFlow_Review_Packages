# DineFlow — M2G Scenario & Invariant Matrix

**Candidate SHA:** `3a434b097b3581638b7743f019f360c9eda8f7e0`  
**Concurrent Master Simulation Run:** `20261217T154226Z-b0207eeb` (PASS, 5.6m Playwright / 402.6s total)

---

## 1. Table Scenario Matrix (`T1`–`T8`)

Isolated runs were executed on fresh owned disposable databases during M2G scenario development prior to the final `actor-harness.ts` wait fix (`3a434b0`); all 8 tables (`T1`–`T8`) and 10 dining visits executed together concurrently in the final candidate master simulation (`20261217T154226Z-b0207eeb`).

| Table / Visit | Scenario Name | Workflow & Policy Checks Exercised | Isolated Pre-Candidate Run | Master Wave Run (`20261217T154226Z-b0207eeb`) |
|---|---|---|---|---|
| `T1` | Standard QR Dining | Activate T1 (2 guests), QR Masala Dosa x2 + Fresh Lime Soda (Sweet), Waiter ref verify & accept, Dosa + Beverages prep, Waiter serve, Water request (Ack -> Complete), Request Bill -> CLOSING, Cash ₹500 (change ₹59.00), Close & Clean -> AVAILABLE, old guest WS/HTTP revoked | PASS (`20261217T120659Z-269d6cbe`, `27.1s`) | PASS (Settled `44100` paise) |
| `T2` | Hybrid QR + POS & Idempotency | Activate T2 (2 guests), QR Thatte Idli x1, Waiter POS Filter Coffee x1 with idempotent replay (same order ID) + stale `pricing_version: 999` 409/412 rejection, second QR Plain Dosa x1, multi-station serve, UPI_EXTERNAL settlement (`44100` paise) | PASS (`20261217T121244Z-bc94d881`, `32.3s`) | PASS (Settled `44100` paise) |
| `T3` | Kitchen Exceptions & Adjustments | Waiter pre-prep cancel QUEUED Vegetable Upma (-₹130.00); Kitchen `Main Kitchen` blocks Malabari Parotta -> ready 409 -> Waiter post-prep cancel 403 -> Manager post-prep waiver (-₹280.00); Waiter water-blocker session close 409; Rasam block/unblock; Manager served Tomato Soup waiver (-₹160.00); final Cash ₹200 settlement (`16800` paise) | PASS (`20261217T121752Z-6a421b59`, `32.4s`) | PASS (Settled `16800` paise) |
| `T4-A` / `T4-B` | Payment Uncertainty -> `UNPAID_EXCEPTION` -> Turnover -> Historical Recovery | Party A orders Rava Masala Dosa (`23100` paise), Cashier External UPI Uncertain -> Failed -> Cashier `403` close rejected -> Manager `UNPAID_EXCEPTION` close + Waiter clean -> T4 becomes `AVAILABLE` & Party B completes fresh Plain Dosa cash visit (`13650` paise) -> Cashier `403` historical T4-A settle rejected -> Manager settles historical T4-A by verified External Card (`CARD-M2G-T4A-REC`) | PASS (`20261217T122338Z-26ae17a5`, `47.5s`) | PASS (`T4-A` historical + `T4-B` `13650` paise) |
| `T5` | Group Multi-Station & Partial-Serve Guard | 6-guest Waiter POS across all 4 stations (Masala Dosa, Idli Vada, Rasam, Sweet Lassi); cross-station 403 API & UI station isolation between `kitchen-dosa` and `kitchen` (`Main Kitchen`/`Idli & Steaming`/`Beverages`); partial completion "Cannot finalize yet" blocker; full External Card settlement (`65100` paise) | PASS (`20261217T122609Z-30733269`, `8.3s`) | PASS (Settled `65100` paise) |
| `T6-A` / `T6-B` | Family Turnover, Held Stale Response & Privacy | Family A Ginger Tea x2 cash (`16800` paise), adds draft Neer Mor to localStorage cart, Waiter closes/cleans while `/guest/orders` & Waiter2 `/staff/floor` GET requests are held -> released after close -> zero leaked cache/cart, old guest cookie/WS 401 -> Family B seats cleanly and settles Butter Idli via UPI (`14176` paise half-up tax) | PASS (`20261217T123045Z-6f01dc56`, `37.7s`) | PASS (`T6-A` + `T6-B` settled) |
| `T7` | Connectivity Drop & Reconnect Convergence | Guest Crispy Cheese Idli QR order accepted, phone goes offline (`setOffline(true)`), kitchen & Waiter complete prep + serve, guest reconnects & reloads -> displays `SERVED` convergence & Cash settlement (`18900` paise) | PASS (`20261217T123211Z-80248c54`, `12.3s`) | PASS (Settled `18900` paise) |
| `T8` | Availability & Access Controls | Public QR view renders read-only Ramanam menu when table unactivated (`0` order buttons); Owner deactivates table -> guest endpoints return 404 & activation returns 409; Owner reactivates -> restored AVAILABLE; 0 bills/orders created | PASS (`20261217T120948Z-59d3e749`, `10.3s`) | PASS (`0` minor payable) |

---

## 2. Concurrent Checkpoints (`CP01`–`CP09`) & Invariants (`INV-01`–`INV-10`)

All checkpoints `CP01`–`CP09` executed cleanly in `tests/e2e/m2g/m2g-master.spec.ts` (`20261217T154226Z-b0207eeb`), asserting all 10 invariants (`INV-01` through `INV-10`):

- **INV-01:** Physical table capacity & clean turnover across `T1`–`T8` (`all AVAILABLE` at `CP09`).
- **INV-02:** Single active dining session per table; multi-station QR & POS atomic order/task/bill routing.
- **INV-03:** Blocked kitchen task ready `409`, partial-serve finalization blocker, and strict dual-station `403`/UI scoping.
- **INV-04:** Guest closure revocation (`401`/WS close), Cashier `403` unpaid closure & historical settlement boundaries.
- **INV-05:** Integer minor-unit paise ledger (`301500` gross - `57000` adj = `244500` net + `6113` CGST + `6113` SGST = `256726` total payable across `9` effective receipts, `0` discrepancy).
- **INV-06:** Idempotent POS replay, stale `pricing_version` rejection (`409`/`412`), and offline `T7` reconnect convergence.
- **INV-07:** Explicit bill-selection isolation and `T4-A` historical recovery after `T4-B` turnover.
- **INV-08:** Held pre-closure `/guest/orders` (`T6-A`) and Waiter2 `/staff/floor` responses rejected cleanly without overwriting newer state.
- **INV-09:** `T8` disabled/unactivated guards + fail-closed post-run resource cleanup (`errors: []`).
- **INV-10:** Zero uncaught `pageErrors`, `consoleErrors`, or HTTP `5xx` responses across all browser contexts.
