# Command ledger (UTC, 2026-12-22)

| Time | Command / action | Result |
|---|---|---|
| 16:44 | SHA/ancestry checks; previous 130-file index verified (0 missing, 0 mismatch) | ok |
| 16:45 | `preflight.mjs snapshot before` | ok |
| 16:46–16:50 | `pnpm build`; `diag-m2f.mjs` on `595dec4`, 7 runs | 28/28 pass |
| 16:53–16:56 | latency runs on HEAD, 5 runs | reproduced `:342`, `:503`, `:717` |
| 17:05 | `git worktree add --detach .verification-cache/r04hc-baseline 9ce0f7c`; offline install; build | ok |
| 17:06–17:10 | latency runs on `9ce0f7c`, 4 runs | same failure sites |
| 17:11–17:14 | cascade and forced-race reproductions (HEAD and `9ce0f7c`) | proven |
| 17:15–17:18 | forced-race red/green on the real test (first attempt had a wrong anchor, no tests run) | red, green |
| 17:18–17:23 | fixed spec under latency, 5 runs | 19/20 |
| 17:24–17:27 | guest menu tests red (import path fixed once) → implement → green | 9/9 |
| 17:27–17:29 | build; focused tests; `verify:m2f:ramanam` ×2 | pass |
| 17:29–17:35 | owned runtime up; L01/W01/G01/G03/K01/M01/STATUS/realtime/data; down | pass (429 reruns) |
| 17:35 | typecheck, lint, unit, `test:int`, harness tests | pass |
| 17:36 | remove worktree and repro folders; re-verify workspace | ok |
| 17:37 | commits `2633bc7`, `72d1af4` | ok |
| 17:37–18:00 | `pnpm verify:m2` (attempt 1) | **exit 0, PASS** |
| 18:01–18:05 | restore dist; `preflight.mjs snapshot after` / `compare`; delete own runtime credentials; package | unchanged |

No push, fetch, merge, tag, deployment, Docker restart, prune, reset or protected-resource write.
