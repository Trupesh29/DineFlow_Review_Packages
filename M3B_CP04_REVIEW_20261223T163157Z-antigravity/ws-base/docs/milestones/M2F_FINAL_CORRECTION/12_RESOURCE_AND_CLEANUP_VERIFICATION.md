# 12 — Resource & Cleanup Verification

- **Docker Containers (before & after):**
  - `dineflow-postgres-dev` (`127.0.0.1:5434->5432/tcp`, healthy)
  - `dineflow-postgres-test` (`127.0.0.1:5435->5432/tcp`, healthy)
  - `dineflow-m1a-postgres` (`127.0.0.1:5433->5432/tcp`, healthy)
  - `dineflow-local-proxy` (exited 0)
- **Persistent M1A `test_records` Fingerprint (`dineflow_m1a_spike`):**
  - Before `verify:m1 --stage 7` and full `verify:m1`: `4|dd1659c6e1c963fc14dab07cece5d829`
  - After `verify:m1 --stage 7` and full `verify:m1`: `4|dd1659c6e1c963fc14dab07cece5d829`
- **Cleanup:** All run-owned disposable databases, processes, and temporary proxy containers created during verification were cleaned up by their respective harnesses.
