# Controlled Docker Desktop restart and container-network diagnostics (owner-approved, Option A)

**Outcome:** restart clean, with protected resources unchanged. **Container networking still fails, so the M2 gate was not rerun.**

## Bounded diagnostics before the restart

| Test | Result |
|---|---|
| Host download of `APKINDEX.tar.gz` (529 KB) over Wi-Fi | 0.42 s; default route via 10.214.128.154 (likely mobile hotspot/carrier NAT); no VPN; MTU 1500 |
| Container, default bridge (MTU 1500), no proxy env | stalls partway: 305 KB / 197 KB / 115 KB within 15–25 s |
| Container with the Docker proxy bypassed (`wget -Y off`) | stalls (115 KB) |
| Owned temporary network, MTU 1280 | completed, 24 s (≈22 KB/s) |
| Owned temporary network, MTU 1400 | 0 bytes in 30 s |
| Owned temporary network, MTU 1460 | completed, 21 s |
| Container download from GitHub release | connection refused |
| Docker Desktop settings | default networking; no custom MTU, DNS or proxy; daemon.json has only builder gc and `experimental:false` |

**Diagnosis:** container throughput through Docker Desktop's network path is degraded by roughly 100× with intermittent stalls. It is not a clean MTU threshold. The host path is healthy. All temporary networks were created with the `dineflow.r04h.run` label and removed (verified: 0 remaining).

## Pre-restart controls

- No verification, test or Playwright processes were running.
- `pg_stat_activity` showed 0 client backends and 0 active queries on all three protected clusters.
- Fingerprint `evidence/fingerprints/pre-restart.json`: 4 protected DBs, 10 verify DBs, 120 historical files.
- Inventory `inventory-pre.txt`: container IDs, images, health, restart policy (`unless-stopped`), port bindings (127.0.0.1:5433/5434/5435), named volume mounts, all volumes and networks.

## Restart

`docker desktop restart` started at the time in `restart-start.txt`, exit 0. The engine was up by 15:46:36Z with a new session ID. No reset, prune or settings change.

## Post-restart verification

| Check | Result |
|---|---|
| Protected containers | `dineflow-postgres-dev`, `dineflow-postgres-test`, `dineflow-m1a-postgres` all healthy (restarted 15:46:35Z), same container IDs |
| Inventory diff (IDs, images, health, restart policy, ports, mounts, volumes, networks) | **0 differences** (`inventory-diff.txt` is empty) |
| Fingerprint `post-restart.json` vs `pre-restart.json` | protected DB row/content hashes, catalogs, 10 verify DBs, cluster DB lists, tags and historical files all **identical** (`restart-comparison.json`) |
| Listeners | 127.0.0.1 only |

## Container network after the restart (`network-tests.txt`)

| Test | Result |
|---|---|
| APKINDEX #1 | **stalled** at 386,880 / 528,990 bytes (40 s cap) |
| APKINDEX #2 | completed |
| APKINDEX #3 | completed |
| `apk add --no-cache openssl` (the gate's failing step) | **did not complete within 120 s** |

**Verdict:** still FAILING. Per the owner's instruction, the official M2 gate was **not** rerun.
One orphaned probe container left by the CLI timeout was stopped (it had `--rm`). Nothing else was
touched.

## Remaining options (owner decision; none taken)

1. Move the host to a different network (not the hotspot), then repeat the bounded tests.
2. Set an explicit daemon MTU. This is a Docker settings change, so it needs separate approval, and the MTU results above were inconsistent.
3. Rerun the gate once `apk add openssl` succeeds repeatedly within a normal bound (for example 3 of 3 under 60 s).

## Retest after the owner's network switch (15:52Z) — `network-tests-new-network.txt`

Default route at test time: **Wi-Fi via 10.214.128.154** (host IP 10.214.128.35), the same gateway as before the switch.

| Test (default bridge, no Docker changes) | Result |
|---|---|
| APKINDEX #1 / #2 / #3 (40 s cap each) | completed in 36 s / stalled at 501,568 B / 0 B |
| `apk add --no-cache openssl` #1 / #2 / #3 (60 s cap each) | **all three timed out** |

**Verdict:** still FAILING; the requirement that apk add succeed reliably is not met. **The official M2 gate was not rerun.** No probe containers left behind.
