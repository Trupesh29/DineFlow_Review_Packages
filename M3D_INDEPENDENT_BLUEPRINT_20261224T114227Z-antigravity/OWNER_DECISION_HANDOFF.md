# M3D Owner Decision Handoff

No implementation is authorized by this review. Before starting **M3D CP08**, please decide:

1. **OD-1 (D-08 numbering architecture):**
   - **Recommended:** Approve **Option A** — single native PostgreSQL `BIGINT` sequence `"public"."order_display_number_seq"`, `START WITH 1`, `NO CYCLE`, `CACHE 1`, never reset, gaps allowed, `ORD-` + minimum 6 digits (`padStart(6, '0')` on string), with fail-closed preflight rejecting any pre-existing `^ORD-[0-9]{6,}$` row.
   - Alternative: Option B (per-restaurant sequences, requires runtime DDL) or Option C (per-restaurant counter row, adds blocking & deadlock risk requiring `M3-SYNC-06` fix first).
2. **OD-2 (Placement of remaining 12 of 16 M3D requirements):**
   - **Recommended:** Add `M3-SYNC-06` (`F-NEW-04` shared-dish deadlock fix) into **M3D CP09**; group `M3-GST-01..06` and `M3-NOTE-01,03,04,05` into **M3D CP10**.
3. **D-09 (Kitchen station-scoped sold-out control, `M3-GST-07`):**
   - Approve for **M3D CP11**, or explicitly defer.
4. **M3C Freeze Package Evidence Incident:**
   - Acknowledge `M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md` (`bc7948f1...` → `6fd5ac07...`) as a benign post-seal 4-space indentation change (zero semantic/product impact) **without mutating the historical package**.
