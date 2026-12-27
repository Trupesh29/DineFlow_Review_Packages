# Owner decisions recorded

Source: the owner's work order "M3D CP08–CP11 combined implementation and author verification authorization", received 2026-12-24.

| ID | Decision |
|---|---|
| OD-1 | D-08 approved as Option A: one database-wide BIGINT sequence `public.order_display_number_seq`, start 1, increment 1, no cycle, cache 1, never reset, gaps allowed |
| OD-2 | All 16 M3D requirements placed: CP08 M3-MIG-01, 02; CP09 M3-SYNC-06, 07, M3-FIN-01; CP10 M3-GST-01 to 06, M3-NOTE-01, 03, 04, 05; CP11 M3-GST-07 |
| D-09 | Approved: station-scoped sold-out control (CP11) |
| OD-4 | The M3C indentation incident is accepted; the historical package stays as it is |
| Run | CP08 to CP11 in sequence, each only after the previous one passes. No commit, staging, tag, push, deployment or real cutover. No independent acceptance by the author |
