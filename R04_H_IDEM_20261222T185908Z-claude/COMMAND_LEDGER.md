# Command ledger (cycle 3)

| Step | Action | Outcome |
|---|---|---|
| Audit | source scan of transactions, locks, idempotency calls | 19 faulty lookups plus replacement |
| Preflight | `preflight.mjs snapshot before` | recorded |
| Red (API) | `int-one.mjs idempotency.int.test.ts` | runs 1-3 stopped on faults in my test (event model, key-order comparison, checkout step and version); run 4 is the reproduction |
| Edit | removed `issueProvisionalInternal`, then restored it: existing M2B tests use it | typecheck clean |
| Commit | `d33eb10` | integration 62/62, unit 34/34 |
| Red (retry) | `GuestOrderRetry.test.tsx` | 6 failed |
| Commit | `d29acec` | plus one server-contract integration test |
| Red (legacy) | `GuestLegacyCart.test.tsx` | 4 failed, 1 guard passed |
| Commit | `b88d2b4` | guest 49/49 |
| Review | diff review | 2 findings, failing tests, `08d8c29`, guest 51/51 |
| Focused | `pnpm test:int`, `pnpm build` | 63/63, exit 0 |
| Browser | `verify-guest.mjs`, two fresh runtimes | 26/26 |
| Latency | `diag-m2f.mjs --latency 100-400` x3 | 4/4 each |
| Gate | `pnpm verify:m2` | exit 0, PASS |
| Cleanup | restore `dist` from the R04-H backup; delete own runtime `secrets.json` | done |
| Reconcile | `preflight.mjs snapshot after`, `compare before after` | only the branch ref moved |
