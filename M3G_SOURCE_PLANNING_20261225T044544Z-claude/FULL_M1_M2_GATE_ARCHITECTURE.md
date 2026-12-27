# The M1, M2 and M3 gates

Everything here is read from the scripts. Nothing was run.

## What each gate is

**M1:** `pnpm verify:m1`

| Stage | What | Touches |
|---|---|---|
| 1 | Versions, OpenSSL 3, `docker compose up`, server identity, seven free ports | Shared containers |
| 2 | Clean install and build in Node 24.24.0 Alpine | npm registry, own container |
| 3 | Harness tests, build, types, lint, units, all integration tests | Own database on port 5435 |
| 4 | Migrate, seed, three refused seeds, restart, 503 without a database | Own database on 5435 |
| 5 and 6 | Browser through nginx on HTTP and HTTPS; login limits with two clients | Own database on 5435; ports 3000, 5174, 5175, 8080, 8443 |
| 7 | The old M1A trial: units, integration, browser, restart | Own database on **5433** |

**M2:** `pnpm verify:m2 --profile full`

| Stage | What | Touches |
|---|---|---|
| preflight | Disk, eight tags, fingerprint of four protected databases | Reads protected databases |
| m2_unit_and_negative_controls | Harness tests | Own databases on 5435 |
| **m1_foundation_complete** | **The whole M1 gate** | As above |
| altorder_integration | Nine integration files in reverse order | 5435 |
| m2g_concurrent_master | T12: eight tables at once, with the ledger | 5435, platform network, own API container |
| m2g_responsive_and_a11y | Widths of six roles | same |
| m2f_upgrade | Old data moved to the newest schema | 5435 |
| m2d, m2e, m2f browser | Three journeys | 5435, ports 3000 and 8080 |
| m2g_isolated_scenarios | T1 to T8, each alone | 5435, platform network |
| post_run_reconciliation | Everything compared with the preflight | Reads protected databases |

**M3:** `node scripts/verification/m3/verify-m3b.mjs`: nine suites. In the last author run 647 checks, 19 minutes.

## Five facts that decide the plan

1. **One full M2 run contains one full M1 run.** M2 demands that all six M1 stages passed. One run therefore proves M3-G-REG-01, M3-G-REG-02 and M3-T12 together.
2. **M2 fails in a clean copy.** At the end it hashes 120 history files that are not in Git. Without them it stops with an error after about half an hour. They must be copied into the copy first, checked by hash.
3. **M2G tests the commit, not the files on disk.** It builds the API with `git archive` from HEAD. A run on uncommitted changes would test the old API and still pass. The gate must run on a clean commit. If M3G ever changes the product, that means a commit inside the throw-away copy.
4. **Nothing old can be reused.** Since M2, nearly every folder on the gate's own reuse list has changed. Use the profile `full`, which never reuses. In all earlier runs I found, `m2f_upgrade` was reused; it would run fresh for the first time since 17 December, now with the M3D migration in it. **Highest chance of a surprise.**
5. **Three M1 browser files and the M2G master and widths files have no recorded run on M3 code** in the M3 packages: `responsive-m1d`, `foundation`, `https-m1fc`, `m2g-master`, `m2g-responsive`.

## Isolation: an adapter outside the repository

The gates name the shared servers directly, and running them there is not allowed. My M3 tools already send connections and `docker exec` calls of the integration tests to an own server. That must be extended. **Not one line of a gate or test changes.**

| # | What the gates do | What the adapter does |
|---|---|---|
| 1 | Connect to 127.0.0.1:5435 | Own test server |
| 2 | Connect to 127.0.0.1:5433 (M1 stage 7) | Second own server |
| 3 | `docker exec` on a shared container, as a list | Own container, only for names a run may create |
| 4 | The same as one text line (M1 stages 1 and 4) | Same; today refused, so new work |
| 5 | `docker compose up -d --wait` | Not passed on. Answers after a read-only look that the servers exist |
| 6 | `docker inspect` and `docker stats` on the test container | Own container; network name in the answer translated |
| 7 | `docker network connect dineflow-platform_default` | Own network, where the own server also answers to `dineflow-postgres-test` |
| 8 | Fingerprint of protected databases | Real databases, forced read-only |
| 9 | Prisma's own database program | Address changed in its environment |
| 10 | M2G test site opened on every network address | Opened on 127.0.0.1 only |
| 11 | Anything else on a name that is not of this run | Refused, run stops |

**Proof before the first gate (MG-41):** identity numbers of all five servers; four refused writing sessions; three refused Docker commands; one test for each row above. The check looks at the database server's own identity number, not at names or ports.

**If the adapter cannot do a row,** I stop and show you the smallest change to the harness, with the same assertions. I do not change it on my own.

## Preparing the copy

1. Clone at `74c0753`, with tags. No changes.
2. Copy the 120 history files, check their hashes.
3. Install offline: main workspace, and separately `engineering/spikes/m1a`.
4. Own cache folder; the images `postgres`, `nginx:alpine` and `node:24.24.0-alpine` must be there.
5. Free ports, free memory, quiet computer.

M1 stage 2 and M2G ask the npm registry for pnpm and for missing packages. That is part of the original gate and needs internet.

## Old failures, and how each would be noticed now

| Failure in M2 | Final state | Guard in M3G |
|---|---|---|
| M1 sign-in timeouts of 49 to 61 s | Passed later in a quiet environment. Slow computer, not the API | Quiet check before; memory and processor log during |
| 504 through Docker's host gateway | Mechanism known; M2G moved into containers. M1 and M2D to M2F still use the host gateway | A 504 is a failure, with its proxy line kept |
| Waiter screen showed old data at times | Tests wait for the view they act on | No retry; first failure kept |
| Missing report folder, empty console lists | Report contract in the harness | MG-43 |
| Exit 0 after failed cleanup | Corrected in `run-int-tests.mjs` | NG-06 |
| History of M1 auth timeout, IND-01 | Low memory | MG-37 |

**When something fails:** keep the run, name it product, harness, environment or evidence. Rerun only that stage for a diagnosis. A passing gate is always one complete run. No timeout is raised.

## Times from earlier runs

| | Minutes |
|---|---|
| M2 with M1 inside, seven passing runs on R04 code | 21 to 25 |
| Same on M3 code, with 27 instead of about 12 integration files (my estimate) | 28 to 35 |
| M3 gate, author run | 19 |
