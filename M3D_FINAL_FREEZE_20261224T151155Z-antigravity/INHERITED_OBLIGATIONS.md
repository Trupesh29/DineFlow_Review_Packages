# M3D Inherited Obligations

- **M3E:** `R04I-C-04` visit-scoped POS carts, `M3-NOTE-02` staff POS notes & allergy notice.
- **M3F:** `R04F-A13` logout polish, `F-NEW-08` receipt numbering, `C06-F-06` floor label (`"Not yet verified"` → `"No phone yet"`).
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full M1/M2 gates, load/RAM/response-time & minute menu polling impact, `M3-PH12` physical phone QR/LAN, `D-C02` historical reconciliation reassessment, `C06-F-03` ignored accept fields.
- **M4:** `G05-REQ-11`.
- **Release / Cutover:** `CP03-F-03` real cutover (stop-all-first, separate authorization) + **Q01** sequence integrity pre-release verification (`SEQUENCE_RELEASE_OBLIGATION.md`).
- **Open hosting gates:** `G03` and distinct `G06` (least-privilege `GRANT USAGE ON SEQUENCE`, backup/restore sequence position).
- **Carried P4 findings:** `C08-F-01` (Prisma M2F FK rename), `C09-F-01` (invalid `status` in `GET /staff/orders` → 500).
