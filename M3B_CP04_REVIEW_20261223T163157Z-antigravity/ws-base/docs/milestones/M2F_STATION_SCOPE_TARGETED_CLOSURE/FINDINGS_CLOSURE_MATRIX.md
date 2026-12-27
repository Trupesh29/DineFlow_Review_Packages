# Findings Closure & Verification Matrix

| Finding / Scope Item | Prior Independent Status | Targeted Action on `ba85b20` | Current Implementation Evidence Status | Notes |
|---|---|---|---|---|
| **Station-Scope Handshake Race** (`M2F_RT01_INDEPENDENT_ACCEPTANCE`) | Open blocker (`M2F CONDITIONAL`) | Fixed post-join reconciliation loop, DB `FOR UPDATE` + `user.version` + `userStationSeq` fencing, synchronous `stationGuard` in `commitHandshake`, and 3 deterministic regression tests | Closed in implementation (`7/7` focused PASS; `53/53` std & alt int PASS) | Ready for independent acceptance re-audit |
| **RT-01 Core Auth/Revocation** | Passed (`4/4`) | Preserved all 4 tests and added `kitchenStaffAssignment` cleanup in teardown | `4/4` original tests PASS (`7/7` file total) | — |
| **F01 & F02 Transaction Proofs** (`m2f.int.test.ts`) | Verified in Phase 3; not rerun after station finding | Preserved intact and executed in both standard and alternate integration orders | `5/5` PASS in `m2f.int.test.ts` (std + alt order) | — |
| **A10 Browser Privacy** (`verify:m2f:ramanam`) | Verified in Phase 3; not rerun after station finding | Executed unmodified Ramanam browser E2E suite | `4/4` Playwright PASS (`20261217T083509Z-f32ea707`); T1=`8400`, T2=`0`, T3=`13650`, T6=`8400` (`₹304.50`, `3` effective receipts) | — |
| **F03 (Kitchen Waiter Separation)** | Conditional deferral preserved | Scope preserved unchanged | Preserved (`conditional deferral`) | Out of scope for this closure |
| **F04 & F05 Prior Scope** | Accepted baseline | Scope preserved; `harness-safety.test.mjs` `13/13` PASS incl. M1A F05 guard, `m2f` E2E F04 PASS | `PASS` | Out of scope for reopening |
| **M2D / M2E / M1 Regression** | Not rerun in prior audit | Executed sequentially on `ba85b20` | `verify:m2d:ramanam` PASS (`20261217T083700Z-4c49fb06`), `verify:m2e:ramanam` PASS (`20261217T084442Z-3e6deae3` after transient `364ffe6d` `detailQuery` stall), `verify:m1` PASS (`20261217T084624Z-fb83b443`) | Complete sequential verification |
