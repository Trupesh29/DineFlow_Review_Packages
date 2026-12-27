# Q02 — Fresh Independent `M3-MIG-02` Cross-Version Verification

- **Evidence:** `evidence/q02-cross-version.json`
- **Result:** **`14/14` PASSED in `20s`** on owned disposable PostgreSQL 17 (`dineflow-m3b-cp05-1220cbe8-pg`, cleanly removed after test).
- **Distinct builds verified:** Frozen M3C (`F:\DineFlow-m3c-q02`, `HEAD b2ae0314...`) vs candidate M3D (`F:\DineFlow-m3d-q02`, `HEAD + 37 files`).
- **Verified conditions:**
  1. Initial DB: `10` migrations, `0` sequences.
  2. M3C creates visit + legacy `ORD-HHMMSS-nnn` order + guest claim.
  3. M3D additive migration `10 → 11` preserves all `10` checksums and historical order snapshots.
  4. M3C on `11`-migration schema creates legacy order with two-space note (`"less  spicy"`).
  5. M3D replays exact same `Idempotency-Key` → **identical order ID & display number**, zero duplicates.
  6. M3D rejects changed payload with same `Idempotency-Key` → **`409 IDEMPOTENCY_CONFLICT`**.
  7. M3D allocates **`ORD-000001`** and reads both legacy & sequential numbers.
  8. Rollback to M3C (no schema downgrade) reads `ORD-000001` and creates new legacy order without collision.
  9. Return to M3D allocates **`ORD-000002`** (no reset).
  10. Final state: `5` orders, `5` distinct display numbers.
- **Note:** Verifies **sequential version-switch compatibility** on additive schema, NOT simultaneous mixed-version deployment (not authorized).
