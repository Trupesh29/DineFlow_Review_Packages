# Codex Final Acceptance Guide

**Working Directory:** `F:\DineFlow`  
**Command:** `pnpm verify:m1`

1. Confirm Docker Desktop (`desktop-linux`) is running and ports `3000, 3011, 3012, 5174, 5175, 8080, 8443` are free.
2. Run `pnpm install --frozen-lockfile`.
3. Execute `pnpm verify:m1` (or `pnpm verify:m1 -- --stage <1|2|3|4|5|7>` to inspect individual stages).
4. Inspect the generated run directory under `docs/evidence/verification-runs/M1/<run-id>/` (`manifest.json`, `verify-m1.log`, `screenshots/`).
5. Confirm `dineflow_dev` (`5434`) and `dineflow_m1a_spike` (`5433`) remain untouched and `cleanup.ok === true`.

## Recovery After Abrupt Interruption

If the process is killed externally (e.g. `SIGKILL`) before `finally` runs:
1. Read `manifest.json` (if written) or check `docker ps`, `docker network ls`, and `psql -l` on `5435`/`5433` for resources matching that specific `<run-id>`.
2. Remove only resources matching that `<run-id>` (`docker rm -f <name>`, `docker network rm <net>`, `DROP DATABASE IF EXISTS dineflow_verify_*_<run_id>`). Never run global Docker prune or drop `dineflow_dev` / `dineflow_m1a_spike`.
