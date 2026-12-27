# M3E source analysis and architecture blueprint

**M3E SOURCE ANALYSIS AND ARCHITECTURE BLUEPRINT COMPLETE — READY FOR INDEPENDENT BLUEPRINT REVIEW — NO IMPLEMENTATION AUTHORIZED**

Frozen commit 04330d63f816b9db25a640db4afb5faef3447f8b. Read-only work; every runtime check is NOT_RUN.

## Main results

1. **M3E has seven registry requirements, not two.** The inherited lists name only the visit carts and the staff notes.
2. **No migration, API, contract or dependency change is needed.** The work is in the staff app, plus tests.
3. **R04I-C-04 is mostly closed since M3B.** One path is left: send for A, go to B, return to A, add the same dish; the late answer removes it.
4. **Two tabs can still create two orders.** Session storage, as noted in M3A, cannot prevent that; shared storage with a lock can, on HTTPS or localhost.
5. **The server is ready for staff notes.** Only the field is missing. A line without a note must be sent exactly as today, or repeats across versions would be refused.
6. **Six small gaps were found**, the most useful being PF-01: after a price change a POS line can never be sent until it is removed and added again.

## Plan

| Checkpoint | Requirements | Risk |
|---|---|---|
| CP12 Carts by visit | M3-POS-01, 02, 03 | R1 |
| CP13 One order, same rules | M3-POS-07, 05 | R1 |
| CP14 Notes and fast entry | M3-NOTE-02, M3-POS-04 | R2, privacy R1 |

34 proposed acceptance conditions, all NOT_RUN. Seven owner decisions: `OWNER_DECISION_HANDOFF.md`.

## Limits

- Behaviour is read from source, not observed. R04I-C-04 has never been reproduced in a browser.
- That the three M2 browser files keep passing with OD-E2 B is expected, not proven.
- The Software Engineering Intelligence Skill is not installed in this session; the order was followed directly.
