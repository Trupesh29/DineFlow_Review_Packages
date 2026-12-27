# M3D Owner Decision Record

- **D-08 approved:** Single native PostgreSQL sequence `public.order_display_number_seq` (`BIGINT`, `START WITH 1`, `INCREMENT BY 1`, `NO CYCLE`, `CACHE 1`), never reset, gaps allowed, `ORD-` minimum 6 digits formatted as string.
- **D-09 approved:** Station-scoped kitchen availability control (`M3-GST-07`).
- **Q01 internal exception accepted:** Post-migration preflight blind spot accepted for **internal non-deployable freeze only**; explicit release blocker under `CP03-F-03` / hosting `G06`.
- **Q02 / Q03 closure accepted:** Fresh independent `M3-MIG-02` (`14/14`) and financial invocation-order provenance verified prior to commit.
- **Evidence immutability incidents acknowledged (no historical files rewritten):**
  1. `M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md` (`bc7948f1...` → `6fd5ac07...`, 4 leading spaces on 9 lines; exact original recovered in memory).
  2. `M3D_COMBINED_INDEPENDENT_20261224T144924Z-antigravity/EXECUTIVE_RESULT.md` (`aac250dd...` → `fccd3056...`, 4 leading spaces on non-empty lines; exact original recovered in memory; `mtime` 9 min post-seal).
- **Single local commit authorized:** `04330d63f816b9db25a640db4afb5faef3447f8b` on `Trupesh2` with identity `Trupesh29` (no AI attribution/co-author trailers).
