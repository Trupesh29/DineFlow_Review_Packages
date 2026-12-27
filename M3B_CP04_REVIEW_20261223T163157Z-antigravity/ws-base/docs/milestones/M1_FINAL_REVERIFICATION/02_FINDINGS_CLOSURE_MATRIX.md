# Findings closure matrix

| ID | Closure status | Independent basis | Acceptance remaining |
| --- | --- | --- | --- |
| F-01 | PARTIALLY RESOLVED | Dual IP/account limiters and capacity test; 16 live integration tests pass, including rotating usernames. Docker Nginx source IP is not trusted by `TRUST_PROXY=loopback`, while default `false` treats proxy as one client. | Correct trusted-proxy boundary and prove per-client limits through actual Nginx. |
| F-02 | PARTIALLY RESOLVED | Missing metadata now returns 403; unit test passes. Route inventory hardcodes three controllers and guard accepts `@Public` combined with other classifications or `@AuthenticatedOnly` combined with empty permission metadata. | Discover registered controllers automatically and reject ambiguous/empty classifications. |
| F-03 | DEFERRED WITH ACCEPTANCE CONDITIONS | No station assignment write endpoint added; seed uses same restaurant; live integration verifies unassigned and cross-restaurant reads. | Transactional and database-integrity checks before M2 assignment writes. |
| F-04 | BLOCKED | Host build and live DB tests pass; Node 24.24.0 isolated frozen install did not finish; browser/HTTPS and empty-DB migration not independently run. | Complete patched-runtime frozen install, migration, proxy, browser, HTTPS and viewport evidence. |
| F-05 | INDEPENDENTLY VERIFIED RESOLVED | M1A sources and lockfile tracked, production workspace excludes spike, Compose image digest present, secrets/build outputs untracked. | No M1 correction needed. |

The machine-readable form is [findings-closure.json](findings-closure.json).
