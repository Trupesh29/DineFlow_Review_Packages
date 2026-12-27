# M3B gates

From M3A `REQUIREMENTS_REGISTRY.json`: 21 requirements and 30 tests in M3B, plus M3-I-SYNC-03 moved there by the freeze. **31 tests.** "Independent" means run by Antigravity.

| Tests | Shown so far | Still needed |
|---|---|---|
| M3-U-POS-07, M3-E-POS-06 | CP01, independent | Rerun: C5-REG-10 |
| M3-G-DEP-01, M3-I-QR-01 to 04, M3-U-QR-06 | CP02, independent | Rerun in the suites |
| M3-E-QR-05, 07, 08 | CP02, independent; CP04 author only | Rerun: C5-REG-09, C5-IND-02 |
| M3-S03, M3-S04, M3-I-ACC-01 to 05, 11, M3-E-ACC-10 | CP03, independent | Rerun |
| **M3-T01** | In parts: code, claim, turnover | **One whole journey:** C5-REG-12 |
| **M3-I-ACC-06** | Partly | **CP05**, after D5-1 |
| M3-I-ACC-07, 08, 09, M3-S05, M3-T03, M3-I-SYNC-03 | CP04, independent | Rerun |
| M3-I-MIG-04 | CP03, independent | Extended check: C5-PRE |
| M3-G-RES-01 | Each checkpoint | C5-RES-01 |
| **M3-G-RES-02** | **Never built** | **C5-GATE-01, 02**, or D5-9 B |

Also required by the frozen plan: updated admission tests; R04 lost-answer suites; F-NEW-01 shown failing and corrected (done, CP01).

## M3B can be frozen when

1. All 55 checks pass in the implementer's run and in a fresh independent run.
2. No open P0, P1, or unaccepted P2: **CP03-F-01 closed**.
3. Full API suite exits 0 without a cache and in both orders.
4. M2 browser specs pass unadapted.
5. M3-RES-02 met, or superseded by you in writing.
6. Resources reconciled; you authorize the commit and the freeze.

## Not decided by an M3B freeze

Release still needs: M3C to M3G; full M1 and M2 gates; load repeats; 13 real-phone checks and printed codes; the cutover on the real database with zero open visits; push, tag and deployment, each with your authorization.
