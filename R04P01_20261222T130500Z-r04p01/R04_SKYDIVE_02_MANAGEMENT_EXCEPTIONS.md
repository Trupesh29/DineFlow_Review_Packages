# R04 Skydive 02 — Management & Exceptions (50 Min Ceiling)

Audit this isolated DineFlow Ramanam demo at `http://127.0.0.1:8090/ops/login` (supply credentials from owner handoff).

**Connectivity Gate (max 2 min):** Open `http://127.0.0.1:8090/ops/login` and verify `http://127.0.0.1:8090/api/v1/health/ready`. If unreachable, stop immediately and report BLOCKED.

**Prepared Cases (S2):**
1. **S2-C1 (T2 Manager Cancel/Waiver):** T2 has an active order (`Plain Dosa` ₹130 + `Neer Mor / Butter Milk` ₹60). Test Manager item cancellation and/or bill waiver/adjustment and verify totals update accurately.
2. **S2-C2 (T3 Historical Unpaid):** T3 was closed `UNPAID_EXCEPTION` and marked `AVAILABLE`. In Cashier, locate T3's finalized unpaid bill (₹63.00) and test historical unpaid settlement.
3. **S2-C3 (T4/T6 Station & Table Isolation):** Verify `kitchen-dosa@ramanam.demo` sees T4 (`Plain Dosa`) but NOT T6 (`Neer Mor / Butter Milk`), and `kitchen@ramanam.demo` sees T6 but NOT T4. Verify cross-station denial.
4. **S2-C4 (Owner Accuracy & Config):** In Owner workspace, verify 16 categories, 106 items (104 fixed, 2 MRP), 4 stations, 8 tables, 2 areas, 6 staff. Test refresh/reconnect and synthetic-only config edit if time.

**Rules:** Record each checkpoint immediately (ID, PASS/FAIL/PARTIAL/NOT TESTED, actual result, screenshot ref). Use separate browser profiles for multi-role checks. One bounded retry for noncritical failures; flag P0/P1 and halt unsafe scenario. Only synthetic data; no code changes. Reserve last 3 min for summary and list unfinished IDs.
