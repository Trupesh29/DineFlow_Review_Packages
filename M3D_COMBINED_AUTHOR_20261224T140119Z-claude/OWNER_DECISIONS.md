# Owner decisions

Source: the owner's work order for CP08 to CP11, 2026-12-24.

| ID | Decision |
|---|---|
| OD-1 | D-08 as Option A: one database-wide BIGINT sequence `public.order_display_number_seq`, start 1, increment 1, no cycle, cache 1, never reset, gaps allowed, no fallback |
| OD-2 | All 16 M3D requirements placed in CP08 to CP11 |
| D-09 | Approved: a cook may mark dishes of their own station sold out |
| OD-4 | The M3C indentation incident is accepted; the historical package stays as it is |
| Run | CP08 to CP11 one after another, each only after the one before passed. No commit, staging, tag, push, deployment, real cutover or independent acceptance |
