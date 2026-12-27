# M3D Migration & Sequence Review

- **Migration:** `apps/api/prisma/migrations/20261224130000_m3d_order_display_number/migration.sql` (1 statement, LF-pinned).
- **Verified metadata (`evidence/cp08-independent-probe.json`):** `public.order_display_number_seq`, `bigint`, `start_value=1`, `increment_by=1`, `min_value=1`, `cache_size=1`, `cycle=false`, `last_value=null` (unused).
- **Applied migrations:** `11` (`10` historical untouched).
- **Preflight refusal verified:** Planting `ORD-000005` caused `prisma migrate deploy` to exit `1` (`REFUSED: 1 order(s)`), leaving `_prisma_migrations` at `10`. After removing collision, deploy & repeat deploy exited `0`.
- **Prisma `7.10.1` status:** `up to date` (`exit 0`).
- **Known preflight note:** Post-migration manual sequence drop still returns `READY` from preflight (checks `_prisma_migrations` only); runtime fails closed with `503 ORDER_NUMBER_UNAVAILABLE` (`42P01`).
- **Hosting/G06 carry-forward:** Least-privilege `GRANT USAGE ON SEQUENCE` and backup/restore sequence position checks remain documented for hosting and `CP03-F-03` cutover.
