# The change

Base `beb3b47`. **Not in the repository, not committed, not even in a copy.** The patch applies to the base without conflict: `candidate/candidate.patch`. Digest `6b06b7c9ff36189e9d67662d6ceb447c3bebec8b092a5ce3bd8462050768d780`, the same before and after the gate.

```
M 821e109a7a69 apps/api/package.json
A 7dba94aab1d6 apps/api/src/common/filters/http-exception.filter.test.ts
M eaaef81b2f4a apps/api/src/common/filters/http-exception.filter.ts
M 55067d049657 apps/api/src/database/prisma.service.ts
M a6560a0c3efe apps/api/src/modules/billing/billing.controller.ts
M 819ebf032306 apps/api/src/modules/billing/billing.service.ts
A 18de81485a93 apps/api/src/modules/billing/tests/bill-history.int.test.ts
A b8a45f0c5c25 apps/api/src/modules/orders/tests/visit-lock.int.test.ts
A 27f6de2561be apps/operations/src/features/cashier-billing/CashierBillingFeature.test.tsx
M 79d3dff50254 apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx
A 4fe397ce025f apps/operations/src/lib/coalescedRefresh.test.ts
A bea72cc53bc8 apps/operations/src/lib/coalescedRefresh.ts
M 6c59d2b6c3bf apps/operations/src/lib/realtime.ts
M 43830801bdb7 docs/blueprint/v0.2/API_CONTRACTS.md
M 4b3468ec6adb packages/api-client/src/client/api-client.ts
M a407ae0ebc90 packages/contracts/src/billing/index.ts
```

16 of the 17 approved paths. Missing: the browser test. Schema, migrations, lockfile, versions and pool size: unchanged.
