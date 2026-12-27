# Focused finding matrix

| Finding | Independent disposition | Evidence and source |
| --- | --- | --- |
| A01 | Corrected, independently verified | `BillingService.reopenBill` rejects reversed bills with 409. The M2F integration file passed in alternate order. Browser recovery reached the reversal and re-settlement controls. |
| A02 | Corrected, independently verified within scope | Run `20261216T094946Z-0ab284ab` returned 403 for Cashier NO_CHARGE, UNPAID_EXCEPTION and mark-clean, and 200 for Waiter NO_CHARGE. The integration file covered SETTLED denial. |
| A03 | API correction verified, closure and UI partial | The same run reversed and re-settled both previously paid closed and historical unpaid visits. Cashier was denied. A closed unpaid visit initially had a DRAFT bill without a revision and no usable historical UI action. See the closure report. |
| A04 | Failed | OPEN WATER survived successful unpaid closure and mark-clean. The concurrent request/closure race reproduced the same invariant failure in `races-20261216T093339Z-0bc91fb2`. |
| A05 | Independently passed within integration scope | M2E and M2F files passed in alternate order, including zero-total rejection and NO_CHARGE. The entire standard suite did not pass. |
| A06 | Corrected, independently verified | Same-bill SQL succeeded. Cross-bill and cross-restaurant SQL failed on the named composite FK. Duplicate item failed on its unique constraint. Runs `20261216T094946Z-0ab284ab` and `races-20261216T093339Z-0bc91fb2`. |
| A07 | Corrected, independently verified | Committed upgrade and supplemental two-boundary populated probe passed. See financial report for scope. |
| A08 | Corrected, independently verified | Dedicated reopen now dismisses outstanding BILL requests with `CHECKOUT_REOPENED` and preserves completed requests. M2F integration passed in alternate order. |
| A09 | Partial, material failure | Eleven race/rollback cases were observed successfully. Closure versus service request failed. Mandatory audit failure rolled cancellation and closure back. Receipt insertion/update and outbox failure rollback passed in the later targeted probes. Concurrent historical settlement and subsequent-family ordering passed in 20261216T105731Z-b7e8bfc0. |
| A10 | Partial | Connected approved guest received a private event, revocation and disconnect. Old session API returned 401. No subsequent-family events were observed. Every requested stale credential and event audience path was not exercised. |
| UI-CANCEL | Partial | Actual Waiter queued cancellation and Manager post-start cancellation ran in supplemental browser workflows. V05 synchronization remains open. |
| V01 | Partial | Native disabled DOM and server rejection passed. Supplemental browser checked a pointer click and inability to focus the disabled button at 320px. A full keyboard navigation test remains incomplete. |
| V02 | Partial | Immediate CLEANING and removal of the close control were observed. Controlled stale-response delivery was not independently confirmed. |
| V03 | Failed | clean-version-20261216T105508Z-1e950005 observed 409 twice with sent version 2 versus actual 3, including after refresh. responsive-20261216T104134Z-2c0b92c7 reproduced both failures at 390px. |
| V04 | Partial | Original seven PNG hashes match. Supplemental browser captured finalized, reopened, uncertain, failed, confirmed, method-corrected and reversal states. Historical controls and complete departure evidence remain incomplete. |
| V05 | Failed | Normal success still showed an actionable QUEUED line. A delayed stale response restored it and a duplicate POST returned 409. |
