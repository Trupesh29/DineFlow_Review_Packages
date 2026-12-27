# DineFlow M2H F-H01 extended reliability investigation

## Definitive verdict

**M2 CONDITIONAL — F-H01 OPEN.** The authorized diagnostic window did not reproduce the historical proxied Kitchen HTTP 504 or demonstrate its cause. The three distinct experiment blocks passed, which supplies useful request-level evidence but cannot establish a reliability correction. No timeout, keepalive, business, or production proxy behavior was changed. The explicit stop rule prevented a corrected commit and the one mandatory full committed `pnpm verify:m2` invocation. M2 remains unfrozen; no new verified tag, push, deployment, or M3 work occurred.

## Baseline, authority, and source state

- Workspace and branch: `F:\DineFlow`, `feat/m2f-exceptions-closure`.
- Reviewed candidate: `b557f417e8d34db0f647b8cfeef67c7614dbb4d7`; current docs-only HEAD: `f20c5e96543d15d16e1b1f528cff6925ef415b45`; frozen M2G: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`. The reviewed candidate remains an ancestor of HEAD.
- The earlier uncommitted F-H02 correction was hash-identical at preflight and at final provenance capture. Its 5/5 negative/positive controls and the earlier 35/35 targeted profile (`20261221T052528Z-ff383a84`) remain preserved. This window reran the focused combined controls, 8/8 PASS. No registry redesign was performed.
- The existing proxy diagnostics were preserved. Added verification-only API server request/socket lifecycle observations, sanitized middleware arrival/completion paths, five-second proxy/test-DB/host-API sampling, Docker lifecycle capture, and a bounded diagnostic browser fixture. Verification mode is enabled only by the owned M2G environment runner; normal production behavior is unchanged. The experimental fixture is skipped without its explicit diagnostic mode.
- The tracked tree contains only the authorized pending corrections and observability changes; new source/tests and this evidence remain untracked. `source-provenance-current.json` gives exact paths and SHA-256. **Corrected commit: null.** No source change was asserted as a 504 fix.

## Confirmed historical incident

The independent default acceptance parent `20261221T042529Z-8e58b14d` exited 1. Its isolated T1 child `20261221T044301Z-0ac6f4d0` completed the ₹441 cash workflow but Playwright observed HTTP 504 on the proxied Kitchen station tasks GET, failing the zero-5xx assertion at `tests/e2e/m2g/m2g-scenarios.spec.ts:52`. Its API log had 249 response completions, no API 5xx and 13 Kitchen task completions; completion-only logging could not tell whether the 504 request arrived. The old Nginx instance had no retained access/error log. The separate earlier Docker restart incident is not attributed to this 504. The historical first failure and its independent report were not edited.

## Observability controls and experiment results

The owned Nginx stub control `20261221T060351Z-8713a088` proved request ID correlation for 200/304, a client abort/premature close, and an upstream-unavailable 502 with no backend arrival; it cleaned up. The owned Ramanam environment control `20261221T060457Z-569913bf` proved a real proxied 200, matching API server arrival/finish and five-second infrastructure sampling with owned cleanup. A later local lifecycle control passed three server arrivals, three middleware arrivals, two finishes (200/304) and one premature close with sensitive path redaction. Artificial 502 and abort controls are instrumentation checks, not the historical failure mechanism. The first block-A launch failed before any browser load because the diagnostic launcher quoted Playwright's output path incorrectly; its owned resources cleaned and the failed record is preserved. The launcher was then corrected and checked.

The bounded load window ran from **2026-12-21 06:09:09Z to 06:45:19Z** (36 minutes 10 seconds). All experiment environments used Ramanam in uniquely owned disposable databases, the verification Nginx path, real six-role authenticated browser contexts, and the unchanged Kitchen station authorization/zero-5xx assertions. The B predecessor phases reproduced adapter topology and teardown, not the full master/responsive business suites.

| Block and run | Workload | Kitchen GET status | Kitchen upstream p95 / max | API arrivals = finishes | Post-listener API 5xx | Cleanup |
|---|---|---:|---:|---:|---:|---|
| A `20261221T061039Z-9343f5dd` | Full T1, then 10 minutes of 15-second scoped polling with six roles | 10×200, 84×304, 2×expected 403 | 316 / 459 ms | 383 = 383 | 0 | PASS |
| B1 `20261221T062201Z-bc3e7699` | First predecessor-style environment, three-minute polling | 2×200, 24×304, 2×expected 403 | 939 / 940 ms | 71 = 71 | 0 | PASS |
| B2 `20261221T062558Z-ca99aae2` | Second environment on reused 8080/3000 ports | 2×200, 24×304, 2×expected 403 | 757 / 762 ms | 71 = 71 | 0 | PASS |
| B3 `20261221T063004Z-6a9bbbeb` | Immediate isolated full T1 after two teardowns, then 90-second polling | 10×200, 16×304, 2×expected 403 | 556 / 647 ms | 288 = 288 | 0 | PASS |
| C `20261221T063343Z-204ddbf9` | Full T1, six roles, 45-second idle, Kitchen reload and resumed 15-second polling | 10×200, 78×304, 2×expected 403 | 1819 / 3325 ms | 382 = 382 | 0 | PASS |

Across these five active environments: **270 Kitchen GETs** (34×200, 226×304, 10×expected cross-station 403), **1,195 API arrivals and 1,195 finishes**, zero successful proxied API requests lacking an API arrival/finish ID, and zero browser-path or post-listener API 5xx. There were startup readiness 502s before the API listener opened, classified separately and never filtered from browser assertions. All T1 business reports in A, B3 and C passed. Reused API socket IDs carried up to 50 requests in A and 32 in C, with no observed failure. The proxy downstream connection counter is not a direct upstream reuse indicator.

The slowest C Kitchen request, ID `dc91a17f54210a03579ee07629d3a357`, reached the API at 06:37:20.984Z, finished 304 after 3319 ms, and Nginx recorded 304 with 3.325-second upstream response. Browser fetch completed successfully. The adjacent test DB health sample was healthy with restart count zero; surrounding Docker stats/inspect samples have gaps. This is a correlated slow success, **not a 504**. `slowest-correlated-observation.json` retains the timestamps without a station identifier.

## Hypothesis disposition and limits

- **Sustained polling / upstream idle reuse:** A crossed many 30-second Nginx idle and 65-second Node keepalive periods and reused sockets without a 504. This sample cannot exclude an intermittent upstream socket or Docker NAT fault.
- **Successive teardown / port reuse:** B1, B2 and B3 sequentially reused 8080/3000, each cleaned its owned process/container/database, and final T1 passed. This does not reproduce every predecessor suite action from the failed parent.
- **Six-role idle / reconnect:** C resumed both Kitchen pages, and T1, station isolation and post-reload polling passed. No 504 was captured.
- **Backend latency / infrastructure:** C p95 reached 1.819 seconds and maximum 3.325 seconds; the slowest request completed at the API and proxy. Successful samples showed no unhealthy/restarted test DB or proxy. Docker inspect/stats collection missed 13/24 of 129 C samples under its four-second limit; event-loop sampling reached a 133 ms maximum. These gaps prevent a complete container timeline, and none demonstrates the historical 60-second 504 path. The effective proxy connect/read deadlines remain 5/60 seconds, upstream keepalive idle 30 seconds, API keepalive/headers 65/66 seconds.

API server `request` arrival is observed before Express/Nest; socket opens are separately counted. Middleware arrival was added and verified locally after the bounded load because the evidence redaction check found that the old completion logger retained guest QR paths and raw query strings. The window's new API/proxy logs were sanitized in place, with original/retained sizes and SHA-256 recorded in `window-log-sanitization.json`; new Docker event logs were reduced to lifecycle/health actions with hashes in `docker-event-sanitization.json`. Request IDs, status, timing, and source run IDs remain. Normal process termination can omit an API listener-stop event on Windows because the owned resource registry sends SIGTERM to the child; the parent health log captures observed child exit. No 504 occurred after the new middleware arrival hook, so this distinction remains untested on a real incident. All new log files remained far below the 8 MB diagnostic health-log limit.

## Safety, verification, and evidence integrity

The safety preflight found free space above C/D/F minimums, the pinned Playwright headless shell, healthy zero-restart PostgreSQL containers, and no competing browser/Node process. The first non-escalated Docker snapshot was denied by local sandbox permissions; the authorized escalated capture succeeded before provisioning. The final reconciliation reported **zero differences** in database lists, 89 protected table fingerprints, four protected schema/constraint/index/sequence/ACL catalogs, 120 historical files, the original Ramanam PDF SHA-256, Docker resources, ports and eight verified tags. All seven owned disposable database/proxy environments from controls and experiments reported cleanup PASS, including the failed launcher attempt. No older disposable was touched.

`pnpm build`, API build, `pnpm typecheck`, `pnpm lint`, the focused 8/8 controls, syntax checks, `git diff --check`, direct redaction control, and local lifecycle control exited 0. The controlled Nginx proxy probe passed. The separate prior independent index remains 111/111 byte-and-hash matching. The earlier 84-artifact correction index file remains immutable: 80 live paths still match; four indexed live source paths now have expected authorized diagnostic changes, with **zero unexpected artifact differences**. The new evidence index records current sanitized artifacts and source hashes. See `COMMAND_LEDGER.md`, `prior-index-revalidation.json`, `resource-reconciliation.json`, and `EVIDENCE_INDEX.json`.

No fresh concurrent master ledger or independent finance calculation was created. The prior accepted ledger remains within its previous verified scope (gross 301500, adjustments 57000, net 244500, CGST/SGST 6113 each, payable/paid 256726 paise, nine effective receipts, zero discrepancy); it cannot qualify this uncommitted candidate. The approved `G05-REQ-11` M4 deferral and the physical-phone/LAN pre-presentation gate remain separate. No gateway or fiscal certification is claimed.

## AC01–AC14 disposition for the current uncommitted candidate

| Gate | Status | Reason |
|---|---|---|
| AC01 requirements | PARTIAL | F-H02 controls pass; no final corrected-candidate 52-row acceptance matrix. |
| AC02 unified harness | PARTIAL | Targeted earlier PASS and owned experiment cleanup PASS; default orchestration unrun. |
| AC03 complete M1 | NOT VERIFIED | Prior M1 baseline preserved; no fresh M1 on a corrected commit. |
| AC04 API/persistence | NOT VERIFIED | Prior standard/reverse integration retained; no corrected-candidate full gate. |
| AC05 security/privacy/realtime | PARTIAL | Station 403 and T1 privacy/workflow checks pass; complete gate unrun. |
| AC06 concurrent master | NOT VERIFIED | Prior CP/INV evidence retained; no fresh master run. |
| AC07 independent finance | NOT VERIFIED | No fresh master ledger. |
| AC08 six-role readiness | PARTIAL | Three full T1 workflows pass; historical 504 open and T2–T8 unrun. |
| AC09 responsive/accessibility | NOT VERIFIED | Prior 24/24 evidence retained; no corrected-candidate responsive run. |
| AC10 evidence/provenance | PARTIAL | New sanitized evidence indexed; no final acceptance manifest. |
| AC11 protected resources | PASS | Zero-difference data, schema, file, Docker, port and tag reconciliation; owned cleanup PASS. |
| AC12 findings | PARTIAL | F-H02 self-verified; F-H01 P1 OPEN. |
| AC13 independent acceptance | NOT VERIFIED | Correction-agent checks are self-verification; separate focused review pending. |
| AC14 owner freeze | NOT VERIFIED | Owner authorization pending; no freeze/tag. |

## Required next decision

The strict closure path is another explicitly authorized, bounded diagnostic window when a naturally recurring 504 can be captured, with this request-correlated instrumentation enabled from startup. Preserve the exact 504 Nginx access/error record, API server and middleware arrival/finish/abort state, socket/process events and adjacent health samples. Correct only a demonstrated mechanism, then perform targeted regression, a local corrected commit and **one** full committed `pnpm verify:m2` acceptance. An explicitly revised residual-risk policy would be an owner decision; this report does not grant or choose that waiver. Neither path permits claiming these passing samples fixed F-H01.
