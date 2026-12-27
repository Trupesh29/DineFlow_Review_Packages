# M3C Combined Independent Acceptance — Risk & Scope Assessment

## Risk Classification
- **CP06 (Legacy route retirement + fifth-pathway closure):** `R1` — independently tested fresh (`retired-admission` 18/18, `legacy-first-order` 20/20, `guest-claim` 28/28, `release-pending-orders` 53/53).
- **CP07 (Outbox privacy projection + `guest.revoked` staff sync + cross-visit isolation):** `R1` — independently tested fresh (`guest-revoked-sync` 16/16, `realtime-auth-revocation` 10/10, `5/5` mutation controls noticed, real-browser `m3c/staff-sync` 3/3, `m3b/release-phone` `@stale` 1/1).
- **G06 wording corrections (`docs/decisions/G06_DIRECT_CLAIM.md` lines 42 & 47):** `R3` — verified exact 2-line diff and zero code/test/script/config consumers.

## Financial Impact Assessment
- Neither CP06 nor CP07 modifies `billing/`, `payments/`, `receipts/`, `order-number.ts`, or `menu-quotation.service.ts`.
- Retired routes (`410 GONE`) and fifth-pathway order rejection (`409 GUEST_CREDENTIAL_INVALID`) perform zero business/financial writes — freshly verified (`retired-admission` 18/18, `legacy-first-order` 20/20, `release-pending-orders` 53/53).
- Author T1–T8 financial baseline (`256,726` paise, `9` receipts, equal to CP03 & CP04) is audited and classified `AUTHOR_VERIFIED` — full T1–T8 rerun not required for this unchanged financial code path.

## Reuse & Freshness Justification
- **Freshly run independently (`FRESH_INDEPENDENT`):** All R1/R2 core API integration suites (`145/145`), all `5/5` CP07 mutation controls, `4/4` real-browser scenarios (`@sync`, `@snapshot`, `@visits`, `@stale`), G06 diff check, 32-package hash audit (`5,797/5,797`), candidate fingerprint check, and before/after 95-table read-only DB fingerprints.
- **Author evidence audited (`AUTHOR_VERIFIED`):** Full 233/233 integration run, unit tests (58 API, 92 guest, 64 ops), M3B gate (377/377, 31/31 reqs), T1–T8 (256,726 paise, 9 receipts), M2 browser specs (9/9), and red-first CP06/M3B baseline comparisons.

## Inherited Obligations (Explicitly Out of Scope for M3C)
- **M3D:** `D-08` dedicated order sequence, `ORD-000123`, `M3-MIG-01`.
- **M3E:** `R04I-C-04` visit-scoped POS carts.
- **M3F:** `R04F-A13` logout polish, `F-NEW-08` receipt numbering.
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full M1/M2 gates, load/response time, physical QR/phones (`M3-PH12`), and reassessment of `POST /guest/orders/initial/reconcile` (`D-C02`).
- **M4:** `G05-REQ-11`.
- **CP03-F-03:** Real database cutover (separate owner authorization, stop-all-first).
