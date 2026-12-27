# Command ledger (2026-12-22 to 2026-12-23 UTC/IST)

| Step | Command / action | Outcome |
|---|---|---|
| Preflight | `preflight.mjs snapshot before` | recorded |
| Red 1 | `vitest run GuestCartPrivacy` | 5 failed for the defect (after fixing two faults in the test helper) |
| Red 2 | same, promotion and late-answer tests | 4 failed |
| Commit | `30dd1fb` | guest tests 26/26, typecheck, lint |
| Red 3 | `vitest run GuestServiceRequests` | 7 failed |
| Edit script | first run aborted on a wrong call-site count before writing | rerun |
| Commit | `72869fe` | guest tests 36/36, typecheck, lint |
| Build | `pnpm build` | exit 0 |
| Old build | `git checkout 72d1af4 -- apps/guest/src`, `vite build --outDir <scratch>`, `git checkout HEAD -- apps/guest/src` | tree verified clean |
| Browser | `verify-guest.mjs` old and new builds, fresh runtime each | early runs had script faults (not results); final runs in `evidence/guest-*.json` |
| Latency | `diag-m2f.mjs --latency 100-400` x3 | 4/4 each |
| Gate launch 1 | `pnpm verify:m2` with 10 min timeout | stopped by me in M1 preflight; owned container and source copy removed |
| Gate | `pnpm verify:m2` | exit 0, PASS |
| Cleanup | restore `dist` from the R04-H backup; delete own runtime `secrets.json` | done |
| Reconcile | `preflight.mjs snapshot after`, `compare before after` | only the branch ref moved |
