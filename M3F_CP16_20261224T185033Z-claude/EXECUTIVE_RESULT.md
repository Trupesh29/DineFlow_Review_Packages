# M3F CP16: live menu and recovery

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **CP14-F-01 is closed** (author verified). Seven menu actions that told nobody now store one event each, in the same transaction. Undone changes tell nobody.
- **Who hears:** waiter, manager, owner, the stations concerned, phones of open visits. Not cashiers, not other restaurants, not released phones. No event contains a price or a name.
- **On the screens:** phone and staff order show the old and new price by themselves. Staff and guests accept by hand; quantity and note stay; what was ordered keeps its price.
- **After a lost connection** all screens are right within twelve seconds, sooner than any asks by itself.
- **A phone at a table without a visit** now asks every 20 seconds and stops once there is one. Seeing the visit does not claim it.

Results: 11 new server checks and 10 accepted ones, three runs; 6 browser tests; units 78, 100, 135; harness 134.
