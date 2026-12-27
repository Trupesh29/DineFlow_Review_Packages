# CP05 result

## CP05 CONDITIONAL — TARGETED CORRECTIONS OR ESSENTIAL VERIFICATION REQUIRED

All approved work is done and all 57 checks passed in the end. **One known defect keeps me from calling it ready:** two orders in the same second can draw the same order number, and the second one then fails (R04I-C-02, assigned to M3D). It made three mandatory test runs fail once each before they passed. The work order says any mandatory failure blocks readiness, and the fix is outside CP05.

**Decision needed**
- **Fix it now (recommended).** A small correction of how order numbers are made, then the affected checks again.
- **Or accept it until M3D.** Then independent reruns will fail now and then for this reason.

| | |
|---|---|
| Branch, base | Trupesh2, d4c46dd31eadd984859d4cf5938c61ce4b09edf3, tree 0fe43f00b7d94b92fa05879f87a01b89659bd9c2 |
| Candidate | 39 modified, 15 added, 0 deleted; `b8d60133a0a20c7d8c6403b2563bbf989e7817da106e4f5aa3e45c221d28b68e` |
| 57 checks | 57 passed in the author's run; C5-IND-01 and 02 pending independent acceptance |
| 63 affected tests | 63 of 63 accounted for; 1,201 assertions kept word for word, 106 replaced or superseded with a reason, 137 added |
| Full integration | Fresh copy 186 of 186; largest first 186 of 186; smallest first 185, then 186 of 186 |
| Races | 460 of 460, and 60 of 60 new ones |
| Gate | 326 of 326, 31 of 31; every planted fault stopped it for its own reason |
| Preflight | 19 of 19 cases on disposable databases |
| Money | T1 to T8 equal CP03 and CP04: 256,726 paise, 9 receipts |
| Protected resources | Identical |

**What works now**
- The old first-order route is closed and writes nothing.
- Staff are led safely through orders that cannot be accepted, and to POS only when that is safe.
- Tests no longer change prices for each other, in either order.
- The cutover check also covers waiting orders, live phones, migrations and database rules.
- G06 is on record, and M3B has its own gate.

**Not done:** no staging, commit, tag, push, deployment, migration or real cutover; nothing of M3C. Open items: `FINDINGS_AND_DEFERRED_GATES.md`.
