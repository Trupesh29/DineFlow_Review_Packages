# M2G Correction Source Attribution

The accepted application/test commit is `6a4a8da890d3a818154bc6830bd54cfe97249bd4` on `feat/m2f-exceptions-closure`. The prior M2G candidate and the independent audit remain unchanged. The following scoped commits produced the accepted candidate:

| Commit | Scope |
|---|---|
| `48d2130dbeebda8806b05fd8855917d4e23c043d` | F02 reports/diagnostics/validation, F05 cleanup exit contract, F06 waiter cache and order-list cache headers, measured auth budgets, responsive actions, financial report correction and focused controls |
| `9dd719354ad068f3ad8416561786d8ef1cd1e3ad` | Bounded 120-second M2C Ramanam seed setup hook after a measured timeout; assertions and seed content unchanged |
| `72011f80a875199c16fc264110835c55311a7f53` | Bounded 60-second M1A ownership-probe setup hook; ownership assertions unchanged |
| `592b66a5f076b40906651c1d60c4592a1d8cdcc1` | Bounded Stage 4 API readiness waits to 90 seconds; readiness checks unchanged |
| `e34f19acdaff49527fa2d8edab5a522b64ed0063` | Scope the Rasam unblock assertion/action to the Rasam task card and assert enabled/disabled state |
| `6a4a8da890d3a818154bc6830bd54cfe97249bd4` | Give two M1A harness safety probes unique per-run IDs so they cannot collide with a preserved older disposable database |

The waiter correction removes an accepted order from the PENDING projection, updates its count coherently, retains ALL-query data, cancels stale order-list requests and performs authoritative refresh. The API order-list response adds `Cache-Control: no-store, no-cache, must-revalidate`. Mutation idempotency, versions, roles and business rules were not changed.

The report contract now requires a safe run-owned evidence directory, atomic observed reports and schema/completeness validation. Diagnostic listeners distinguish expected negative-control 401/offline events from actual browser errors and HTTP 5xx. The scenario runner and sibling M2G runners return failure when required evidence or owned cleanup fails. INV-09 is recorded after observed cleanup.

The auth, M2C, M1A and readiness timeout adjustments are bounded test budgets based on observed setup/runtime durations. No hashing cost, production rate limit, authorization assertion, seed fixture or test assertion was weakened.

The exact path inventory from candidate `3a434b0` to accepted source is in `source-diff-3a-to-accepted.txt`; the correction commit sequence is in `m2g-correction-commits.txt`. The complete M2G correction diff changes no historical migration SQL, Prisma schema, dependency or lockfile, Ramanam seed data, approved policy, payment flow, or M1/M2F business source. The final corrections modify test/harness behavior only where noted above. M2D/E/F browser workflows and both standard and alternate-order integrations passed on the accepted source SHA.
