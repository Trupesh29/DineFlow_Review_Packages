# Command ledger, resumed review

| Operation | Command or equivalent | Numeric exit | Result |
|---|---|---:|---|
| Ordinary Docker readiness | docker info; docker ps | 0 | Engine 29.10.2; three protected PostgreSQL containers healthy. Sandboxed Docker attempt had exit 1 permission denied; ordinary environment succeeded. |
| Read-only protected baseline | node preflight.mjs snapshot before-resume-20261223T042556Z | 0 | Four protected and 12 other databases; ten tags; 1118 untracked; 120 historical files without mismatch; 176 dist files |
| Owned fixture 1 startup | node tools/runtime.mjs up | 0 | Disposable database dineflow_verify_r04i_0425; non-superuser role; loopback ports |
| Stale-build browser probes | node tools/edited-retry.mjs, three diagnostic attempts | 1, 1, 1 | First locator mismatch; subsequent 409 with same key. Invalid for candidate because dist was frozen M2 build. Logs and results retained. |
| Owned fixture 1 cleanup | node tools/runtime.mjs down | 0 | Label and PID checks; no residual resource |
| First comparison | node preflight.mjs snapshot after-oldbuild; compare before-resume-20261223T042556Z after-oldbuild | 0, 0 | All comparison fields empty |
| Prior output backup | Copy-Item six dist directories; hash check against baseline | 0 | 176 files hash validated before restore |
| Exact candidate build | pnpm build | 0 | API, Guest, Operations and packages built; original log candidate-build.log |
| Owned fixture 2 startup | node tools/runtime2.mjs up | 0 | Fresh disposable database dineflow_verify_r04i_0435; same expected seed counts; non-superuser; loopback |
| Decisive browser/API/SQL probe | node tools/edited-retry-candidate.mjs | 0 | duplicateOrderConfirmed=true; distinct third order, four billed Dosas, subtotal 52000 paise. Exit 0 is probe completion, acceptance FAIL. |
| Owned fixture 2 cleanup | node tools/runtime2.mjs down | 0 | Label and PID checks; no residual resource |
| Restore validation attempt | PowerShell backup verification | 1 | PowerShell collection-count expression error before any deletion; corrected in next command |
| Original dist restoration | PowerShell hash-validate backup, Remove-Item exact allowlisted dist targets, Copy-Item backup | 0 | Six ignored directories restored |
| Final comparison | node preflight.mjs snapshot after-resume; compare before-resume-20261223T042556Z after-resume | 0, 0 | All protected and workspace comparison fields empty |
| Ephemeral secrets cleanup | Remove-Item two closed-fixture secrets.json files | 0 | No active state; closed markers present |
| Fresh official pnpm verify:m2 | Not launched | N/A | Material financial defect already confirmed; no acceptance value from full gate |

The report package is owner/SYSTEM/Administrators restricted. No persistent database was mutated. The only database writes were in uniquely labelled disposable fixtures, both cleaned under the harness contract. No automatic official-gate retry, tag, push, deployment, or source edit occurred.
