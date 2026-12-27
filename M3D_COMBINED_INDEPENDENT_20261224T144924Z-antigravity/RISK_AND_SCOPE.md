# M3D Risk & Scope

- **Non-deployable:** Internal acceptance only; real cutover (`CP03-F-03`) requires separate owner authorization with stop-all-first.
- **Inherited obligations carried forward unchanged:**
  - **M3E:** `R04I-C-04` visit-scoped POS carts, staff POS notes & allergy notice (`M3-NOTE-02`).
  - **M3F:** `R04F-A13` logout polish, `F-NEW-08` receipt numbering, `C06-F-06` floor label.
  - **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full M1/M2 gates, load/response-time & guest menu polling overhead, physical phone QR/LAN (`M3-PH12`), `D-C02`, `C06-F-03`.
  - **M4:** `G05-REQ-11`.
  - **Open gates:** Hosting `G03` and distinct `G06` (least-privilege `GRANT USAGE ON SEQUENCE`, backup/restore sequence state).
  - **Carried P4 findings:** `C08-F-01`, `C09-F-01`.
