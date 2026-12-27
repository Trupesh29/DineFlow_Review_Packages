# Command and stage ledger

All commands ran in `F:\DineFlow`. Exit values are actual process results. The only default complete acceptance invocation is the final row; it was not retried.

| Command or check | Exit/result | Duration or run ID | Retained evidence |
|---|---:|---|---|
| `pnpm build` | 0 | 152,952 ms | `build.log`, `build-result.json` |
| `pnpm typecheck` | 0 | 69,769 ms | `typecheck.log`, `typecheck-result.json` |
| `pnpm lint` | 0 | 75,513 ms | `lint.log`, `lint-result.json` |
| Focused proxy, actor and F-H02 integrity tests | 0, 8/8 | 6,863 ms | `focused-tests.log`, `focused-tests-result.json` |
| Eight changed JavaScript syntax checks and `git diff --check` | 0 | precommit | `syntax-results.json`, `diff-check.json` |
| Production-disabled diagnostic control | PASS | precommit | `diagnostic-gating-control.json` |
| Enabled lifecycle/redaction control | PASS | precommit | `lifecycle-control.json` |
| `pnpm verify:m2 -- --profile targeted --domain verification_integrity` | 0, 36/36 | `20261221T074740Z-e3b6d14a`, 187,077 ms | `targeted-verification.log`, `targeted-verification-result.json`; targeted profile ineligible |
| `git commit -m "M2H: preserve coverage integrity and reliability diagnostics under controlled risk policy"` | 0 | `73fb5ae4eab298fcf8003907d5d6981824b76068` | `source-provenance.json`; 17 reviewed files only |
| **`pnpm verify:m2`** | **1** | `20261221T075432Z-d3872867`, 2,913,161 ms | `full-acceptance.log`, `full-acceptance-result.json`, parent/child manifests |

Full parent stages: preflight PASS (20,915 ms); M2 unit/negative controls PASS (21,980 ms); M1 foundation FAIL (2,839,646 ms, child exit 1); post-run reconciliation PASS. M1 child: Preflight PASS (23,962 ms), Node 24.24.0 Alpine PASS (1,743,440 ms), Host Regression PASS (777,962 ms), Disposable DB PASS (60,084 ms), HTTP/HTTPS Proxy & Browser FAIL (168,664 ms). M1 browser results: auth PASS, foundation timeout FAIL, responsive PASS. M1 cleanup `ok=true`; parent cleanup error null.
