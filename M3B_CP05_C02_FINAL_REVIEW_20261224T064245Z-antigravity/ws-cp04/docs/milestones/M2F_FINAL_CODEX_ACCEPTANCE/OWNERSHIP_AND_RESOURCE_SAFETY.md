# Ownership and Resource Safety

## Before-write baseline

The first complete read-only inventory was captured at `2026-12-16T17:02:09.185Z` before mutation-capable verification. It records container identities/status, volume and network inventories, all databases on the three DineFlow PostgreSQL containers, and protected table row-count/content fingerprints for `dineflow_ramanam`, `dineflow_dev`, `dineflow_test` and `dineflow_m1a_spike`.

Evidence: [checkpoint-before-inventory.json](evidence/checkpoint-before-inventory.json), [after-f05-inventory.json](evidence/after-f05-inventory.json), and the refreshed [final2-inventory.json](evidence/final2-inventory.json).

## F05 source guard

The guard in `engineering/spikes/m1a/apps/api-test/src/test-records.int.test.ts` requires `DATABASE_URL`, run ID, exact owned database name, and a separately supplied expected proof. The expected proof comes from the parent verification harness; it is not derived from the database marker. The integration guard validates the local M1A endpoint/database shape, connects, checks `current_database()` equals the claimed database, reads the resident marker and compares run/database/proof to the trusted current-run context using timing-safe comparison. The suite does not reach fixture/bootstrap/write bodies when validation fails.

The parent provisions a unique database and marker, retains the cleanup secret outside child evidence, and independently reads/validates the marker before dropping only its registered database. The permanent `harness-safety.test.mjs` suite ran 13/13; its nested F05 label is not an additional top-level test count.

## Independent guard probes

F05 run `20261216T172849Z-e02eb71f` used a run-owned M1A fixture. It exercised 20 negative variants:

- Missing `DATABASE_URL`; individually missing run ID, database claim and expected proof; blank identity/proof claims; malformed proof.
- Malformed/ambiguous URL, protected database name, remote host, wrong port and multi-segment path.
- Wrong database claim, incorrect expected proof, absent marker, wrong resident run/database, original foreign marker with no run/database claims, and fabricated resident proof despite matching claims.

Each negative exited nonzero, observed the expected guard, skipped all three integration tests before their bodies, and recorded zero writes. The observer used BEFORE STATEMENT triggers incrementing PostgreSQL sequences, whose `nextval` increments survive rollback. A rollback-smoke INSERT incremented the observer but left no test record. The positive control performed one INSERT and one DELETE; both were observed, all 3/3 integration tests passed, and no record remained. This validates the observer for the tested table operations; it is not a universal observation of every possible database side effect.

OWN-08 run `20261216T173553Z-909d97e2` independently redirected a test-only pool to a second run-owned database while environment claims named the first. The guard rejected the actual `current_database()` mismatch, skipped the suite before test bodies and observed zero writes on the redirected target. Both owned databases were cleaned.

Cleanup test: tampering with the run-owned marker caused cleanup authorization to reject and left the database present. Restoring the authorized marker permitted cleanup, after which the database was absent. No ownership proof or proof hash was written to evidence.

The full case matrix and JSON are in [f05-independent-ownership-probes-attempt5.json](evidence/f05-independent-ownership-probes-attempt5.json) and [f05-actual-connection-mismatch.json](evidence/f05-actual-connection-mismatch.json).

## Protected-resource comparison

The final read-only inventory was captured at `2026-12-16T19:50:16.046Z`, still at the evidence checkpoint. Comparison with the initial inventory produced:

- Database lists: identical, including pre-existing disposable databases.
- Protected table row counts and content fingerprints: identical.
- Volumes and networks: complete inventory strings identical.
- Container identities, images, ports and state: same four DineFlow container records; only the running-time text advanced from 12 to 15 hours for the three healthy PostgreSQL containers. The pre-existing local-proxy container remained exited.
- No run-owned F04 database, container or network remained.

See [inventory-comparison-final.json](evidence/inventory-comparison-final.json), the full status-normalized [inventory-full-comparison.json](evidence/inventory-full-comparison.json), and [final2-inventory.json](evidence/final2-inventory.json). No persistent database was migrated, reset, reseeded or dropped by the audit probes. Pre-existing verification databases were preserved.

The F04 independent probe manifest `20261216T194353Z-7480b5dc` records successful cleanup of two processes, its uniquely named Nginx container, network and run-owned database; `secretsRecorded` is false. Earlier failed probe attempts remain saved with their cleanup records; they were not erased.
