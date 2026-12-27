# For the independent reviewer

Please try to prove this plan wrong. Most useful first:

1. **The registry.** Are there really three M3G rows and 20 tests with the label M3G? Is T12 rightly included? Is it right that load has no row?
2. **The adapter table.** Is a way to a protected server missing? Look at `verify-m1.mjs`, everything in `m2g` and `m2h`, and the browser tests that call Docker themselves.
3. **"M2 fails in a clean copy":** `resource-audit.mjs:104-116` and the 120 files.
4. **"M2G tests the commit":** `api-runtime.mjs:62-70`.
5. **"One M2 run contains M1":** `validateChildManifest` in `verify-m2.mjs`.
6. **D-C02:** can a phone get "arrived" after a cutover with zero open visits? Follow the 30 minutes and the closed visit.
7. **C06-F-03:** the fields are part of the repeat check.
8. **The inbox:** does it really ask while connected?
9. **Limits in the workload table** that are only my proposal: are they too soft?
10. **T3:** does the wording claim more than the evidence?

Known weak points: request numbers are calculations; times on M3 code are estimates; Docker and database state were not read; the iPhone remark is an assumption.

Every gate, stage and frozen requirement: `GATE_INVENTORY_AND_COVERAGE.csv`.

Tools: `tools/verify-index.mjs <package>`, `tools/packages-verify.mjs <out.json>`. Both only read.
