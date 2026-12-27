# M2E Final Independent Closure Report

## Verdict

**M2E CONDITIONAL — Specific reproducible material acceptance blockers or essential verification gaps remain.**

### Sole material blocker — M2E-F01 guest BILL request can strand an empty session

I independently reproduced an end-to-end, production-reachable state transition on an isolated disposable Ramanam database (`20261215T105741Z-c56ccb9a`). An approved guest could submit `POST /guest/service-requests` with `{ "requestType": "BILL" }` on a zero-item, zero-total bill. The route returned **201 OPEN**, changed the dining session to **CLOSING** and set `checkoutStarted=true`. Cashier `POST /billing/sessions/:id/begin-checkout` then returned **409 `EMPTY_OR_ZERO_TOTAL_BILL`**. The guest cannot create another order after the session closes to new ordering; generic service-request completion/dismissal is blocked with `BILL_CHECKOUT_REQUIRED`. The exact database state and cleanup proof are in [zero-total-bill-probe.json](evidence/zero-total-bill-probe.json), SHA-256 `1A3C09F6848BE88C28A77827993ADD9AF4EED06843F3EBC27B5861DA223EB4F3`.

This does not invalidate the independently passing cashier protections: `beginCheckout` and `finalizeBill` reject empty/zero bills. It demonstrates that the BILL-request route performs the closing transition before those protections run. Thus the earlier M2E-F01 cashier-path correction remains verified in its scope, while overall M2E-F01 cannot be accepted as closed.

**Source location:** `apps/api/src/modules/service/service.service.ts`, `createGuestRequest` (starts at line 304; BILL request side effects begin around line 440); exposed through `apps/api/src/modules/service/guest-service.controller.ts` under `@GuestAuth('APPROVED')`. The BILL request is inserted before the session changes to `CLOSING`; there is no positive accepted-bill guard on this path. Cashier guards remain at `apps/api/src/modules/billing/billing.service.ts` around lines 511 and 734.

**Smallest correction:** while holding the existing transaction and `DiningSession` row lock, before inserting a BILL request or writing session/audit/outbox changes, require the current DRAFT bill to contain at least one accepted bill item and `totalMinor > 0`. Otherwise return 409 `EMPTY_OR_ZERO_TOTAL_BILL` without changing session state or creating a service request, audit row, or outbox event. Keep lock order consistent with order acceptance and checkout.

**Required regression:** run the real route sequence: open Ramanam table with no accepted items; submit first guest order; verify the guest separately; reject its pending order; request BILL as the still-approved guest. Assert 409 and no session/request/audit/outbox mutation. Then submit and accept a positive-value order, request BILL, and prove normal checkout and settlement still work.

No other new material blocker was established. M2E-F02, V02–V05, M2E-F03, M2E-G01/G02 and the prior M2E positive settlement path remain accepted within their demonstrated scope. Earlier M2E/M2D/M2C findings were not reopened.

## Scope and integrity

- Tested Ramanam, the only active dataset; no Saffron House dependency.
- No application source was modified during this independent review.
- Test and verification resources were run-owned disposables; cleanup and post-run inventory are recorded below.
- Historical evidence, migrations, verified tags, `Ramanam_Menu.pdf`, and existing R03 evidence were preserved.
- No `m2e-verified` tag, M2F work, remote push, or history rewrite was performed.
- The M2E runner records its run-specific verification output. The separate failed probe attempt and initial sandbox-denied harness test are disclosed in [regression results](REGRESSION_RESULTS.md), with successful corrected/authorized reruns distinguished from them.
