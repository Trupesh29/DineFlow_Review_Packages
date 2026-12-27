# R04 Skydive 01 — Core Operations (50 Min Ceiling)

Audit this isolated DineFlow Ramanam demo at `http://127.0.0.1:8090`.

**Connectivity Gate (max 2 min):** Open `http://127.0.0.1:8090/` and check `http://127.0.0.1:8090/api/v1/health/ready`. If unreachable, stop immediately and report BLOCKED.

**Task (S1 on fresh Table T1):**
Use `http://127.0.0.1:8090/guest/table/tbl_-U-3ydQOOtr8gPvA` and `http://127.0.0.1:8090/ops/login` (supply credentials from owner handoff). Use separate browser profiles/contexts for Guest and Staff; if unavailable, report the limitation and do not fake cross-role concurrency.
1. Guest submits 1 order across 2 stations (`Plain Dosa` ₹130 + `Neer Mor / Butter Milk` ₹60; subtotal ₹190, 5% GST total ₹199.50).
2. Waiter approves guest and confirms order before kitchen.
3. Kitchen (`kitchen-dosa@ramanam.demo` and `kitchen@ramanam.demo`) starts and marks tasks ready.
4. Waiter explicitly serves ready items (ready is not served); Guest sends 1 service request.
5. Cashier checks out, finalizes, settles via 1 simulated method, and verifies receipt (paid is not available).
6. Waiter closes session (`CLEANING`), marks T1 `AVAILABLE`, and verifies old guest browser is denied. Observe Owner view if time.

**Rules:** Record each checkpoint immediately (ID, PASS/FAIL/PARTIAL/NOT TESTED, actual result, screenshot ref). One bounded retry for noncritical failures; flag P0/P1 and halt unsafe scenario. No code changes, real payments, or other environments. Reserve last 3 min for summary and list unfinished IDs.
