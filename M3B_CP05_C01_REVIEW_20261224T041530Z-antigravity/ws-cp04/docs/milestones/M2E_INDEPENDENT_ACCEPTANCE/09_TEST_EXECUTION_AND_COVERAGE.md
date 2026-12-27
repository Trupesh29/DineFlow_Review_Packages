# Test Execution and Coverage

All commands below ran against application checkpoint f13b6096d35b9bb5b7006e71af72cd7b90066536. Full logs are retained in evidence/independent-20261214T1957Z/logs/.

| Command | Result | Evidence/notes |
| --- | --- | --- |
| pnpm install --frozen-lockfile | PASS | pnpm-install.log |
| pnpm typecheck | PASS | typecheck.log |
| pnpm lint | PASS | lint.log |
| pnpm build | PASS | build.log |
| pnpm test | PASS | unit-tests.log |
| pnpm test:dev-config | PASS | dev-config-tests.log |
| node --test scripts/verification/harness-safety.test.mjs | PASS | harness-safety.log, including forged-context safeguards |
| pnpm test:int | FAIL on first complete direct run | integration-tests.log: 33 passed, 6 failed. Two M2E timing failures, one M2A timeout, two M2B timeouts and one F-B03 retry-count timing assertion. No persistent database was used; owned database cleanup ran. |
| Focused M2E integration suite | PASS, 3/3 | m2e-int-focused-resumed.log; run 20261215T060124Z-fe9ad356; owned DB cleaned |
| pnpm verify:m1 | PASS | verify-m1.log and copied M1 manifest; patched Node 24.24.0, M1A realtime browser/reconnect, stages and cleanup passed |
| node scripts/verification/verify-m2b-upgrade.mjs | PASS | migration-upgrade.log; all eight migrations and preservation checks |
| pnpm verify:ramanam | PASS on resumed run | verify-ramanam-resumed.log; 106 menu items, 16 categories, owned DB cleanup |
| pnpm verify:m2c:ramanam | PASS | verify-m2c-ramanam.log |
| pnpm verify:m2:browser | PASS on resumed run, 4/4 | verify-m2-browser-resumed.log |
| pnpm verify:m2d:ramanam | PASS on resumed run | verify-m2d-ramanam-resumed.log |
| pnpm verify:r03:owner-responsive | PASS on resumed run | verify-r03-owner-responsive-resumed.log; seven widths and no horizontal overflow |
| pnpm verify:m2e:ramanam | PASS | run 20261215T052655Z-77ce5b73; manifest copied under evidence/manifests/ |
| Zero-total M2E policy probe | Probe PASS; defect reproduced | run 20261215T061510Z-ede61028; probe JSON and final log retained |
| Manager workspace browser probe | Probe PASS; default-tab defect reproduced | run 20261215T062355Z-3b4cd23a; screenshot and JSON retained |

The full direct integration suite did not pass on its first run. The later full M1 verification harness passed its stages, and the focused M2E integration suite passed all three tests. F-B02/F-B03 remain closed; the one F-B03 timing assertion is recorded as a transient suite failure, not a demonstrated product regression.

## Coverage limits

The committed M2E E2E validates the main positive-total user journey. It does not exercise financial settlement while the viewport remains mobile-sized. Print-media receipt output was not captured. Both limits are explicitly retained as verification gaps, not reported as passes.
