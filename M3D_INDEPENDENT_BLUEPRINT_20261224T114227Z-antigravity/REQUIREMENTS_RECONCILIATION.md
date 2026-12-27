# M3D Requirements Reconciliation

Authoritative source: `F:\DineFlow-Review-Packages\M3A_20261223T093930Z-claude\REQUIREMENTS_REGISTRY.json` and `M3A_DECISION_REGISTER.md:49-54`.

## 1. D-08 & D-09 Approval Provenance
- **D-08 (`M3A_DECISION_REGISTER.md:53`):** Listed under **"Open, not blocking M3A"** — *"`ORD-000123` from a database sequence, never reset, gaps allowed | M3D"*. No formal approval record was found in M3A, M3B, or M3C packages.
- **D-09 (`M3A_DECISION_REGISTER.md:54`):** Listed under **"Open, not blocking M3A"** — *"A sold-out control for Kitchen? It has permission but no screen | Yes, for its own station | M3D"*. `M3-GST-07` becomes mandatory **only if D-09 is approved**.

## 2. All 16 Registered M3D Requirements
- **Covered by numbering blueprint (4):** `M3-SYNC-07` (P1), `M3-MIG-01` (P1), `M3-MIG-02` (P1), `M3-FIN-01` (P0, unchanged behavior re-proof).
- **Not yet placed in Claude's numbering order (12):**
  - **Concurrency:** `M3-SYNC-06` (P2, missing — shared-dish deadlock `F-NEW-04`; recommend placing in **CP09**).
  - **Guest workflow (implemented/partial, verify/polish):** `M3-GST-01` (P2), `M3-GST-02` (P1), `M3-GST-03` (P1), `M3-GST-04` (P2, partial), `M3-GST-05` (P1, partial — show guest's own notes), `M3-GST-06` (P1).
  - **Optional D-09:** `M3-GST-07` (P3, partial — kitchen station-scoped sold-out control).
  - **Preparation notes:** `M3-NOTE-01` (P1, partial — control/bidi normalization), `M3-NOTE-03` (P1), `M3-NOTE-04` (P1), `M3-NOTE-05` (P2, missing — *"request, not an allergy guarantee"* notice).

Full row-by-row mapping is in `REQUIREMENTS_MATRIX.csv`.

## 3. Identifier Hygiene
- `MD-01`..`MD-24` are proposed acceptance condition IDs, NOT registry requirement IDs.
- Use **"M3D CP08"**, **"M3D CP09"**, **"M3D CP10"**, **"M3D CP11"** to avoid collision with M2G simulation checkpoints `CP01`–`CP09`.
