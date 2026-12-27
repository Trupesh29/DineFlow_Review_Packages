# R04-H Command Ledger

Times are UTC on 2026-12-22. Secrets are redacted: credentials were read only from the owner-only
runtime `secrets.json` and never printed. No credential was guessed. No remote, push, fetch, tag or
force operation was run.

| # | Approx. time | Command / action | Exit | Notes |
|---|---|---|---|---|
| 1 | 14:24–14:26 | `git rev-parse`, `git for-each-ref refs/tags`, `git status --porcelain`, `git ls-files --others` + sha256 | 0 | baseline → `evidence/preflight/` |
| 2 | 14:26 | `node tools/fingerprint.mjs before` | 0 | protected and R04 read-only snapshot |
| 3 | 14:27 | copy 6 dist trees → `dist-backup/`; sha256 manifest | 0 | 176 files |
| 4 | 14:30–14:33 | `node tools/run-int-file.mjs l01-red / l01-green / l01-green-2 / l01-red-prefix …r04h.int.test.ts` | 1/1/0/1 | DIAGNOSTIC_ONLY; red-prefix ran HEAD service files temporarily restored from scratchpad, then the fix was restored |
| 5 | ~14:34 | `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | 0 | working tree |
| 6 | ~14:35 | `node tools/runtime.mjs up` | 0 | owned runtime 127.0.0.1:5446/3046/8096 |
| 7 | ~14:37 | `node tools/verify-l01.mjs` | 0 | L01 + FIN-01 + cashier UI |
| 8 | ~14:40–14:48 | `node tools/verify-ui.mjs w01` (3 runs: selector fix, idempotent setup) | 1,1,0 | final PASS |
| 9 | | `node tools/verify-ui.mjs g01` (3 runs: width heuristic replaced by intra-word break detector, hyphen breaks allowed) | 1,1,0 | final PASS |
| 10 | | `node tools/verify-ui.mjs g03` | 0 | G03 + G02 |
| 11 | | `node tools/verify-ui.mjs k01,m01,status,owner,guest` (3 runs: empty-station assertion, pill selector) | 1,1,0 | final PASS; status rerun alone |
| 12 | | `node tools/verify-realtime.mjs` (2 runs: endpoint path fix) | 1,0 | final PASS |
| 13 | | `node tools/verify-data.mjs` (3 runs: schema column fixes) | 1,1,0 | final PASS |
| 14 | ~14:50 | edit `apps/api/package.json` `test:int:raw` (+ r04h) | — | 1 line |
| 15 | ~14:50–14:52 | `pnpm --filter @dineflow/api test:int` | 0 | 60/60, 84 s |
| 16 | ~14:53 | `node tools/runtime.mjs down` | 0 | cleanupOk true |
| 17 | ~14:54 | `git switch -c fix/r04-h-correction`; `git add <16 files>`; `git commit` → `4aba0be` | 0 | local only |
| 18 | 14:54:53–15:14:21 | `pnpm verify:m2` | **1** | infra failure in M1 stage 5 (TLS cert generation; apk stalled) |
| 19 | 15:14–15:23 | diagnostics: `docker run --rm nginx:alpine` apk / wget probes; host `curl` APKINDEX | — | container stall reproduced; host OK |
| 20 | ~15:24 | `docker stop` on 2 own orphaned probe containers (`--rm`) | 0 | verified by exact command args |
| 21 | ~15:25 | `docker ps -a`, `docker volume ls`, `docker events` (read-only); file search for R04 names | 0 | R04 removal investigation |
| 22 | ~15:30 | restore 6 dist trees from `dist-backup/`; `sha256sum -c` | 0 | 176/176 OK |
| 23 | ~15:31 | `node tools/fingerprint.mjs after` (R04 now recorded as ABSENT) | 0 | comparison.json |
| 24 | ~15:32 | git refs/tags, untracked inventory + `sha256sum -c` | 0 | unchanged |
| 25 | ~15:35 | package documents, EVIDENCE_INDEX.json | 0 | |

Not executed (by design): any change to the original R04 visits T1–T8, any T1 recovery, push, tag
movement, Docker/network/firewall change, harness modification, or M3 work.
