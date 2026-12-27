# M2F Phase 3 — Final Independent Acceptance Report

## Verdict

**M2F CONDITIONAL — SPECIFIC DEFECTS OR ESSENTIAL VERIFICATION GAPS REMAIN.**

## Candidate and scope

- Branch: `feat/m2f-exceptions-closure`
- Tested source SHA: `d76dc461f0fe04b995425c45e79cfb48706b9bdd`
- Prior independent source checkpoint: `8dd3d9f237680d616bf07681e9dcc2dda494a7e2`
- Prior independent acceptance package: `docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/`
- Independent evidence package: `docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217/`
- Application/test/migration/harness edits by this audit: none

The candidate history, abbreviated commit references, and changed paths were reconciled against Git. Reported `47c4db5` resolves to `47c4db5deb920b61cb87afa70256452e203b927c` (A10 locator correction). The earlier `task-3566` reference resolves to the actual `55af4524801f701eb997072fd955bccd89225ce4` E2E trigger correction. The full intervening source/test changes are listed in [source attribution](SOURCE_ATTRIBUTION.md).

## Blocking result: revocation during staff handshake

On the exact candidate SHA, an audit-only barrier paused a real Socket.IO staff handshake after `AuthService.validateSessionToken` had returned a valid Manager context and before `RealtimeGateway.handleConnection` wrote `client.data` or joined protected rooms. `AuthService.revokeUserSessions` then committed revocation in PostgreSQL. The live revocation scan returned zero matches because socket identity was still empty. After releasing the barrier, the gateway emitted `df:ready`, assigned the revoked Manager identity, and joined `restaurant:<id>:role:MANAGER`. The socket remained connected and received a private `bill.finalized` invalidation; an unaffected Waiter received the positive control.

Reproduction: `apps/api/src/modules/auth/auth.service.ts:240` revokes database sessions and scans live sockets; `apps/api/src/realtime/realtime.gateway.ts:82` awaits authentication and only assigns identity/joins rooms at lines 111–112; `apps/api/src/realtime/realtime-revocation.service.ts:23–57` discovers revocable sockets by the identity fields that are not present at the barrier. Exact values and ordering are recorded in [race-result.json](evidence/realtime-auth-race/20261217T051156Z-6484f1de/race-result.json), with the one-test probe log and cleanup manifest beside it.

This is a material authorization leak: private staff room access is established after the database session has already been revoked. M2F cannot be accepted until in-flight handshakes are coordinated with revocation and a deterministic regression proves that a revoked handshake cannot join or receive private delivery.

## Other acceptance dispositions

- **F01 — PARTIAL.** The committed test now forces request-first and closure-first PostgreSQL row-lock orderings. The selected committed case passed. OPEN and ACKNOWLEDGED request blockers work. The acceptance still lacks complete before/after scoped rows and private-delivery assertions for rejected operations and both race orders.
- **F02 — PARTIAL.** The real PostgreSQL trigger fires after payable revision insertion, the HTTP close fails, the trigger is removed in `finally`, the compared snapshot is equal, and retry succeeds. The snapshot is a mix of selected scalar fields and counts, not complete lifecycle/financial/audit/outbox rows. No positive-control event proves the listener was capable of observing a rollback leak.
- **A10 — PARTIAL.** The current browser run passes live closure revocation, cart clearing, active-access UI clearing, reload, old REST denial, and Family B activation. The committed test title overstates its actions: it does not navigate back/forward, force reconnect, or inspect private query-cache contents and historical UI restoration.
- **F03 — conditional deferral preserved.** The previously accepted held-GET waiter projection remains unchanged. Broader projection/version coverage stays deferred as recorded earlier; no regression was demonstrated here.
- **F04 — independently closed within prior scope.** The relevant waiter reconciliation source is unchanged. The current committed browser run also passes the two-workspace F04 workflow.
- **F05 — independently closed within prior scope.** The ownership guard and `harness-lib.mjs` are unchanged; current targeted databases used their ownership proof and cleanup successfully.
- **Cross-role/responsive and financial workflow — PASS for executed scope.** The committed Ramanam browser verifier passed all 3 tests, including 320px kitchen blocked-control disabled/focus/overflow assertions and 390px recovery/turnover. Persisted effective collection was 22,050 paise (₹220.50), with two effective payments/receipts; failed/reversed history and the extra real NO_CHARGE/cancellation test actions matched the runner's expectations.

## Regression boundary

`pnpm build`, the targeted committed F01/F02 integration, the targeted M2D live revocation/queued-delivery integration, and `pnpm verify:m2f:ramanam` passed. The complete M1, standard and alternate integration, unit/typecheck/lint, M2D/M2E/upgraded-database suites were not run on this candidate after RT-01 was reproduced. Prior green claims on earlier candidates are not substituted for these current-run results. Detailed results are in [COMMAND_LEDGER.md](COMMAND_LEDGER.md).

## Data safety and next action

All run-owned disposable databases were deleted. Before/after read-only inventories show identical database lists, protected table fingerprints, container identities/state/ports, volumes, networks, and listening ports/processes. No persistent database was changed and no historical evidence was overwritten. See [RESOURCE_SAFETY.md](RESOURCE_SAFETY.md).

The next authorized work should address RT-01 and add the missing F01/F02 full-state/event and A10 history/reconnect assertions, then rerun the targeted gates and required regression on the immutable corrected candidate. This report does not authorize a freeze or M2G.
