# Financial Integrity Audit

## Supported positive-total flow

The final M2E browser run exercised a Ramanam dine-in scenario with three visits and settlement methods CASH, UPI_EXTERNAL and CARD_EXTERNAL. Its database proof reports 3 settled bills, 3 current revisions, 3 effective payments and 3 receipts. T1 financials were subtotal 71,000, CGST 1,775, SGST 1,775 and payable 74,550 minor units. Cash tender was 80,000 and change was 5,450. T2 UPI payable and payment were 17,850. T1 plus T2 collected was 92,400, correctly excluding cash tender/change from collected totals.

Source review found integer/BigInt minor-unit calculations, tax snapshots on the session, exact payable equality at settlement, positive settlement amount validation, and cash tender/change calculation. The test changes the catalog price after finalization and verifies the locked revision remains unchanged. The receipt snapshot and duplicate-settlement protections are exercised.

## Zero-value exception

The independent probe confirmed the finalization path does not reject a zero computed total. The service then reports the zero bill as settleable, while the settlement endpoint rejects the only possible amount because it must be positive. The resulting FINALIZED bill cannot be reopened, receive a zero payment, or close through M2E. This contradicts safe visit handling for a zero-value bill. A policy-approved no-charge path belongs in M2F; until then, M2E must prevent creating an unrecoverable finalized zero bill.

## Conclusion

Positive-value financial integrity passed in the exercised cash, UPI and card scenarios. Overall financial acceptance remains conditional on M2E-F01.
