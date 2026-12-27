# M3A verification plan (A13)

**Every test in this plan is NOT_RUN.** Titles and expected outcomes for all 109 tests are in [REQUIREMENTS_REGISTRY.json](REQUIREMENTS_REGISTRY.json); the [matrix](M3A_REQUIREMENTS_MATRIX.md) maps them to requirements.

## Existing harness, and how M3 extends it

| Piece | Today | M3 use |
|---|---|---|
| `verify:m1`, `verify:m2` | Controllers with smoke, targeted, acceptance and full profiles, and 12 mandatory acceptance stages | Unchanged; run as regression |
| M2H requirements registry and validator | 52 requirements; mandatory ones cannot be deferred | Same schema for an M3 registry. The domain list needs new entries, or M3 maps to existing ones |
| Owned disposable databases on port 5435 | Ownership markers and a protected-name list | Reused as is |
| Resource audit | Before and after snapshot of databases, files, containers | Reused, with the 95-table baseline as reference |
| Evidence reuse catalogue | Source changes force fresh runs | Reused; add M3 paths |
| Master scenario and ledger check | Independent expected totals | Kept as a regression reference; M3 gets its own fixture |
| Upgrade check | Migrates to a boundary, populates, upgrades, compares | Extended for R04 to M3 |

**Proposed commands.** None exists yet.

| Command | Covers |
|---|---|
| `verify:m3 --profile smoke, targeted, acceptance or full` | The controller, using the same argument rules and exit codes as M2 |
| `verify:m3:access` | QR, claim, release |
| `verify:m3:guest` | Guest ordering, notes, lost response |
| `verify:m3:pos` | POS carts and warnings |
| `verify:m3:concurrency` | All 17 scenarios, plus S04 and S10 |
| `verify:m3:upgrade` | Fresh install and R04 upgrade |

New API test files must be added to the explicit lists in `apps/api/package.json`, or they will not run. M3-G-RES-02 checks that a registered test which did not run fails the gate.

## Making races deterministic

1. A test connection takes a lock the first request will need late, such as a menu row or a table lock on `audit_logs`.
2. Start request A. Wait until PostgreSQL's lock view shows A waiting. A now holds the visit lock.
3. Start request B. Wait until the lock view shows B waiting for A.
4. Release. A commits first, then B. Swap A and B for the other order.

Waiting means polling a condition with a hard limit that fails the test. No fixed sleeps and no retry until green. Lost responses are made by letting the server commit and then dropping the response at the browser's network layer; the test confirms the committed row first.

## The 17 synchronization scenarios

Identities follow the owner's blueprint file. Its wording is a reconstruction. The full comparison is in the [reconciliation](M3A_BLUEPRINT_RECONCILIATION.md).

| Scenario | Tests | First tested |
|---|---|---|
| SYNC-01 Simultaneous claims, 2 and 10 browsers | M3-S03 | M3B |
| SYNC-02 Guest and POS together | M3-S01, M3-S02 | M3D |
| SYNC-03 Guest duplicate submission | M3-S18, M3-S11, M3-T06 | M3D |
| SYNC-04 POS duplicate submission | M3-S19 | M3E |
| SYNC-05 POS table switch mid-submit | M3-S16 | M3E |
| SYNC-06 Availability race | M3-S08 | M3D |
| SYNC-07 Price race | M3-S09 | M3D |
| SYNC-08 Checkout and guest order | M3-S07 | M3F |
| SYNC-09 Checkout and POS order | M3-S20 | M3F |
| SYNC-10 Release and submission | M3-S05 | M3B |
| SYNC-11 Station routing | M3-S17, M3-I-NOTE-02 | M3D |
| SYNC-12 Reconnect | M3-S14, M3-S06 | M3C |
| SYNC-13 Old event after turnover | M3-S15 | M3F |
| SYNC-14 Late response after revocation | M3-S21 | M3C |
| SYNC-15 Logout | M3-E-SEC-02, M3-E-SEC-03 | M3F |
| SYNC-16 Numbering | M3-S12 | M3D |
| SYNC-17 Simultaneous settlement | M3-S13 | M3F |

Additional audit tests, kept: M3-S04 claim and closure (M3B), M3-S10 confirmation and cancellation (M3F). M3F runs all 17 and both additions together.

Expected results for both commit orders are in [M3A_SECURITY_AND_CONCURRENCY.md](M3A_SECURITY_AND_CONCURRENCY.md).

**Every denied mutation also proves nothing changed:** row counts and versions of orders, lines, tasks, bills, payments, credentials, audit and outbox before and after.

## Lost-response cases (M3-T06)

Unchanged cart, changed cart, emptied cart, page reload, closed and reopened browser, delayed original after a check, same key with a different payload, device released while the answer is unknown, and a new visit at the same table. The full M2 gate once passed on a defective R04 candidate, so these browser tests are mandatory and M2 cannot stand in for them.

## Financial oracle

The expected values are worked out by hand in the fixture. The test must not import production calculation code.

