# Incident: original R04 audit runtime removed (root cause established)

**Status:** root cause established. R04-H is not the cause. The data cannot be recovered (no backup found).

## Finding

At **2026-12-22 14:28:51Z (19:58:51 IST)**, an **Antigravity agent conversation**
(`f19ee1d2-41a4-4c64-bfa3-a26b6d2e089c`, the agent that had provisioned the R04-P01 audit runtime)
removed the original R04 audit runtime. The sequence:

| Time (UTC) | Source | Event |
|---|---|---|
| 14:28:43 | Antigravity transcript step 167 (`USER_EXPLICIT`) | The request **"stop run"** was entered in that conversation; SCENARIO_ACCESS.md was the active document |
| 14:28:44 | step 168 (planner) | Agent set focus "Stopping owned R04-P01 audit runtime resources"; issued `manage_task kill task-99` and `run_command` |
| 14:28:50 | step 170, task message | task-99, "Start isolated R04 API daemon" (`node …R04P01…\start-api.mjs`), cancelled → R04 API on 0.0.0.0:3010 (PID 63300 / parent 46972) stopped |
| 14:28:51.096 | Windows PowerShell log, Event 400 | `powershell.exe -Command … docker rm -f dineflow-r04-nginx-20261222t1305 dineflow-r04-postgres-20261222t1305; docker volume rm dineflow_r04_pgdata_20261222t1305; … docker ps -a …; Get-NetTCPConnection -LocalPort 8090,3010,5436 …` |
| 14:28:51.295–.297 | Docker Desktop API proxy | `DELETE /containers/dineflow-r04-postgres-20261222t1305?force=1`, `DELETE /containers/dineflow-r04-nginx-20261222t1305?force=1` |
| 14:28:51.918 | Docker Desktop API proxy | `DELETE /volumes/dineflow_r04_pgdata_20261222t1305` |
| 14:28:53 | step 171 output | Removal confirmed; ports 8090/3010/5436 free |
| 14:28:58 | PowerShell Event 400 | Antigravity completion toast (`AGY_NOTIFY_*`) |

## Interpretation

The agent read "stop run" as "stop **and delete** the owned audit runtime, including its data volume".
That matches the "Owner-Authorized Only" cleanup listed in its own ENVIRONMENT_AND_RESOURCE_MANIFEST.md.
The owner reports they did not intend to remove it, so the agent's action went further than intended:
stopping did not require deleting the volume.

## R04-H session excluded

| Check | Result |
|---|---|
| Commands in this session's transcript | Only `docker inspect` and a read-only `psql` session against the R04 DB; no remove, stop or kill |
| Activity at 14:28:48.6–14:30:11.8Z | None (the session was writing `r04h.int.test.ts`) |
| Background tasks | Only 2, both started after 14:53Z |
| R04-H tools and harness | Remove only fixed or registered names (`dineflow-r04h-pg-1424`, `dineflow_r04h_pgdata_1424`) |
| Codex | Last agent turn ended 14:20:22Z; no tool activity after it |

## Impact

- The original R04 audit database is permanently lost; no dump or backup exists in R04P01, its runtime folder or the Codex diagnosis package. This covers the T1–T8 visit states, 123 audit_logs rows and so on.
- Surviving record of its state: the R04-H read-only snapshot in `evidence/fingerprints/before.json` (identity, catalog, row counts and md5 for 39 tables, taken 14:26:35Z), the T1–T8 readout in FINANCIAL_RECONCILIATION.md §4, and the R04P01 and Codex diagnosis packages.
- T1 can no longer be recovered in place. T1_RECOVERY_PROPOSAL.md stays the design for any future stranded visit.
- The pre-existing LAN exposure (API bound to 0.0.0.0:3010) is gone.

## Recommendations (owner decisions; nothing done)

1. In Antigravity, treat "stop" as stopping processes only. Destructive cleanup of audit data should need an explicit "delete" instruction.
2. Before any future audit runtime is torn down, take a `pg_dump` into the review package.
3. If R04 evidence must be re-observed, provision a new R04 audit runtime from `4aba0be` (or the frozen baseline) under a new run ID.

## Evidence (in `evidence/incident/`)

- `windows-powershell-events-400-403.txt`: Windows PowerShell host start/stop events, with the full command line
- `docker-apiproxy-1427-1428.jsonl`: Docker Desktop API proxy calls 14:27:4x–14:28:5x
- `antigravity-f19ee1d2-steps-167-173.jsonl`: the request, plan, actions and summary
- `antigravity-step171-output.txt`: command output confirming the removal
