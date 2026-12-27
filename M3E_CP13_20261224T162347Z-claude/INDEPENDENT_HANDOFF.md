# For the independent reviewer

- Base: `04330d63f816b9db25a640db4afb5faef3447f8b`, tree `8bf598e593f02a76f054bd277e939b2a3111d274`. Candidate: 9 modified, 10 added, 0 deleted, uncommitted, nothing staged.
- Fingerprint: `0100f9ff7a9a3f317573d3d3c56173c786745fd06804e78820ffd5a9166c7584`
- Method: SHA-256 over sorted "sha256Lf  path" lines joined by LF, no trailing newline. Raw and LF hashes of every file: `CANDIDATE_MANIFEST.json`. Full patch: `evidence/candidate.patch`.
- Keep this folder closed to editors and formatters. It is read-only.

Repeat the browser tests with `WEB_HOST=<an address of this computer that is not loopback>`; the test itself checks that the page is not secure and has no Web Locks. The control build is made by the one-line change in `evidence/mutants/coordination-bypass.diff`.

Counts per round come from PostgreSQL: orders, tasks, bill lines, keys, audit entries, outbox entries.

The label AUTHOR_VERIFIED means that the author ran it. No independent result is claimed.
