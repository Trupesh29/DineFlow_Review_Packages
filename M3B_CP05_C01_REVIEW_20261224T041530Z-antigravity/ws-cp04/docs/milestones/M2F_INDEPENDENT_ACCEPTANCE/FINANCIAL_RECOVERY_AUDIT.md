# Financial recovery

The passing M2F integration flow records uncertainty, resolves it as failed, confirms a later UPI payment, corrects its method, reverses it, reopens, waives a served line, finalizes and settles again. The browser run independently completed its committed flow.

Run 20261216T053646Z-e388a719 reported one adjustment, one superseded and one current revision, one failed, one reversed and one effective payment, one reversed and one effective receipt, one method correction and five resolved exceptions. The final total was 17850 paise. The ₹250 accepted subtotal less ₹80 coffee waiver yields ₹170, plus 425 paise each CGST and SGST.

The test at m2f.int.test.ts lines 395–418 explicitly asserts PAYMENT_REVERSED then DRAFT and OPEN. G05-REQ-05 forbids silently reopening ordering after reversal. The service at billing.service.ts lines 1847–1908 permits this transition. Restrict reopening to the approved DRAFT and FINALIZED cases and retain the reversed revision for re-settlement.

The runner's aggregate proof does not identify each exception row. A full independent row and snapshot inspection remains incomplete. Duplicate correction and failure injection remain unverified.
