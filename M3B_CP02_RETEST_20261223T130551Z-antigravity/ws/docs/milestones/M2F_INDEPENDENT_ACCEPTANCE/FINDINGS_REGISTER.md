# Findings register

| ID | Classification | Evidence and disposition |
| --- | --- | --- |
| A01 | P1 confirmed | Reversed settlement can reopen ordering. The passing integration test asserts DRAFT and OPEN after reversal. Restrict reopen and add a regression that rejects PAYMENT_REVERSED while allowing re-settlement. |
| A02 | P1 confirmed | Cashier closed an empty visit. Probe 20261216T061032Z-4310283c returned 200 and persisted CLOSED / NO_CHARGE / CLEANING. Remove sessions:close from Cashier and test settled and no-charge denial. |
| A03 | Policy reconciliation | Closed settlement checks historical permission. State machine permits reversed closed settlement. Owner clarification is needed on whether this extends G05-REQ-09. |
| A04 | Source concern | Unpaid closure does not check uncertainty or active work in the shown branch. Exercise both against real API before acceptance. |
| A05 | Partial pass | Fully adjusted no-charge closure passed integration. Empty visit closure passed the focused probe. Zero after checkout and guest rejection path remain unverified. |
| A06 | P1 confirmed at SQL boundary | Probe 20261216T061637Z-f4604219 inserted a cross-bill adjustment. API item lookup scopes the bill. Bind item and bill in a composite FK with a new migration and add a rejecting SQL test. Duplicate correction concurrency remains unverified. |
| A07 | Verification gap | Fresh migration and old upgrade passed. Dedicated populated M2E upgrade remains unverified. |
| A08 | Policy reconciliation | Reopen completes outstanding BILL requests in the same transaction. Confirm whether a new request should remain open after reopening. |
| A09 | Partial | Session and bill locking inspected. Deterministic competing action and rollback probes remain unverified. |
| A10 | Partial | Bootstrap rejection after closure tested. Full connected guest revocation and subsequent family isolation remain unverified. |
| V01 | Source and partial runtime | Blocked action is disabled in source. API blocked start returned 409 in integration. DOM and PREPARING checks remain unverified. |
| V02 | Partial | Stale closure display observed in screenshot. Query invalidation is asynchronous. Controlled response ordering remains unverified. |
| V03 | Partial | Stale counts in supplied screenshot. Independent mobile capture converged to 8 available and 0 cleaning. Delayed response checks remain unverified. |
| V04 | Evidence gap | Captures show final totals. Intermediate recovery screenshots and complete mobile workflows remain outstanding. |

## Additional material UI gap

The operations source has no call to the cancelOrderItem client method. The API and typed client exist. Add role-aware controls for queued and post-start cancellation with reason entry, then exercise them in browser tests. This is an implementation gap for the requested staff workflow.

## A01 reproduction

Run the existing M2F integration scenario F-AT-04..10 on an owned disposable database. It finalizes and settles, reverses as Manager, then calls reopen with the new version. The test asserts DRAFT and OPEN. G05 requires the reversed obligation to remain payable without restoring ordering. The same test supersedes the prior revision and proceeds to waiver. Change the state guard and add a negative test before accepting.

## A02 reproduction

Run probes/probe-cashier-close.mjs with authorized local Docker access. A Waiter opens an empty Ramanam visit. Cashier posts a confirmed NO_CHARGE close. The probe reads the persisted session and table and cleans its owned database. Expect HTTP 403 under the permission matrix. Actual HTTP 200 was observed.

## A06 reproduction

Run probes/probe-cross-bill-adjustment.mjs with authorized local Docker access. Two Ramanam POS visits supply different bills and items. The SQL insert pairs the first bill with the second item. One mismatched row was accepted. The API rejects mismatched item lookup by design. The database constraint is the affected boundary.
