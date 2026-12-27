# M3E CP13: one order across tabs, and who may place one

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **Two tabs, one order.** Both tabs press Confirm at the same moment, 20 rounds a run, order alternating: 20 orders, 20 keys, 20 tasks, 20 audit and 20 outbox entries, bill 336000 paise. The same on plain HTTP over the network and on a secure origin.
- Ten double presses and ten lost answers a run, with both tabs repeating at once: never a second order.
- A tab that ends before sending or before the answer leaves one order, found again by the others.
- Without a durable record nothing is sent.
- **Server:** waiter, manager and owner may order; kitchen, cashier, guest, nobody and another restaurant may not, and leave no row anywhere. In checkout, paid and closed visits refuse. 18 checks, three runs.
- **Controls:** a build without the coordination makes two orders in the first round. Three broken server guards are caught.

The server's production code is unchanged. Only a test file and its registration were added.
