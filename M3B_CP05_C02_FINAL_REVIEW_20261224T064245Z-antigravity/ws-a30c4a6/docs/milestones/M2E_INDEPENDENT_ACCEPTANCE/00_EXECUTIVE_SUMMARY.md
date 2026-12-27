# Executive Summary

## Verdict

**M2E CONDITIONAL — Specific reproducible material acceptance blockers or essential verification gaps remain.**

The M2E financial path works in its supported positive-total flow on the accepted checkpoint: an isolated Ramanam run independently finalized and settled three bills using cash, external UPI, and external card; created three effective payments and three receipts; preserved table-level totals; and cleaned up its run-owned database and processes.

The acceptance blocker is the zero-total path. On a newly provisioned disposable database, an empty session was opened, checkout began, and finalization returned success with a FINALIZED bill whose total was zero. The settlement endpoint then rejected amount zero, leaving no payment, receipt, or M2E recovery route. M2F no-charge and session-close behavior is deliberately deferred, so this is a stranded visit rather than a supported no-charge close.

Other reproduced issues are limited to misleading or delayed user feedback: success toasts precede the cached billing refresh; lifecycle states can carry two irrelevant blocker badges; the guest sees a checkout-preparation banner over a settled receipt; and a manager lands on an Owner-only configuration tab despite having billing access. These did not corrupt settlement or bypass server authorization.

## Accepted checkpoint and scope

- Application checkpoint: f13b6096d35b9bb5b7006e71af72cd7b90066536.
- Ramanam was used for normal product flows; synthetic data appeared only in owned disposable databases.
- No application source or historical migration was changed.
- M1, M2B, M2C, M2D, R03 and their previously accepted findings were not reopened.
- M2F was not started.

## Key evidence

- M2E browser run 20261215T052655Z-77ce5b73: PASS; three settled bills, three revisions, three effective payments, three receipts; cleanup PASS.
- Focused M2E integration run 20261215T060124Z-fe9ad356: 3/3 tests PASS.
- Zero-total probe 20261215T061510Z-ede61028: reproduced the stranded FINALIZED zero-value bill; cleanup PASS.
- Manager browser probe 20261215T062355Z-3b4cd23a: manager authorization and Billing navigation present; default workspace renders an Owner-only access banner.
- Full pnpm verify:m1 on the same application checkpoint: PASS, including patched Node 24.24.0 and M1A realtime/browser verification.

See 09_TEST_EXECUTION_AND_COVERAGE.md for every executed command and failed first attempt. See 11_FINDINGS_REGISTER.md for V01–V05 and the additional acceptance gap.
