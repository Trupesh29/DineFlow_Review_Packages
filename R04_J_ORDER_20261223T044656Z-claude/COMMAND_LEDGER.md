# Command ledger

| Step | Action | Outcome |
|---|---|---|
| Preflight | `preflight.mjs snapshot before` | recorded |
| Red (browser) | `pnpm build`; `verify-guest.mjs red-08d8c29 edited` | first run failed on a container name mismatch in my copied tools; its result file, which held the disposable database password, was deleted; second run omitted staff acceptance; third reproduced 52000 |
| Red/green (API) | `int-one.mjs reconciliation.int.test.ts` | 6 failed, then 9/9 with idempotency |
| Red/green (guest) | vitest | 16 failed and 1 guard, then green; one test mock corrected (session after recovery) |
| Red/green (review) | vitest | recovery parity 1 failed; set-up window 4 failed; then 69/69. Two tests corrected to finish a held call |
| Red/green (staff) | vitest | 6 failed and 1 guard, then 13/13; one over-broad text match corrected |
| Suites | typecheck, lint, test, test:int, build | lint caught one unused constant, fixed in `469ebad` |
| Browser | `verify-guest.mjs green-469ebad-{order,staff,all}` | 30/30 and 21/21 |
| Latency | `diag-m2f.mjs --latency 100-400` x2 | 4/4 each |
| Gate | `pnpm verify:m2` | exit 0, PASS |
| Cleanup | restore `dist` from the R04-H backup; delete own runtime `secrets.json` | done |
| Reconcile | `preflight.mjs snapshot after`, `compare before after` | only the branch ref moved |
