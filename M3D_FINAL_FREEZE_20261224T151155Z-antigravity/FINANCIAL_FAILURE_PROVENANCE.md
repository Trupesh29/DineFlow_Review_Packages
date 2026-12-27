# Q03 — Initial Financial Failure Provenance

- **First `financial.mjs` invocation (exit `1`):** Called directly before `3-scenario.mjs` had generated `T1.json`..`T8.json`.
- **Exact error:** `Error: ENOENT: no such file or directory, open 'F:\DineFlow-Review-Packages\M3D_COMBINED_INDEPENDENT_20261224T144924Z-antigravity\evidence\workflows\T1.json'`.
- **Root cause:** Pure invocation-order mistake on the post-run comparison helper. Zero tests, assertions, or DB connections occurred during that failed command.
- **Actual `3-scenario.mjs` T1–T8 run:** Executed **once**, exited `0` (`1m17s`), followed immediately by `financial.mjs` exiting `0` (`8/8 PASS`, `8/8` equal CP03 & CP04, `0` page errors, `0` HTTP 5xx).
- **Verified financial totals:** Effective payments **`256,726` paise**, **`9` receipts**, zero unsettled (`CASH 110,250`, `UPI 58,276`, `CARD 88,200`; gross `301,500`, adjustments `57,000`, net `244,500`, CGST `6,113`, SGST `6,113`; tender `125,000`, change `14,750`).
