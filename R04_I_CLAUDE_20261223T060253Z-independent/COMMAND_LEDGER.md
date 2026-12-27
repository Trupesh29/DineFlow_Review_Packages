# Command ledger (UTC, 2026-12-23). Repository `F:\DineFlow`, HEAD `469ebadd…` throughout.

| # | Time | Command | Result |
|---|---|---|---|
| 1 | 05:59 | `git rev-parse HEAD HEAD^{tree}`; branch; status; tags; untracked count | `469ebadd…` / tree `284ee972…`, clean tracked/staged, 10 annotated tags, 1118 untracked |
| 2 | 06:00 | read packages R04_J, R04_I, R04_K, R04_H*, R04_DIAGNOSIS; `git diff 08d8c29..469ebad`, `a781987..469ebad` | source review |
| 3 | 06:00 | `docker ps -a`, `Get-CimInstance Win32_Process`, `Get-NetTCPConnection` | concurrent R04_K runtime found live (5448/3048/8098) |
| 4 | 06:03 | `pnpm typecheck`; `pnpm lint`; `pnpm test` | exit 0 / 0 / 0: api 34, ops 13, guest 69 |
| 5 | 06:04 | `node tools/preflight.mjs snapshot before` (read-only) | protected 4, other DBs 12, containers 5, volumes 18, free C/D/F 56/58/54 GB |
| 6 | 06:06 | `pnpm test:int` (official harness, owned disposable DB) | exit 0, 69/69 |
| 7 | 06:07 | asked the owner about the concurrent runtime; owner approved Option C (stop-only) | — |
| 8 | 06:08 | `docker inspect` / `docker volume inspect` labels; process command lines, parent, listeners | ownership verified |
| 9 | 06:09 | `Stop-Process -Id 928,41676`; `docker stop dineflow-r04k-pg-0541` (label checked first) | stopped; not removed; volume retained (`logs/r04k-stop-only.log`) |
| 10 | 06:09 | `node tools/validate-backup.mjs` | R04_K dist-backup = R04_K before = R04_I before = R04_I after (176/176) |
| 11 | 06:10 | copy live R04_K build to `evidence/r04k-live-dist-before-restore`; restore 6 dist dirs from R04_K backup | `preflight compare before after-restore`: only expected diffs |
| 12 | 06:10 | own `dist-backup/` + `dist-backup.sha256`; `pnpm build` | backup 176/176 vs original; build exit 0 |
| 13 | 06:11 | `node tools/runtime.mjs up` (owned, loopback, non-superuser) | ready; seed 16/106/104/2/4/2/8, users 6 |
| 14 | 06:12 | `node tools/decisive-independent.mjs` | 15/15 PASS |
| 15 | 06:13 | `node tools/verify-guest.mjs g1 edited initialEdited closure tabs never turnover lostExpiry` | 22/22 PASS |
| 16 | 06:15 | runtime down/up; `verify-guest g2 lostTurnover pos duplicates expiry revocation reconnect legacy` | cleanup OK; 16/16 PASS |
| 17 | 06:18 | runtime down/up; `nolocks-independent.mjs`; `verify-guest g3 init requests promotion` | 3/3 PASS; 7/7 PASS |
| 18 | 06:20 | `pos-switch-independent.mjs`; runtime down/up; `verify-guest g4 lost` | 5/5 PASS; 3/3 PASS |
| 19 | 06:22 | runtime down/up; R04-H `verify-data`, `verify-l01`, `verify-realtime`, `verify-ui` | PASS, PASS, PASS; UI stopped at M01 on login `429 RATE_LIMITED` |
| 20 | 06:26 | `node --test scripts/verification/m1-tls.test.mjs` | 18/18 |
| 21 | 06:28 | after the cooldown: `verify-ui k01,m01,status,owner,guest` | PASS (W01/G01/G03/G02 had completed in #19) |
| 22 | 06:33 | runtime down/up; `notices-responsive.mjs` | 6/6 PASS |
| 23 | 06:35 | `runtime.mjs down` (final) | cleanupOk: no container, volume, process or port left |
| 24 | 06:20:45–06:46:08 | **`pnpm verify:m2`** (acceptance, default; one launch, no rerun) | **exit 0, PASS**, run `20261223T062045Z-6d4ad1f4` |
| 25 | 06:47 | restore dist from own backup; hash compare | identical, 176 files |
| 26 | 06:48 | `preflight snapshot final`; `compare after-restore final` | zero differences |
| 27 | 06:50 | `validate-index.mjs` on R04_J, R04_I, R04_H indexes | 102/102, 217/217, 130/130 |
| 28 | 06:50 | removed own `runtime/secrets.json` (credentials of the destroyed disposable runtime) | — |

Times for #13–#23 are approximate (from log ordering). Each runtime cycle's cleanup result is in `logs/runtime-down-*.log`.
No `git` write, push, tag, deployment, settings change, global prune or deletion of pre-existing resources was performed.