- Tax per component = (net × 250 + 5000) ÷ 10000, rounded down. Payable = net + CGST + SGST.
- **M2 regression reference, not an M3 target:** gross 301500, adjustments 57000, net 244500, CGST 6113, SGST 6113, payable and paid 256726, nine receipts. Checked here: 244500 × 2.5% = 6112.5, which rounds to 6113, and 244500 + 6113 + 6113 = 256726.
- **Worked M3 example:** guest orders 2 × Rasam at 16000 and POS adds 1 × Vegetable Upma at 13000. Net 45000, CGST 1125, SGST 1125, payable 47250. Cash tender 50000 gives change 2750.
- Also covered: a price change after acceptance, UPI, card, duplicate settlement, historical unpaid settlement and NO_CHARGE.

Both dish prices match the seed file.

## Tests that change because the admission model changes

| Existing test | Encodes | Replacement, equal or stronger |
|---|---|---|
| `api:sessions/tests/m2b.int.test.ts:176`, `api:sessions/tests/m2b.int.test.ts:565` | Provisional, verify, promote, replace | M3-S03, M3-I-ACC-01 to 05, M3-I-ACC-08, M3-T03 |
| `api:orders/tests/m2c.int.test.ts:313`, `api:orders/tests/m2c.int.test.ts:498`, `api:orders/tests/m2c.int.test.ts:757` | First order creates provisional access | M3-I-ACC-06, M3-I-ACC-09 |
| `api:orders/tests/reconciliation.int.test.ts:240`, `api:orders/tests/reconciliation.int.test.ts:264` | First-order reconcile | Kept for in-flight attempts; plus M3-S11 |
| `api:orders/tests/idempotency.int.test.ts:368`, `api:orders/tests/idempotency.int.test.ts:404` | First-order idempotency | Replay kept; new sends expect `CLAIM_REQUIRED` |
| `repo:apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts:482` | Provisional room isolation | Kept for old credentials; plus M3-S06 |
| `repo:tests/e2e/m2b-sessions-guest.spec.ts:8`, `repo:tests/e2e/m2c-ordering.spec.ts:9`, the M2C and M2G Ramanam scenarios | Waiter verifies the browser | Same journeys through Start Ordering |

**Rules**
- Assertions about CSRF, stale visits, old cookies, hijack, token secrecy, staff and guest separation, and row counts are carried over unchanged.
- Each edited assertion is listed with its replacement in the milestone record.
- The M2 gate uses these files, so its admission stages must be updated in the same milestone that changes the behaviour.

## Gate schedule

| Milestone | Must pass before review |
|---|---|
| M3B | M3-G-DEP-01 before use; QR, claim, release and expiry tests; S03, S04, S05, T01, T03; F-NEW-01 reproduction and correction; preflight; updated admission tests; R04 lost-response suites; M3-G-RES-01 and 02 |
| M3C | S06, S21, staff screen updates, cross-visit denial, old replacement routes retired |
| M3D | Guest, notes and numbering tests, S01, S02, S08, S09, S11, S12, S17, S18, note wording, fresh install and R04 upgrade, T02, T04, T06 |
| M3E | POS tests, S16, S19, T05 |
| M3F | All 17 scenarios and the additional S tests, forced receipt collision, sign-out, settlement, theme, T07 to T11, plus full M1, M2 and R04 regression |
| M3G | T12, PH01 to PH16, full M1, M2, R04 and M3 gates, all widths, and M3-G-REG-04 for RAM-UPG-F01 |
| M3H | Independent rerun and freeze review, preferably by Codex. The report states who reviewed and whether they also wrote the code |

An open P0 or P1, any P2 the owner has not explicitly accepted, or a missing mandatory test blocks the freeze. A P3 may be deferred. A PASS does not authorize a tag, a push or M4.

**Widths, functional only:** guest 320, 390, 768; waiter and POS 390, 768, 1024, 1440, plus the existing 320 regression; existing M2 widths for the other roles.

## RAM-UPG-F01 follow-up (M3-G-REG-04)

Browser scenario T3 failed once after the Ramanam upgrade with an unexplained connection error, then passed nine times.

- Run T3 at least 20 times under the load of the failed run, on isolated copies.
- Record the underlying error code, and log request arrival as well as completion at the gateway and the API.
- Any failure must be explained before the M3 freeze. If none occurs, report "not reproduced", **not** "resolved".

## Physical checks (D-12, approved)

| Class | Checks |
|---|---|
| Mandatory on a real phone | PH01 to PH07, PH09 to PH13, PH15 |
| Mandatory by browser automation, phone if practical | PH08, PH14, PH16 |

PH14 needs a controlled way to drop one response on the network. A check that cannot be done is reported NOT_TESTED, never PASS from a desktop. The phone must use HTTPS.

## Evidence and cleanup

- Each run records source commit, a clean-tree check, command, exit code, times, versions and result per test. It fails if any mandatory result is missing, skipped or from another commit.
- Disposable databases, containers and ports carry the run id. Cleanup removes only what the run created. If ownership cannot be proved, it stops and reports.
- Protected resources are compared before and after. Any difference fails the run.
