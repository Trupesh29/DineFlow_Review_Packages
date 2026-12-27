# What changed and what depends on it

| File | Change | Used by |
|---|---|---|
| `billing/receipt-number.ts` | New: number and insert | `settleBill`, `resolveUncertainty` |
| `billing/billing.service.ts` | Both call it; the snapshot is made for the number really stored | Cashier, guest bill, receipts |
| `testing/race-harness.ts` | New, tests only, excluded from the build | CP15 to CP17 tests |
| `m2e.int.test.ts` | One stronger expectation | Gate |

The rule "one receipt for each payment" and all references stay in force and still fail loudly.
