# F-H01: correlated proxy diagnosis

## Confirmed earlier failure

Independent parent `20261221T042529Z-8e58b14d` exited 1. Isolated child `20261221T044301Z-0ac6f4d0` completed its T1 cash/service/turnover record but Playwright observed `HTTP 504 GET /api/v1/kitchen/stations/:stationId/tasks` through verification Nginx. The zero-5xx assertion in `tests/e2e/m2g/m2g-scenarios.spec.ts:52` failed. The child API log contains 249 completed requests, no API 5xx, and 13 completed Kitchen tasks GETs (nine 200, four 304; maximum 135 ms). PostgreSQL was healthy with zero restarts during that child. The old disposable Nginx instance did not retain access/error logs, so the failed request cannot be attributed to a specific upstream connection or read event. The prior independent evidence and historical 504 remain preserved.

## Diagnostic-only changes

`infrastructure/verification/nginx-http.conf.template` now emits one sanitized JSON access record per request: UTC time, generated request ID, method, path without query, status, upstream address/status/connect/header/response times, total request time and downstream connection counters. The verification proxy forwards the generated ID to the API and returns it even on a proxy-generated error. Existing API request completion logs already include request ID. `verify-m2g-env.mjs` captures Nginx stdout/stderr to a unique run-owned `nginx-proxy.log` and waits for stream closure during owned cleanup; capture failure makes cleanup fail. The browser 5xx listener reports path and request ID without query data. No timeout, keepalive, API behavior, production Nginx configuration or zero-5xx assertion was changed. Nginx does not expose a direct upstream keepalive reuse flag in this setup; the recorded downstream connection count is not claimed as that flag.

The disposable Nginx configuration passed `nginx -t`. The controlled proxy probe `20261221T053146Z-9f89c3cd` returned 200 with request ID `697660ca764d1647937f3c9e52516a8e`; that ID appears in both backend arrival and proxy access records. After the run-owned backend closed, a controlled 502 had request ID `9e8206b23b748a4119561c64ddd279c3`, a Nginx `connect() failed (111: Connection refused)` error, and no backend arrival. Two JSON access records and one error record were retained; no duplicate raw access line or sensitive query value was present. Cleanup passed. This controlled 502 proves the diagnostic path works; it does **not** explain the historical 504. The first probe `20261221T053101Z-95c2ffd8` recorded the same 200/502 distinction and clean resource cleanup, but its own assertion checked log-stream closure before the asynchronous close event. That probe failure was fixed in the diagnostic capture and remains preserved.

## Bounded natural-load attempts

The committed T1 runner was used three times with its six staff/guest browser contexts, real Ramanam seed in a run-owned disposable database, API, Socket.IO, Nginx, Kitchen polling and real checkout. Each Playwright scenario, child manifest and ownership-aware cleanup passed. Summary values come from `t1-attempts-summary.json` and the indexed child logs.

| Child run | Proxy access records | Expected pre-readiness health 502 | Browser-path 5xx | Kitchen tasks GET | Max Kitchen upstream response |
|---|---:|---:|---:|---:|---:|
| `20261221T053212Z-8e10dd5b` | 334 | 6 | 0 | 10×200, 4×304 | 225 ms |
| `20261221T053329Z-e53ba2e7` | 326 | 4 | 0 | 10×200, 4×304 | 136 ms |
| `20261221T053415Z-692cb0a7` | 330 | 5 | 0 | 10×200, 4×304 | 159 ms |

All successful `/api/v1/` proxy access records in these runs have a matching API completion request ID. The 15 proxy 502s in the table are readiness probes made before the API listener opened; they were not browser failures. These observations show normal operation under the sampled load. They do not establish that the intermittent 504 is gone or that any one of Docker NAT, a reused upstream socket, connection establishment, response read, or other proxy-path failure caused the earlier incident.

The existing API middleware logs response completion only. If a future proxy 504 has no API completion record, that absence alone cannot prove the request never arrived; it may have arrived and aborted without a `finish` event. This cycle also has post-run container health rather than a per-request Docker health timeline. Those limits prevent a definitive connect-versus-read diagnosis from the three passing attempts.

## Decision and next diagnostic action

The three-attempt C04 budget is exhausted without a naturally recurring 504. F-H01 remains **P1 OPEN**. The next bounded action requires a newly authorized diagnostic window or a naturally recurring failure. Before that window, add test-only API arrival/abort observation and a time-aligned container-health record so an absent completion can be interpreted safely. Preserve the generated request ID and the Nginx access/error line for the exact 504, compare upstream connect/header/response timing and address, then find the matching API arrival, completion or abort. Correct only the identified cause, retain zero-5xx/security assertions, and run the affected T1/Kitchen/realtime checks before the required committed full acceptance command. A passing rerun alone is not a fix.
