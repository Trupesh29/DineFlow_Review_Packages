# Operational exceptions

The fresh integration suite passed queued cancellation by Waiter, rejection of Waiter cancellation during preparation, manager cancellation during preparation, and blocked start rejection with HTTP 409. It also closed the fully adjusted visit and marked its table clean.

The API records explicit adjustments and recalculates the bill. The M2F browser run blocks and unblocks preparation. The blocked Start preparing button is disabled in KitchenWorkspace. Mark ready has the same guard. DOM assertions and PREPARING blocked direct calls remain unverified.

Source search found no use of cancelOrderItem in the operations UI. The typed client and endpoint exist. Waiter and manager cancellation need reachable controls with reasons and permission checks. Add browser tests for both states and roles.

Concurrency and rollback across cancellation and adjustment remain unverified.
