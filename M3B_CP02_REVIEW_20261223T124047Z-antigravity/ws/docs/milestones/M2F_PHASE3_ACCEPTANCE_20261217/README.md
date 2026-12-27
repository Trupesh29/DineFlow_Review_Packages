# M2F Phase 3 — Independent Final Acceptance

**Verdict: M2F CONDITIONAL — SPECIFIC DEFECTS OR ESSENTIAL VERIFICATION GAPS REMAIN.**

This audit tested application commit `d76dc461f0fe04b995425c45e79cfb48706b9bdd` on `feat/m2f-exceptions-closure`. It did not modify application, test, migration, or committed verification-harness source. Audit-only probes and their runners are isolated in `probes/`; all disposable databases were created with the repository ownership proof and removed by `ResourceRegistry` cleanup.

## Material result

The staff Socket.IO authentication/revocation interleaving is reproducible. After `validateSessionToken` had returned an authenticated context but before the gateway stored identity or joined rooms, a real staff-session revocation committed. The live-socket revocation scan matched zero sockets. Releasing the handshake then joined the revoked Manager to its protected role room, and the socket received a private `bill.finalized` invalidation. The unaffected Waiter received the same event as a positive control. See [the captured result](evidence/realtime-auth-race/20261217T051156Z-6484f1de/race-result.json).

Targeted F01/F02 integration, live M2D queued-delivery integration, fresh build, and the committed Ramanam M2F browser workflow passed. F01/F02 state and event assertions remain narrower than the acceptance matrix. The A10 browser scenario does not exercise browser back/forward or reconnect and does not inspect private query-cache contents. Broader regression was stopped after the demonstrated security defect, as the acceptance instructions require.

## Evidence map

- [Final report](FINAL_ACCEPTANCE_REPORT.md)
- [Findings and dispositions](FINDINGS_CLOSURE_MATRIX.md)
- [Source attribution](SOURCE_ATTRIBUTION.md)
- [Transaction, realtime, and privacy details](TRANSACTION_REALTIME_PRIVACY.md)
- [Command ledger](COMMAND_LEDGER.md)
- [Resource and cleanup proof](RESOURCE_SAFETY.md)
- [Machine-readable findings](findings.json)
- [Responsive screenshots](screenshots/README.md)

Raw run logs, manifests, inventories, audit probes, and comparison results are in `evidence/`. The browser run's manifest and Playwright summary are copied into `evidence/m2f-browser-run/`; screenshot copies are checksum-recorded in `evidence/m2f-browser-summary.json`.

## Preserved scope

F04 and F05 remain independently closed within their prior verified scope. The accepted conditional F03 deferral remains in place. No M2G work, freeze, tag, merge, push, or hosted CI was performed. Existing verified tags and the prior user-owned untracked files were left untouched.
