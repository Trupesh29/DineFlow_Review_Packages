# M3D Implementation Blueprint (Proposed Only — NO Implementation Authorized)

1. **M3D CP08 — Sequence Migration & Prisma 7.10.1 Drift Gate (`R1`):**
   - First step (STOP condition): test `CREATE SEQUENCE "public"."order_display_number_seq" ...` against Prisma `7.10.1` `migrate status` & `migrate diff` on a disposable DB.
   - Add single LF-pinned additive migration file (`11` total migrations).
   - Verify `M3-MIG-01` (historical migrations/rows untouched) and `M3-MIG-02` (M3C app still works on new schema).
2. **M3D CP09 — Allocator Retirement, Guest/POS Integration & `M3-SYNC-06` Lock Fix (`R1`):**
   - Replace `order-number.ts` body with `nextval('order_display_number_seq')::text` + `padStart(6, '0')` (no fallback; keep `503 ORDER_NUMBER_UNAVAILABLE`).
   - Optionally include `M3-SYNC-06` (`FOR NO KEY UPDATE` in `menu-quotation.service.ts:110`) if approved under `OD-2`.
   - Update `claim-transition-preflight` migration count expectation (`10` → `11`) when cutover is ready.
   - Re-prove `M3-FIN-01` financial baseline (`256,726` paise, `9` receipts).
3. **M3D CP10 — Guest Workflow & Notes Completion (`R2`, if approved under `OD-2`):**
   - Complete `M3-GST-04`, `M3-GST-05` (show guest's own notes), `M3-NOTE-01` (control/bidi normalization), `M3-NOTE-05` (*"request, not an allergy guarantee"* notice).
   - Verify `M3-GST-01/02/03/06` and `M3-NOTE-03/04`.
4. **M3D CP11 — Kitchen Station-Scoped Sold-Out Control (`R2`, ONLY if owner approves D-09):**
   - Implement `M3-GST-07` (`F-NEW-09`) UI using existing station-scoped backend API; keep manual menu availability policy intact.

All checkpoints require separate owner authorization before Claude begins. One combined independent acceptance and one final owner-authorized local commit (identity `Trupesh29`, no AI trailers).
