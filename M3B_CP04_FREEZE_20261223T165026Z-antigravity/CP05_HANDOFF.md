# M3B CP05 — Handoff (Requirements Carried Forward Only)

*(No CP05 design or implementation authorized by this freeze.)*

## Mandatory CP05 Obligations
1. **Legacy Route Removal (`CP03-F-01`, P2 release blocker):** Retire/disable `POST /guest/orders/initial` (`404`/`410`), migrate legacy test callers while preserving assertions, resolve outstanding legacy pending-order lifecycle safely, verify actual staff UI recovery, and confirm zero unverified-order stranding path remains.
2. **Test-Isolation Fix (`CP04-R-01`, P3):** Fix `m2c.int.test.ts:639-647` shared fixture price mutation (`+5000n` paise) and/or `release-pending-orders.int.test.ts:176` hardcoded `16800n` expectation while preserving meaningful financial assertions. Verify both suite execution orders and standalone execution, and demonstrate full relevant integration suite green before M3B freeze.
3. **`G06` Supersession Cleanup:** Copy `G06` into repository (do not edit `G03`) and replace older admission assertions per approved mapping.

## Starting Baseline for CP05 Planning
- Branch: `Trupesh2` | Commit: `d4c46dd31eadd984859d4cf5938c61ce4b09edf3` | Tree: `0fe43f00b7d94b92fa05879f87a01b89659bd9c2`
- Non-deployable until CP05 closes the release blocker and owner authorizes release/M3G verification.
