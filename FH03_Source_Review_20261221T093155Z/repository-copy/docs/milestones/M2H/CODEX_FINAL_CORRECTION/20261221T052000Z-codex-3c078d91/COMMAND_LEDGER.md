# Bounded correction command ledger

All commands ran locally in `F:\DineFlow` on `feat/m2f-exceptions-closure`. Docker actions used authorized local access and disposable, uniquely owned resources. No owner files, historical evidence, persistent database, tag, remote, or application business code was modified.

| Command/action | Exit and observed result | Evidence |
|---|---|---|
| Git/Node/pnpm/Docker/browser/disk/process/listener preflight | Candidate `b557f41` is an ancestor of clean tracked HEAD `f20c5e9`; three PostgreSQL containers healthy with restart count zero; Node 24.13.1, pnpm 11.29.1, Docker 29.10.2; Chromium headless shell 1259 present; no competing browser/Node process. | `preflight-host.json`, `docker-health-before.txt`, `resource-before.json`, `schema-before.json` |
| F-H02 regression against preserved failed manifest before correction | Exit **1** as expected: the evaluator reported no mandatory gap for failed isolated T1. | `coverage-failing-before.log`, `coverage-failing-before-exit.txt` |
| `node --test scripts/verification/m2h/coverage-integrity.test.mjs` after correction | Exit **0**, 5/5 including positive, failed, missing, skipped, interrupted and malformed cases. | `coverage-after.log`, `coverage-after-exit.txt` |
| `pnpm verify:m2 -- --profile targeted --domain verification_integrity` | Exit **0**, 35/35 controls, run `20261221T052528Z-ff383a84`, 31.8 s; resource PASS, freeze eligibility false. | `coverage-targeted.log`, `coverage-targeted-exit.txt`, child manifest/matrix |
| Focused actor/proxy/coverage tests | Exit **0**, 8/8 on final test source. | Command output; `scripts/verification/m2g/proxy-diagnostics.test.mjs`, `actor-diagnostics.test.mjs`, `coverage-integrity.test.mjs` |
| Verification Nginx `nginx -t` in `nginx:alpine` | Exit **0**, syntax successful. | `nginx-diagnostics-check.conf`; command output |
| Controlled disposable proxy probe, first attempt `20261221T053101Z-95c2ffd8` | Exit **1** from premature diagnostic stream-close assertion; 200/502 records and owned cleanup succeeded. | First `proxy-probes/` run |
| Controlled disposable proxy probe, corrected `20261221T053146Z-9f89c3cd` | Exit **0** in about 4 s; matched 200 and controlled 502 request IDs, 2 JSON access records, 1 upstream-connect error, no duplicate raw access log, owned cleanup PASS. | `proxy-probes/20261221T053146Z-9f89c3cd/probe-result.json` and proxy log |
| `pnpm verify:m2g:scenario -- --scenario T1`, attempt 1 | Exit **0** in about 29 s, T1 PASS, cleanup PASS, `20261221T053212Z-8e10dd5b`. | `t1-attempt-1-console.log`, exit file, child manifest and logs |
| Same T1 command, attempt 2 | Exit **0** in 24.7 s, T1 PASS, cleanup PASS, `20261221T053329Z-e53ba2e7`. | `t1-attempt-2-console.log`, exit file, child manifest and logs |
| Same T1 command, attempt 3 | Exit **0** in 25.9 s, T1 PASS, cleanup PASS, `20261221T053415Z-692cb0a7`. | `t1-attempt-3-console.log`, exit file, child manifest and logs |
| `pnpm typecheck`; `pnpm lint`; `node --check` on changed verification JavaScript; `git diff --check` | All exit **0**; typecheck 8.8 s and lint 9.7 s. | `typecheck.log`, `lint.log`, command output and working diff |
| Final protected-resource/data/schema/file/tag reconciliation | Exit **0**, zero differences; previous 111 indexed independent artifacts still match SHA and size. | `resource-reconciliation.json`, `schema-before.json`, `schema-after.json`, `prior-evidence-integrity.json`, `docker-health-after.txt` |
| One full committed default `pnpm verify:m2` on a corrected candidate | **NOT RUN.** F-H01 has no evidence-supported cause or correction after the bounded three T1 attempts; therefore no corrected commit or C06 acceptance run exists. | `HTTP_504_DIAGNOSIS.md`, `FINDINGS_MATRIX.md` |

The original M2H failures and the first diagnostic-probe failure remain preserved. Passing T1 attempts were used for diagnosis and do not erase the earlier 504.
