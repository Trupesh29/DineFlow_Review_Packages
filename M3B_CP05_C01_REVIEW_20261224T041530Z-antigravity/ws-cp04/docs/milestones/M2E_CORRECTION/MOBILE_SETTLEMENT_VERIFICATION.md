# Mobile Settlement Verification (`M2E-G01`)

Executed live browser interactions at `390x844` mobile viewport in `tests/e2e/m2e-billing-settlement.spec.ts` (`verify:m2e:ramanam`):

1. **Mobile Cash Tender Validation (`T1` at `390x844`):**
   - Entered insufficient cash `500` -> `Review cash settlement` remained disabled.
   - Entered `800` -> live change `₹54.50` rendered, `Review cash settlement` became enabled (`m2e-cashier-cash-payment-390.png`).
2. **Complete Mobile External UPI Settlement (`T2` at `390x844`):**
   - Clicked `Back to queue` -> selected `Table T2 bill` -> `Begin checkout` -> `Finalize bill` -> `External UPI` -> filled `UPI-RAMANAM-2026` -> checked `I have verified full payment receipt` (`m2e-cashier-upi-payment-390.png`) -> `Record verified external payment` -> `Confirm & issue receipt` -> verified `₹924.00` collected!
3. **Seven-Viewport Overflow Check (`320`, `390`, `768`, `779`, `1024`, `1440`, `1920`):**
   - Zero document-level horizontal overflow (`scrollWidth <= clientWidth`) on both Guest and Cashier views.
