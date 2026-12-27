# Regression results

| Command | Result |
| --- | --- |
| pnpm typecheck, pnpm lint, pnpm build | Exit 0 each |
| pnpm test | Exit 0, API 34, guest 1, operations 1 |
| pnpm test:dev-config | Exit 0, 7/7 |
| node --test scripts/verification/harness-safety.test.mjs | Exit 0, 11/11 with Docker access |
| pnpm test:int | Exit 0, 8 files, 44/44 |
| node scripts/verification/verify-m2b-upgrade.mjs | Exit 0, older upgrade and constraints |
| pnpm verify:ramanam | Exit 0, 20261216T054246Z-1e5dd542 |
| pnpm verify:m2c:ramanam | Exit 0, 20261216T054315Z-308833b1 |
| pnpm verify:m2d:ramanam | Exit 0, 20261216T054342Z-13a18749 |
| pnpm verify:m2e:ramanam | Exit 0, 20261216T054413Z-b2fe219a |
| pnpm verify:m2:browser | Exit 0, 4/4, 20261216T054455Z-7d0d90d3 |
| pnpm verify:r03:owner-responsive | Exit 0, 20261216T054533Z-6a852a7b |
| pnpm verify:m2f:ramanam | Exit 0, 1/1, 20261216T053646Z-e388a719 |
| pnpm verify:m1 | Exit 0, 20261216T054603Z-a8638ddd, clean Node 24.24.0 and Stage 7 passed |

The M2E run retained three CLOSING sessions and OCCUPIED tables. T1 was 74550 paise and T2 was 17850 paise. T1 and T2 collected 92400 paise.

The first M2F run and first safety run failed at the sandbox Docker boundary. Authorized elevated runs passed. The first audit alternative-order run failed seed target validation, with 3 tests passed and 41 skipped. Its cleanup succeeded. Automatic approval review blocked the corrected rerun because of a usage limit. No successful alternative-order result is claimed.

The focused A02 and A06 probes each initially misinterpreted output. Corrected probes passed. All probe results, including incomplete attempts, are retained under evidence. Fresh generated run evidence remains under docs/evidence/verification-runs. The M1 manifest and log are under M1/20261216T054603Z-a8638ddd.

Run manifests report owned resource cleanup. Protected databases were not mutation targets. A final independent database inventory was not obtained after approval review became unavailable.
