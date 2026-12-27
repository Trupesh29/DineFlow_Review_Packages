# DineFlow M3C — Internal Non-Deployable Freeze Record

- **Frozen Date (UTC):** `2026-12-24T11:21:36Z`
- **Classification:** INTERNAL, **NON-DEPLOYABLE** checkpoint
- **Branch:** `Trupesh2` | **Commit:** `b2ae0314c6664f8f3e7477eff3b6667d18cf37f0` | **Tree:** `876fdd2b05fab4673f8c2ec063136ce2e61478e1` | **Parent:** `ca2027e5718f7b664b32426f5fcdae943bf48c8e`
- **Exact Candidate Fingerprint:** `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c`
  - Prior CP06 fingerprint: `5197153642230535d848379a069cd644f37e4de2b00154b47f31163e1c593cda`
  - Prior CP07 fingerprint: `58abe7c68d705419af661c24fe3941f3f2d9f1e112399e71ff2ab98d5b0adaf2`
  - G06 documentation delta: lines `42` and `47` of `docs/decisions/G06_DIRECT_CLAIM.md` only; all `28` prior CP07 files byte-identical; zero code/test/script/config consumers.

## Evidence Classification (Kept Strictly Separate)
- **`FRESH_INDEPENDENT`:** Isolated scratch build (`6/6` workspaces), final green integration results (`145/145` across 6 files: `18` retired admission, `20` legacy first order, `28` guest claim, `10` realtime auth revocation, `53` release pending orders, `16` guest revoked sync — NOT a single uninterrupted green run; initial `int-r1` had 6 × 5000ms timeouts at `0.96 GiB` free RAM and is preserved verbatim), `5/5` CP07 mutation controls noticed, `4/4` real-browser E2E scenarios (`@sync`, `@snapshot`, `@visits`, `@stale`), G06 2-line delta check, and before/after 95-table read-only DB fingerprints.
- **`AUTHOR_VERIFIED`:** `32` CP07 conditions, `24` CP06 conditions, `233/233` integration, `214/214` unit tests (`58` API, `92` guest, `64` ops), `377/377` gate checks, `31/31` requirements, `6/6` CP07 mutants, T1–T8 financial baseline (`256,726` paise, `9` receipts), M2 browser `9/9`.

## Inherited Obligations Carried Forward Unchanged
- **M3D:** `D-08` dedicated sequence order numbering (`ORD-000123`), `M3-MIG-01`.
- **M3E:** `R04I-C-04` visit-scoped POS carts.
- **M3F:** `R04F-A13` logout polish, `F-NEW-08` receipt numbering, `C06-F-06` floor label (`"Not yet verified"` → `"No phone yet"`).
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04` full M1/M2 gates, load/response-time & low-RAM checks, physical phone/QR/LAN (`M3-PH12`), `D-C02` historical reconciliation retirement reassessment, `C06-F-03` ignored accept fields reassessment.
- **M4:** `G05-REQ-11`.
- **CP03-F-03:** Real database cutover (separate owner authorization, stop-all-first).
- **Financial baseline preserved:** gross `301500`, adjustments `57000`, net `244500`, CGST `6113`, SGST `6113`, payable/paid `256726` paise, `9` receipts, zero unsettled liability; cash tender `125000` / change `14750`.
- **Open gates preserved:** distinct hosting gate G06 in `DECISIONS.md` and G03 remain open.
