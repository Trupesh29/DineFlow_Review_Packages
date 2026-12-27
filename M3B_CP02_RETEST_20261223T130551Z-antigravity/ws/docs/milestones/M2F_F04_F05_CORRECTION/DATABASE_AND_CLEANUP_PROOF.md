# Database & Resource Cleanup Proof

- **M2E (`20261216T162043Z-ccac12f4`):** `settled_bills: 3`, `current_revisions: 3`, `effective_payments: 3`, `receipts: 3`, `closed_sessions: 0`, `occupied_tables: 3`, `t1`: `74550` (`CASH` `80000`, change `5450`), `t2`: `17850` (`UPI_EXTERNAL`), `t3`: `CARD_EXTERNAL`, aggregate `₹1,102.50`.
- **M2F (`20261216T163340Z-e69c98d4`):** `settled_closed_sessions: 1`, `no_charge_closed_sessions: 2` (`T2` + `F04` `T4`), `unpaid_closed_sessions: 1` (`T3` `UNPAID_EXCEPTION`), `pre_prep_cancellations: 1`, `post_prep_waivers: 1`, `current_revisions: 2`, `reversed_receipts: 1`, `effective_receipts: 2`, `failed_payments: 1`, `reversed_payments: 1`, `effective_payments: 2`, `t1`: `8400`, `t2`: `0`, `t3`: `13650` (aggregate `₹220.50`).
- **Docker Containers (before & after):** `dineflow-postgres-dev` (`5434`, healthy), `dineflow-postgres-test` (`5435`, healthy), `dineflow-m1a-postgres` (`5433`, healthy), `dineflow-local-proxy` (exited 0).
- **Persistent `dineflow_m1a_spike.test_records` Fingerprint:**
  - Before: `4|dd1659c6e1c963fc14dab07cece5d829`
  - After: `4|dd1659c6e1c963fc14dab07cece5d829`
- **Screenshot SHA-256 (`20261216T163340Z-e69c98d4`):**
  - `m2f-cashier-recovery-390.png`: `76FFA2151F21C1C4CA3D342C26C8833959BA1A042A16F9A7372CDFBEBFBF8EE2`
  - `m2f-cashier-recovery-desktop.png`: `C0870E9A0CD9976F0D54056449DE42F36E6EF540F0C112EAD8BA227AA1AFC8A7`
  - `m2f-kitchen-blocked-desktop.png`: `9F8247A453DEA3C34986BF7B2A64652439EFC6258AA7688E63EE001EFBFE3FB8`
  - `m2f-manager-post-prep-cancel-desktop.png`: `63DD9C3989F9798E73655F838E424E53DDCDC24984D84988859E765F9ACE3F3B`
  - `m2f-waiter-cleaning-desktop.png`: `9DC629CC163539C6D370BFA19D83CD4263316894B342F808FF03AC7262C87DD5`
  - `m2f-waiter-queued-cancel-desktop.png`: `F3C00CD26D626C750DB5C66C27985B0EA4CC8572EF4638EC08CDC88F0C934CBD`
  - `m2f-waiter-turnover-390.png`: `F48E53C655CA765065AD6745B70BFF55BED2E580C9ED6CE7E7627D1957509660`
