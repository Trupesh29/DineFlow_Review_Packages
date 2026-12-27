# R04-H guest correction cycle: final implementation and verification report

**Verdict: both approved guest defects corrected and regression verified. Ready for Codex independent acceptance.**
This is the implementer's verification, not independent acceptance. Nothing was pushed; no M3 work.

## Candidate
- Branch `fix/r04-h-correction`, HEAD `72869fe98764a0dceffd66388afac14b12538239` (tracked tree clean).
- `30dd1fb` fix(guest): keep the cart while a guest is still signing in
- `72869fe` fix(guest): show a submitted service request without waiting for a live event
- 12 files, all under `apps/guest/src`. No change to API, contracts, packages, migrations, lockfile,
  `tests/e2e` or `scripts`, so no acceptance assertion was altered.

Root causes, fixes and limits: `ROOT_CAUSE_REPORT.md`.

## Official M2 gate (one complete run)
`pnpm verify:m2`, run `20261222T183205Z-1d737fd5`, **exit 0, PASS**, 18:32:05Z-18:53:38Z, on `72869fe`,
acceptance profile, `isDirtyTracked: false`.
- Coverage: 49 VERIFIED_FRESH, 1 VERIFIED_MIXED (M1-INF-01), 1 deferred (G05-REQ-11), 1 manual pending
  (M2-UX-02), 0 failed, 0 blocking gaps.
- Stage `m2f_upgrade` was not re-executed: the harness marked it `REUSED_VALID` from child run
  `20261217T153140Z-fe12082c` (source `3a434b0`).
- Tests: guest 36, API unit 34, operations 6, integration 60, harness negative controls passing; M2F browser 4/4.
- Financial reconciliation: payable 256726 = paid 256726, discrepancy 0.
- Gate evidence: `docs/evidence/verification-runs/M2/20261222T183205Z-1d737fd5` (git-ignored).

**One earlier launch is not a gate result.** I started the gate with a 10-minute command timeout it would
have exceeded, stopped it about 30 s later in M1 preflight, removed its own container and source copy, and
relaunched. Its log is `evidence/gate-aborted-launch.log`.

## Focused regression (before the gate)
| Check | Result |
|---|---|
| Guest unit/behaviour tests (27 new) | red for each defect first, then 36/36 |
| Guest typecheck and lint | clean |
| Real browser, old build `72d1af4` | both defects reproduced |
| Real browser, fixed build | all checks pass |
| M2F spec, 100-400 ms injected latency | 3 of 3 runs, 4/4 tests each |

### Requested conditions
| Condition | Covered by |
|---|---|
| Normal | unit tests; browser; gate |
| Slow network | held responses (unit and browser); latency runs |
| Concurrent | double click; three parallel water requests -> one; same-key order pair -> one |
| Reconnect | unit (`connect` during first load); browser (socket closed, staff acknowledges, reconnect) |
| Stale response | pre-sign-in 401 after sign-in; old-cookie 401 after promotion; late session answer after revocation; older list after submit; late POST after a newer state |
| Old credential / cart after turnover | revocation, expiry and turnover in browser; server returns 401 to the old cookie; A10 tests in gate |
| No duplicate orders or requests | database counts in browser run |

## Open item for your decision
Two concurrent `POST /guest/orders` with the same idempotency key give 201 and **500**. No duplicate order is
created. It is existing API behaviour (same on `72d1af4`), outside the two approved defects, and not fixed.
Details in `ROOT_CAUSE_REPORT.md`.

## Protected state
Matches the pre-cycle snapshot; see `RESOURCE_RECONCILIATION.md`.

## Sensitive material: keep local
`evidence/diag/**` holds Playwright traces containing credentials and session cookies. Do not publish or push
any of this package.
