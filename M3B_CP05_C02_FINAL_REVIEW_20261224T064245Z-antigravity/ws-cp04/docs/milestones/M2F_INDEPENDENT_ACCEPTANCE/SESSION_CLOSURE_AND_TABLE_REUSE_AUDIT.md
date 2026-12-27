# Session closure and table reuse

The M2F browser run closed a settled visit and marked T1 clean. Integration covered fully adjusted no-charge closure and manager unpaid closure with historical settlement. The focused Cashier probe independently persisted CLOSED, NO_CHARGE and CLEANING on an empty Ramanam visit.

The closure service checks pending orders and active kitchen tasks for settled and no-charge outcomes. The unpaid branch lacks the same check and does not explicitly reject PAYMENT_UNCERTAIN. This source concern needs a targeted API test before acceptance. The settled branch does not check open service requests, despite the state machine requiring no active requests.

The integration test checks bootstrap rejection after unpaid closure. Its socket smoke check connects a staff socket and disconnects it. Full family B isolation, concurrent activation and closure, and confirmed guest socket revocation are not independently established.
