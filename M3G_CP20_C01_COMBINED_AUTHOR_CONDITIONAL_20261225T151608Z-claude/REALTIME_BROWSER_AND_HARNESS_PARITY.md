# Real browser and load program

- The load program now uses the product's own `coalescedRefresh.ts` and the same query library, asks for the new views and repeats failed reads as the pages do.
- Real pages for cashier, manager, waiter and kitchen, with the browser's own network times, are prepared.
- **Comparison with a real browser: NOT_RUN. W2: NOT_RUN.** So the 10 s target is not proven for the corrected version.
- The browser test `billing-live.spec.ts` is written and was never run. It is not part of the patch.
