# Staff recovery for orders of unverified phones (CP03-F-01, D5-4)

**The problem.** An order sent by a never-verified phone cannot be accepted once another phone holds the table, or once its own access ended. Staff saw "use explicit device replacement", which does not help.

**What staff see now**, in the order inbox (`UnverifiedOrderNotice.tsx`):

| Server says | Notice |
|---|---|
| Accept refused | "…came from a phone that was never verified, so it cannot be accepted. Reject it first. Do not enter it in POS until this message says the order is closed." |
| Rejected or expired | "Nothing from it will be prepared or charged. If the guests still want it, you can now enter it in POS." |
| Accepted by a colleague | "…already with the kitchen. Do not enter it in POS." |
| Withdrawn | Nothing prepared or charged; POS is not suggested |

The notice follows the server's record of the order, not the answer to the button. A lost answer or an unreachable server therefore never suggests POS. **Refresh** now also refreshes the notice.

**Not changed:** who may accept, the CP04 rules, the 15-minute limit, the three closure guards. Nothing is accepted, rejected or cancelled automatically.

**Proof**
- Browser, six tests: waiter, manager and owner each reject and then enter the order once in POS: one kitchen task, 16,800 paise, the rejected order keeps reason and person. Also expiry while reading, a lost answer, five widths and keyboard.
- API, 14 checks: five situations, late rejection, roles, all three closure guards, rejection against acceptance in both orders, expiry while a rejection waits. The three race checks ran 20 times each.
- Component, seven tests.

**Limits.** The notice appears after staff press Accept, because the order data does not say whether a phone was ever verified; adding that would change the shared contract. It is kept only while the inbox is open; afterwards "All orders" shows the outcome. The card still shows the old reference and "Verify & accept" (kept until M3C, D5-8).

Screenshots: `evidence/green/gate/browser/legacy-first-order-*/`.
