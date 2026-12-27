# Requirements to evidence

Every one of the 57 checks has its own row, command, result and hash in `VERIFICATION_MATRIX.csv`. This table shows which requirement they serve.

| Requirement or finding | Implementation | Checks |
|---|---|---|
| M3-I-ACC-06 as superseded by D5-1 | `orders.controller.ts` | C5-RED-05, C5-LEG-01 to 05 |
| Recovery of old attempts (D5-2, D5-3) | reconcile route kept; guest page | C5-LEG-04, C5-LEG-06, C5-MIG-03 |
| CP03-F-01 (D5-4) | `UnverifiedOrderNotice.tsx`, inbox | C5-RED-04, C5-PEND-01 to 06 |
| D-13, CP03-F-03 preparation (D5-5) | preflight | C5-PRE-01 to 04 |
| CP04-R-01 (D5-6) | `menu-fixture.ts` and its use | C5-RED-01 to 03, C5-R01-01 to 07 |
| D-10, G06 (D5-7) | `G06_DIRECT_CLAIM.md`, pointers | C5-G06-01 to 04, C5-ADD-02 |
| M3C boundary, private reason (D5-8) | nothing changed | C5-PRIV-01, C5-LEG-03 |
| M3-RES-01, M3-RES-02 (D5-9) | `scripts/verification/m3/` | C5-GATE-01, 02, C5-ADD-01, C5-RES-01, 02 |
| W3 test migration | 22 files, 63 tests | C5-MIG-01 to 04, `ASSERTION_PRESERVATION_MATRIX.csv` |
| No regression CP01 to CP04, M2, money | – | C5-REG-01 to 12 |
| Independent gaps (D5-11) | author run only | C5-IND-01, C5-IND-02 |

**Callers of the old admission.** Before: `CALLER_INVENTORY_BEFORE.csv` (1,188 rows, sealed planning file). After: `CALLER_INVENTORY_AFTER.csv` (1,061 rows: 769 historical, 292 active, each with the reason why it remains). The retired route is named only by its own handler, by tests that prove it is closed, and in comments and texts.
