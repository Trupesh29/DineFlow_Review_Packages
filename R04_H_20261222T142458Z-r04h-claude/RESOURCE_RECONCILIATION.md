# R04-H Resource Reconciliation

Fingerprints: `evidence/fingerprints/before.json` (14:26:35Z) and `after.json` (after the gate and
the dist restore); comparison in `evidence/fingerprints/comparison.json`. Method: the established
`scripts/verification/m2h/resource-audit.mjs` (`captureResourceSnapshot`, dual md5 row hashes) plus
catalog DDL md5 per DB. No credentials were guessed; M1A was reached through `docker exec`.

## 1. Protected resources: unchanged

| Resource | Before → After | Result |
|---|---|---|
| `dineflow_ramanam`, `dineflow_dev` (5434), `dineflow_test` (5435), `dineflow_m1a_spike` (5433) | row/content hashes and catalog md5 identical | **UNCHANGED** |
| 10 pre-existing `dineflow_verify_*` DBs on 5435 | catalog md5 identical | **UNCHANGED** |
| Cluster DB lists (dev 3, test 12, m1a 4) | none removed, none added | **UNCHANGED** (every owned disposable DB dropped) |
| 120 historical evidence files | 0 checksum mismatches | **UNCHANGED** |
| 10 annotated tags (m1-foundation, m2, m2b–m2h, r03) | object and peeled SHAs identical (`evidence/post/git-after.txt`) | **UNCHANGED** |
| Branch `feat/m2f-exceptions-closure` | `9ce0f7c` | **UNCHANGED** |
| `main` / `origin/*` | `2e109dc` / `4847e4e` | **UNCHANGED**; no fetch, push or remote change |
| 1118 pre-existing untracked files | names and sha256 identical | **UNCHANGED** |
| Build outputs (6 dist trees, 176 files) | restored from `dist-backup/`; all 176 sha256 match, no extra files | **RESTORED** byte-for-byte |

## 2. Owned resources: created and cleaned

| Resource | Cleanup | Verified |
|---|---|---|
| Container `dineflow-r04h-pg-1424` (label `dineflow.r04h.run`), volume `dineflow_r04h_pgdata_1424`, API pid 40916, web pid 44864, ports 127.0.0.1:5446/3046/8096 | `runtime.mjs down` (label and command-line guarded) | `cleanupOk:true`, no residual container, volume, process or listener |
| Disposable `dineflow_verify_r04h_*` DBs (4 diagnostic runs) | harness marker-verified drop | `cleanupOk:true` per `int-runs/ledger.jsonl` |
| Full integration and official gate disposable DBs and containers | harness ResourceRegistry | gate `post_run_reconciliation` PASS |
| Two diagnostic `nginx:alpine` containers (apk/wget network probes, orphaned by a CLI timeout) | `docker stop` (they were `--rm`) | none remaining |
| Runtime secrets `F:/DineFlow-Audit-Runtime/R04H_20261222T142458Z-r04h/secrets.json` | **retained**, owner-only ACL, outside the package | not indexed, not copied |

All listeners used were bound to 127.0.0.1. No LAN exposure, tunnel or firewall change.

## 3. ⚠ Original R04 audit runtime: REMOVED (not by this session's commands)

| Resource | At 14:26:35Z (R04-H before) | At 14:54:55Z (gate before) | Now |
|---|---|---|---|
| Container `dineflow-r04-postgres-20261222t1305` (5436) | running, read-only fingerprinted (39 tables) | absent | absent |
| Container `dineflow-r04-nginx-20261222t1305` (8090) | running | absent | absent |
| Volume `dineflow_r04_pgdata_20261222t1305` | present | absent | absent |
| API PID 63300 (`0.0.0.0:3010`) | running | — | not running |

**Removal window:** 14:26:35Z to 14:54:55Z. Docker's event buffer no longer covers it.

**Attribution evidence:**
- Every command this session ran was checked. The runtime teardown removes only the label-verified
  `dineflow-r04h-pg-1424` and `dineflow_r04h_pgdata_1424`, and kills only PIDs from its own state
  file after a command-line match.
- Gate scripts remove only registered or own names.
- No file written in the window references the R04 names.
- The original audit package
  `R04P01_20261222T130500Z-r04p01/ENVIRONMENT_AND_RESOURCE_MANIFEST.md` documents an
  **"Owner-Authorized Only"** cleanup of exactly this set: `docker rm -f` of both containers,
  `docker volume rm` of the volume, and stopping the API on port 3010.

**Conclusion (superseded; see INCIDENT_R04_RUNTIME_REMOVAL.md):** the owner reports they did not
remove it. The follow-up investigation established the root cause. At 14:28:51Z, Antigravity agent
conversation `f19ee1d2-41a4-4c64-bfa3-a26b6d2e089c` responded to a "stop run" request by cancelling
its R04 API daemon task and running `docker rm -f` on both containers and `docker volume rm` on the
volume. Corroboration: the Windows PowerShell Event 400 command line, the Docker Desktop API-proxy
DELETE calls, and Antigravity transcript steps 167–173. This session did not recreate, restore or
alter anything R04.

**Preserved:** the R04P01 runtime directory (config, logs, scripts; last write 18:40 local), the
R04P01 review package and the Codex R04 diagnosis package are intact. The read-only R04 audit
snapshot (row counts and md5 for 39 tables, identity, catalog) is kept in
`evidence/fingerprints/before.json`. The original T1–T8 states are recorded in
FINANCIAL_RECONCILIATION.md §4.

**Impact:** a live T1 recovery or re-inspection against the original audit DB is no longer possible
unless the owner holds a backup. T1_RECOVERY_PROPOSAL.md stays a design.

## 4. Pre-existing condition reported (not changed)

At preflight the original R04 API was PID 63300 bound to **0.0.0.0:3010** (LAN-reachable). The R04
diagnosis had checked a stale PID (37468). It was left untouched and is no longer running.
