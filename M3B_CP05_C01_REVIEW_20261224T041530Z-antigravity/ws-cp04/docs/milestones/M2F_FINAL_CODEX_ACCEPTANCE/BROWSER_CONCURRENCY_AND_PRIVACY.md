# Browser Concurrency and Guest Privacy

## F04 / V03: delayed successful close

The original independent T1 reproduction `20261216T144804Z-f864f630` used a real settled visit and demonstrated the defect: after a valid stale-version 409 and user refresh/retry, Waiter A received an old successful close response after Waiter B had cleaned T1 and opened Family B. The UI regressed to CLEANING, cleared the new active session and temporarily showed zero occupied tables while the database and a fresh floor read remained OCCUPIED/version 5. That historical failure is preserved.

On the corrected candidate, committed M2F browser verification `20261216T180902Z-66df75a4` passed 2/2 tests, including the F04 two-workspace case. The independent focused probe `20261216T194353Z-7480b5dc` tested the shared successful-close reconciliation path more deterministically:

1. Waiter A's close request was sent through the real API. Playwright `route.fetch()` waited for the real server response after the transaction committed, then held that response before returning it to the page.
2. Waiter B cleaned and reused a separate table. For one case, the table was AVAILABLE/version 4 after old version 3. For the other, a new Family B session was OCCUPIED/version 5 and had a different session ID from the old close response.
3. Waiter A rendered the authoritative new state before the response was released. The probe released the real response, waited for the close mutation's invalidation GET to begin, and held that GET before checking the intermediate UI.
4. Both states, floor counts, selected table and status remained correct; no obsolete clean action or stale close banner appeared. The response was delivered and its callback processed; no arbitrary sleep was used. All held barriers are released in `finally`.

The candidate close handler has no cache-reconciliation branch based on `closureOutcome`; that value is displayed in feedback, while the table/version/session guard and entity update are shared for settled and NO_CHARGE responses. Thus the independent T4/T5 no-charge cases exercise the same client reconciliation behavior as the historical settled T1 defect. The focused result is in [f04-held-close-independent-final.log](evidence/f04-held-close-independent-final.log), with cleanup in [its manifest](evidence/f04-held-close-20261216T194353Z-7480b5dc/manifest.json).

The main M2F Ramanam browser test also exercises normal T1 close to CLEANING, immediate mark-clean to AVAILABLE and the subsequent flow. The source guards against a response whose table version is older than cache or whose session identity conflicts. Equal-version conflicting payloads, duplicated mutation responses, stale realtime-vs-floor orderings and delayed mark-clean under a changed selection were reviewed in source but not independently exercised; these remain broader TURN matrix gaps, not demonstrated defects.

## F03 / V05: queued cancellation and orders projection

The final committed E2E now clicks into the live floor, selects T2 and returns to T1 to trigger a real background `GET /api/v1/staff/orders*`. The route handler calls `route.fetch()`, signals that the real request exists, holds its response while the queued Masala Dosa line is cancelled, then releases that same response. The visible Cancel item count goes from two to one and remains one after the old response. The final Ramanam M2F E2E run passed this test. The earlier implementation ledger did not disclose the E2E fix; the actual commit chain is documented separately.

This closes the specified waiter-projection case. It does not by itself prove `kitchenTaskVersion` monotonicity across every Waiter, Kitchen, Manager/Cashier and guest projection, reconnect, or every 390px interaction.

## Guest authorization and client privacy

The passing M2F integration test exercises connected guest revocation, selected old-credential API denials, promotion rejection, reconnect denial and Family B isolation. The M2D integration file covers provisional isolation and queued event delivery after staff revocation; it passed 4/4 in alternate order. The default `pnpm test:int` run failed when the M2D queued-delivery test timed out waiting for `staff.revoked` at line 1032. The identical test passed in the alternate-order run, so event handling remains order-sensitive rather than accepted as reliably green.

Source review of `apps/guest/src/lib/realtime.ts` found that its `guest.revoked` handler invalidates guest session state and removes guest orders, service requests, bill and receipt query families. This is source support only: the audit did not establish via a real browser that cache/store/cart data disappears, that browser back/reload cannot reveal old details, or that private state remains cleared after reconnect. The broader stale bootstrap, receipt-route and all supported private mutation variants were not all run here.

## Responsive and interaction evidence

The M2F Ramanam run contains the real workflow and screenshots at [its original evidence folder](../../evidence/verification-runs/M2F_RAMANAM/20261216T180902Z-66df75a4/). It includes 390px cashier recovery and waiter turnover captures and a 320px kitchen assertion that the blocked `Start preparing` control is natively disabled. The committed scenario also checks queued cancellation, Manager post-start cancel, reversal/re-settlement, closure and mark-clean. The screenshots are implementation-run evidence, not independent screenshots from the focused probe.

The audit did not execute the complete requested keyboard/focus/overflow matrix or every critical action at 390px, nor a browser proof that the disabled-looking kitchen control cannot submit by keyboard while preserving public navigation. Responsive acceptance therefore remains partial. No visual redesign or optional polish blocker is raised.
