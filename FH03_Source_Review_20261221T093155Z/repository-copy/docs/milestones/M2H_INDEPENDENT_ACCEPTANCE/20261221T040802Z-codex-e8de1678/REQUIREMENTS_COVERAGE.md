# M2H independent requirement coverage

Candidate `b557f41`; tested docs-only HEAD `f20c5e96543d15d16e1b1f528cff6925ef415b45`. Parent run `20261221T042529Z-8e58b14d` exited 1 and status is **FAIL**.

Registry: 52 requirements, 50 mandatory. Independent scoped dispositions: VERIFIED_MIXED 2; VERIFIED_FRESH 46; DEFERRED_APPROVED 1; PARTIAL 2; MANUAL_PENDING 1.

The committed machine matrix says 50 `VERIFIED_FRESH` even though isolated T1 failed. No requirement binds `m2g_isolated_scenarios`; therefore its 50-row summary is a stage-binding result, not a complete acceptance verdict. The parent manifest correctly says FAIL. This report narrows `M2-UX-01` and `M2-VER-01` to PARTIAL.

For each row, origin, acceptance condition, implementation paths, exact test IDs, run IDs, and full stage references are preserved in `requirements-independent.json`. Stage abbreviations below: `M1` complete M1, `ALT` reverse integration, `MASTER` concurrent master, `RESP` responsive, `NEG` negative controls, `RESOURCE` resource reconciliation.

| ID | Domain | Risk | Disposition | Evidence mode and bound stages |
|---|---|---|---|---|
| M2-CFG-01 | config | HIGH | VERIFIED_MIXED | fresh integration/seed/master plus historical owner browser; M1:PASS, ALT:PASS, MASTER:PASS |
| M2-REQ-06 | config | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| M1-SEC-01 | identity_rbac | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-01 | sessions_privacy | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-02 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G03-REQ-03 | sessions_privacy | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-04 | sessions_privacy | MEDIUM | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-05 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-06 | sessions_privacy | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-07 | sessions_privacy | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-08 | sessions_privacy | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-09 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-10 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-11 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G03-REQ-12 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G03-REQ-13 | sessions_privacy | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-14 | sessions_privacy | MEDIUM | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G03-REQ-15 | realtime_concurrency | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G04-REQ-01 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G04-REQ-02 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G04-REQ-03 | ordering | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G04-REQ-04 | finance | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-05 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-06 | finance | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-07 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-08 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G04-REQ-09 | finance | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-10 | finance | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G04-REQ-11 | finance | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G04-REQ-12 | finance | LOW | VERIFIED_FRESH | fresh bound checks; M1:PASS |
| G04-REQ-13 | finance | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| M2-REQ-01 | ordering | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| M2-REQ-02 | kitchen | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| M2-REQ-03 | waiter_service | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| M2-REQ-04 | waiter_service | MEDIUM | VERIFIED_FRESH | fresh bound checks; M1:PASS |
| M2-REQ-05 | waiter_service | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| M2-REQ-07 | realtime_concurrency | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G05-REQ-01 | exceptions | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G05-REQ-02 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G05-REQ-03 | exceptions | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G05-REQ-04 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G05-REQ-05 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G05-REQ-06 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G05-REQ-07 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS |
| G05-REQ-08 | exceptions | HIGH | VERIFIED_FRESH | fresh bound checks; M1:PASS |
| G05-REQ-09 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, ALT:PASS, MASTER:PASS |
| G05-REQ-10 | exceptions | CRITICAL | VERIFIED_FRESH | fresh bound checks; M1:PASS, MASTER:PASS |
| G05-REQ-11 | exceptions | LOW | DEFERRED_APPROVED | not applicable; — |
| M2-UX-01 | product_experience | HIGH | PARTIAL | fresh; M1:PASS, RESP:PASS |
| M2-UX-02 | product_experience | LOW | MANUAL_PENDING | not run; — |
| M1-INF-01 | infrastructure_persistence | CRITICAL | VERIFIED_MIXED | fresh M1 plus validated reused populated upgrade; M1:PASS |
| M2-VER-01 | verification_integrity | CRITICAL | PARTIAL | fresh; NEG:PASS, RESOURCE:PASS |

## Scope limits

- Isolated T1 completed its business/financial assertions but failed the mandatory zero-5xx check. Isolated T2–T8 did not execute in this command. No row-level PASS overrides that acceptance failure.
- `M2-CFG-01` includes an earlier accepted Owner browser test; `M1-INF-01` includes a validated reused populated upgrade. Both are marked mixed instead of fresh-only.
- `G05-REQ-11` remains the approved M4 deferral. `M2-UX-02` remains the physical-phone/LAN rehearsal before presentation. Neither is claimed complete.
- The requirement matrix is evidence traceability, not proof that every possible state or accessibility criterion was exhaustively tested.
