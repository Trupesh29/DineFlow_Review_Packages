# M2F independent acceptance

The audited source and tests are at f508533b7607f02489ea2f1fe79fa3d2bbd9dc12. The documentation tip is 4ab587f3ffd3578b0b69bbcc62a3ff56046118c1 on feat/m2f-exceptions-closure. The frozen M2E checkpoint cd5ba1a3816d53c452b88ef05b960cc1f9656fdb is an ancestor. Existing verified tags were preserved.

Fresh local execution passed the M2F browser scenario, 44 integration tests, 36 unit/component tests, development configuration, harness safety, build, lint, typecheck and the M1 regression. Other browser regressions passed as recorded in the regression report. The M2F scenario itself asserts that a reversed bill reopens the session. This conflicts with G05-REQ-05.

Two separate disposable-database probes reproduced the cashier permission discrepancy and the cross-bill SQL reference. The latter bypasses the API, whose adjustment lookup does scope the item to the bill. No application source was changed.

The alternative integration ordering attempt failed because the audit runner chose a database name outside the seed allowlist. Cleanup succeeded. Automatic approval review could not authorize the corrected Docker rerun due to a usage limit. The ordinary integration suite passed. Other unverified gates are listed in the individual reports.

No freeze tag was created. Local verification used Ramanam and owned disposable databases. The original M2F run and both successful focused probes reported successful cleanup.
