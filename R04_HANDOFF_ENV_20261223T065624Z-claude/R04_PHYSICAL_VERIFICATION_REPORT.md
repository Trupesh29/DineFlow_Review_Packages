# R04 Physical Verification Report

- **Accepted Candidate:** `469ebadd5271a622ea0c83f8c7517f015b1380f7` (branch `fix/r04-h-correction`, tree `284ee972d84b48176e9d109fd016647cebba7f14`)
- **Test Date:** 23 December 2026
- **Environment:** `dineflow-r04env-pg-0656` / `dineflow_verify_r04env_0656`, LAN HTTPS `https://10.214.128.35:8463` (phone hotspot)

## Evidence Matrix
1. **Guest QR Access & Initial Block (`T3`):** Owner-attested. Phone scanned permanent `T3` QR over LAN HTTPS; ordering blocked while table inactive.
2. **Activation, Order & Auto-Promotion:** **DB-corroborated** (`fb7c14db-72fd-4cef-97da-31d0118adc24`, `ORD-080050-250`, `Plain Dosa` × 1, `guest.credential.promoted` at `08:01:20.741Z`).
3. **Service Request (`WATER`):** **DB-corroborated** (`a4879c58-11bf-4d50-bc42-ec0e60f0cdf1`, `COMPLETED` at `08:02:10.318Z`).
4. **Dosa Kitchen Prep & Explicit Serving:** **DB-corroborated** (`97eceaa0-5572-4bf5-a583-8028fb608ac5`, `Dosa` station, `READY`, `served_at: 2026-12-23T08:05:14.471Z`).
5. **Bill Request & Checkout:** **DB-corroborated + Screenshot-observed (ChatGPT)** (`75abcf07-f289-4948-a979-5d3c9643d927` `BILL` `COMPLETED` at `08:07:22.902Z`; `bill.finalized` at `08:08:08.769Z`; subtotal ₹130.00, CGST ₹3.25, SGST ₹3.25, total ₹136.50).
6. **Cash Settlement & Receipt:** **DB-corroborated + Screenshot-observed (ChatGPT)** (`eb889a75-3133-4a76-9985-ec3abe9f3b70`, `CASH`, `13650` minor, tender `15000`, change `1350`, receipt `RCP-20261223-9E154B`; global effective payments `2`, `54600` minor).
7. **Closure, Turnover & Old Guest Revocation:** **DB-corroborated (partial) + Owner-attested** (`session.closed` + `guest.revoked` `SESSION_CLOSED_SETTLED` at `08:12:31.443Z`; new `OPEN` session `7a41c2e7-ffaf-4ae3-ae6e-8648f90c45a2` at `08:14:34.176Z` with `0` orders and `0` guest credentials, proving intermediate `CLEANING` → `AVAILABLE` transition).
8. **Lost-Response Recovery, Browser Close/Reopen, Residual Cart & Duplicate Settlement:** **NOT TESTED** on physical phone (separately verified in technical acceptance `469ebadd`: 2→3 orders / 26000→39000 paise).

## Limitations
- ChatGPT-shared screenshots are not stored on the local filesystem; local machine-readable DB corroboration is saved in [t3-db-corroboration.json](file:///F:/DineFlow-Review-Packages/R04_HANDOFF_ENV_20261223T065624Z-claude/evidence/physical-closeout/t3-db-corroboration.json).
- `T3` currently holds open zero-order session `7a41c2e7-ffaf-4ae3-ae6e-8648f90c45a2` (preserved as-is, not mutated).
