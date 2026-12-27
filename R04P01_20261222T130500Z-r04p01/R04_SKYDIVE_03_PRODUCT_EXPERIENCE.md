# R04 Skydive 03 — Product Experience (40 Min Ceiling)

Inspect this isolated DineFlow Ramanam demo at `http://127.0.0.1:8090` (supply staff credentials from owner handoff).

**Connectivity Gate (max 2 min):** Open `http://127.0.0.1:8090/` and verify `http://127.0.0.1:8090/api/v1/health/ready`. If unreachable, stop immediately and report BLOCKED.

**Screens & Viewports (S3, Read-Only Preferred):**
1. **Public Site (`/`):** Mobile (`390x844`) and Desktop (`1440x900`).
2. **Guest Menu (`/guest/table/tbl_CrD5wNwB7HDpfWQx`, fresh T5):** Mobile (`390x844`) and Tablet (`768x1024`) — browse categories, open dish detail/cart drawer without modifying S1/S2 tables.
3. **Waiter (`/ops/waiter`):** Mobile (`390x844`) and Tablet (`768x1024`).
4. **Kitchen (`/ops/kitchen`):** Desktop (`1440x900`).
5. **Cashier (`/ops/cashier`) & Owner/Manager (`/ops/owner`):** Desktop (`1440x900`) and Tablet (`768x1024`).

**Checks:** Navigation clarity, horizontal overflow, keyboard focus visibility, loading/error/empty-state feedback, touch-target sizing, and `--df-*` visual consistency.

**Rules:** Record each concrete issue immediately (screen, role/viewport, severity P0–P3, actual observation, screenshot ref). PASS requires direct observation. One bounded retry for noncritical failures; flag P0/P1 immediately. No redesign, no code changes, no dependence on S1/S2 mutations. Reserve last 3 min for summary and list untested screens.
