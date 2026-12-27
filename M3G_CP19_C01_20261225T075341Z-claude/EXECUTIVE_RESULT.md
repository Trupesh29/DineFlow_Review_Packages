# M3G CP19 C01: proof of the test correction for M3G-N-09

**The one-line change works. It exists only as a proposal: `PROPOSED_CHANGE.patch`.**

Tried in a throw-away copy of `74c0753`. No commit there or anywhere. The repository was not touched, and the copy is back in its original state.

`apps/api/src/modules/restaurant/tests/m2a.int.test.ts`, line 225: `'T1'` becomes `'T8'`. No expectation changes.

| Run | Before | With the change |
|---|---|---|
| m2b, then m2a | m2a fails | |
| Reverse order, the gate's own script, nine files | fails in m2a | **pass, 56 of 56** |
| Usual order, 27 files in one database | pass, 322 (CP19) | **pass, 322 of 322** |
| Control: an open visit on T8 instead | | m2a fails, as it must |
| Types, lint of the file | | clean |

**Not shown:** the full M1 and M2 gates. They refuse a copy with an uncommitted change, and one M1 step needs about 4 GiB of free memory. CP19 stays conditional.

**Correction to the CP19 package:** it names line 223. The right line is **225**.
