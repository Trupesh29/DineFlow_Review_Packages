# Independent M2H command ledger

All commands ran locally in `F:\DineFlow` on `feat/m2f-exceptions-closure`. No source, migration, test, harness or policy file was edited. No commit, tag, push, deployment or hosted CI was performed.

| Action | Actual result | Evidence |
|---|---|---|
| Source and preflight inspection: `git rev-parse HEAD`, `git status`, candidate diff, tool/browser/disk/Docker checks | HEAD `f20c5e9`, docs-only descendant of candidate `b557f41`; tracked files clean; browser revision 1259 present; C/D/F free-space checks passed | `provenance-before.json`, `source-provenance.json`, `storage-before.json`, `preflight-supplemental.json` |
| Evidence and registry validation | 24/24 committed M2H index items match path/size/SHA-256; 52 registry requirements, 50 mandatory, all source IDs/test paths represented | `evidence-index-validation.json`, `requirements-registry-audit.json` |
| First committed `pnpm verify:m2` (default acceptance) | Exit **1**; parent `20261221T040944Z-45b516c0`; M1 Stage 5 failed after Docker Desktop restarted during proxied browser checks | `verify-m2-console.log`, `verify-m2-exit.txt`, parent/child manifests |
| Owner-approved exceptional cleanup of exactly three first-run databases | Exit **0**; resident markers matched run/database and baseline absence; random proof secret was lost in crashed process and was **not** revalidated; all three removed; protected baseline reconciled | `exceptional-cleanup.json`, `resource-reconciliation-after-exceptional-cleanup.json` |
| One authorized environmental recovery run of the committed `pnpm verify:m2` | Exit **1**; parent `20261221T042529Z-8e58b14d`; M1, both integration orders, master, responsive, M2D/E/F browser passed; isolated T1 observed one HTTP 504; T2–T8 not run | `verify-m2-recovery-console.log`, `verify-m2-recovery-exit.txt`, parent/child manifests, `STAGE_TIMINGS.md` |
| Independent fresh ledger recomputation from frozen lines and raw disposable-DB observations | Exit **0**; ₹2,567.26 payable/paid, nine effective payments and receipts, zero discrepancy; cash/UPI/card split and visit isolation match | `independent-financial-check.json` |
| Read-only populated-upgrade reuse validation | Exit **0**; untracked run manifest byte-identical to committed M2G snapshot; PASS, cleanup true, no relevant source diff | `reuse-validation.json` |
| Focused mobile reachability diagnostic in owned disposable environments | Five short diagnostic attempts; early probe failures were timing/assertion mistakes and preserved. Final run `20261221T044856Z-dd0f0657` returned PARTIAL: Waiter Requests keyboard opens at 320px; guest last category keyboard activates and filters nine cards at 320/390; at 390px explicit horizontal scroll is needed to show its full focused width. Each owned run cleanup true. | `targeted-mobile-reachability*.json`, `targeted-mobile-diagnostic-console.log` |
| Final independent protected-resource and schema reconciliation | Exit **0**; zero resource diffs; 89 protected tables, four database catalogs, 120 historical files, PDF, Docker images and eight tags unchanged | `resource-reconciliation.json`, `schema-reconciliation.json`, `supplemental-reconciliation.json` |

The first failure and all targeted diagnostic records remain intact. No result from a failed run is counted as a successful command.
