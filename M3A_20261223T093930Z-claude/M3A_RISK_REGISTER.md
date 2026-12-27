# M3A risk register and limitations

Owner decisions are in the [decision register](M3A_DECISION_REGISTER.md).

## Risks

| ID | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| R-01 | Copied QR lets a remote person claim a visit and see its orders and bill | Medium | High | Accepted by you. Staff confirmation, release, limits and audit reduce it |
| R-02 | Protected data drifts unnoticed during M3 | Low | High | Compare with the authoritative 95-table baseline before and after each source-changing milestone |
| R-03 | Admission change weakens security tests | Medium | High | Assertion-by-assertion mapping, reviewed in M3B |
| R-04 | A lost claim response strands the guest | Medium | Medium | Repeatable claim, client lock, staff release |
| R-05 | **F-NEW-01, provisional P1:** a POS order goes to the wrong table and is charged there | Low | High | Minimal fail-closed correction before M3B acceptance: [plan](M3B_POS_SAFETY_PLAN.md). Until then staff check the table name before Confirm |
| R-06 | Deadlock under load (F-NEW-04) | Low | Medium | Weaker lock in M3D; forced-order test |
| R-07 | Printed codes break after an address change | Low | High | Permanent domain deferred (D-07); codes marked "test only" until it is set |
| R-08 | Phones fail over plain HTTP | High if tried | High | HTTPS rule in configuration and in PH01 |
| R-09 | More than one API process breaks limits and revocation fences | Low | High | One process stays a stated constraint |
| R-10 | Pending orders at checkout can only be rejected or withdrawn | Medium | Low | Warn the cashier before checkout begins |
| R-11 | The sequence is reported as schema drift | Unknown | Low | Check first in M3D |
| R-13 | The protected Ramanam database was three migrations behind the code | Closed | – | Upgraded and accepted under D-17 |
| R-14 | **RAM-UPG-F01:** browser scenario T3 failed once with an unexplained connection error | Low | Low | Open, non-blocking, cause not established. 9 of 9 repeats passed. Targeted test M3-G-REG-04 in M3G |
| R-15 | Backup copies on F: and D: share one physical disk | Low | High | They are not independent protection against disk failure. Open until a copy is on another device |
| R-16 | The QR library fails a check or prints codes that phones cannot read | Low | Medium | M3-G-DEP-01 first; decode PNG and SVG; scan a real print. Stop and ask on failure |
| R-17 | A visit opens between the preflight and the deployment | Low | High | Stop the application first, then run the preflight, then deploy. The preflight only reads |
| R-18 | M3B has grown: release, pending orders, POS correction and preflight were added | High | Medium | Review it in two parts if useful: POS correction first, since it is independent |
| R-12 | The 8 to 12 day estimate is exceeded | Medium | Medium | It is only an estimate. M3A found more POS and concurrency work than the R04 register listed |

## Limitations

| ID | Limitation |
|---|---|
| L-01 | Database fingerprints show no change since the R04 manifest. They do not prove anything earlier |
| L-02 | All tests, builds and gates: **NOT_RUN**, as instructed. Findings marked "by reading" are not reproduced |
| L-03 | The blueprint file is an owner-supplied **reconstruction**, not the original P01 to P10 wording. It was [reconciled by meaning](M3A_BLUEPRINT_RECONCILIATION.md). An exact match with the original cannot be claimed |
| L-04 | Earlier unchanged state cannot be proved. Contents are comparable only from the R04 final manifest onward |
| L-05 | The network was not contacted, so the remote branch and the "Actions disabled" setting are not confirmed |
| L-06 | QR library versions, licences and declared dependencies were looked up on 2026-12-23. None was installed, tried or checked for known vulnerabilities |
| L-07 | Some large files were read in part. The [source audit](M3A_SOURCE_AUDIT.md) lists them |
| L-08 | Claude also wrote R04 code and R04 review packages, so this audit is not independent of R04 |
