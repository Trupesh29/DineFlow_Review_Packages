# IR10 — Test Assertion & Author Failure Provenance

- **Diff audit of modified accepted tests:**
  - `apps/operations/src/features/waiter-pos/WaiterPosPanel.draftVisit.test.tsx`: added `await changesDone()` inside `settled()`, added `unitPriceMinor`/`pricingVersion` to mock quote response, updated `+` aria-label to `One more Plain Dosa`, and updated one table-switcher assertion to reflect approved `OD-E1`/`OD-E3` behavior (T5 dishes stay isolated while switching is permitted). Zero assertions weakened or removed.
  - `apps/operations/src/features/waiter-pos/WaiterPosPanel.lostAnswer.test.tsx`: added `unitPriceMinor`/`pricingVersion` to mock quote response and updated `+` aria-label to `One more Plain Dosa`. Zero assertions weakened or removed.
  - `scripts/verification/m3/m3b-registry.mjs`: registered the new M3E unit, integration, and E2E suites.
- **Author package cross-check (`M3E_COMBINED_AUTHOR_20261224T165922Z-claude`):**
  - `23/23` integration files, `286/286` passed, `0` failed, `0` notRun, `0` timeouts.
  - M3B gate: `557/557` passed, `31/31` requirements proven.
  - Static: `6/6` exit 0 (`build`, `typecheck`, `lint`, `lint-tests`, `test-code-not-built`, `lockfile`).
  - Cross-version: `30/30` passed (`M3D→M3E`, `M3C→M3E`, `M3E→M3D`).
