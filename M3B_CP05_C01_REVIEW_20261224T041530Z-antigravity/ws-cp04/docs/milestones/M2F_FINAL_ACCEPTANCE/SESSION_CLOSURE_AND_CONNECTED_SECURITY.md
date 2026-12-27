# Session closure and connected security

Run `20261216T094946Z-0ab284ab` demonstrated the UNPAID_EXCEPTION active-request defect. SETTLED and NO_CHARGE branches check active service requests. The M2F integration file passed in the alternate run, including NO_CHARGE blocker and zero-after-checkout checks. The M2E file passed in that run, including the rejected-first-order zero-total regression.

An APPROVED guest socket received a private kitchen event before closure, then `guest.revoked` and a disconnect. Old guest session access returned 401. The next visit produced no events on that disconnected socket during the observation window. Observed payloads contained no token field.

The focused probe did not independently exercise every stale bootstrap, promotion, receipt and reconnect path or every cancellation, adjustment, payment recovery and table event audience. The M2B integration test was attempted in the host regression and timed out. Previously attributable M2B–M2E evidence supplies partial coverage.

The final policy run 20261216T105731Z-b7e8bfc0 confirmed Owner NO_CHARGE closure and mark-clean, and Waiter NO_CHARGE closure. The unpaid active-request defect remains. Historical settlement concurrent with the subsequent family's order preserved the occupied table and new visit state.
