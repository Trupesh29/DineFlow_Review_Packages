# Q01 — Sequence Integrity Release Obligation (Internal Exception Only)

- **Status:** Accepted for **internal NON-DEPLOYABLE M3D freeze only**. **Release-blocking obligation** under `CP03-F-03` real cutover and hosting `G06` (`G03` unchanged).
- **Known limitation:** `order-sequence-preflight.mjs` returns `READY` once `_prisma_migrations` marks `20261224130000_m3d_order_display_number` applied, even if `public.order_display_number_seq` were later dropped manually. Runtime catches `42P01` and fails closed with `503 ORDER_NUMBER_UNAVAILABLE` (availability risk, zero corruption).
- **Mandatory pre-release / cutover checks (separate owner authorization, stop-all-first):**
  1. Confirm `public.order_display_number_seq` exists with exact metadata (`BIGINT`, start/min `1`, inc `1`, `CACHE 1`, `NO CYCLE`, no unintended ownership/reset).
  2. Confirm `_prisma_migrations` checksums match all `11` migrations.
  3. Confirm least-privilege app role holds `USAGE` only (no unauthorized `setval`/DDL).
  4. Confirm backup/restore preserves sequence position & `is_called` without automatic reseed.
  5. Do NOT consume sequence values on protected DBs merely to probe.
