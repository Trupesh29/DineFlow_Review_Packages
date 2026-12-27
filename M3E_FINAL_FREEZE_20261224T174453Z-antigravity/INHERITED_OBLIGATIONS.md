# Inherited Obligations (Preserved Unchanged)

- **M3F:** `R04F-A13` (logout polish), `F-NEW-08` (receipt numbering), `C06-F-06` (floor label "No phone yet"); `CP14-F-01` price event only after scope reconciliation.
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04` (full M1/M2 regression gates), load/response time, minute guest polling, physical QR/phone `M3-PH12`, historical reconciliation `D-C02`, `C06-F-03` ignored fields.
- **M4:** `G05-REQ-11`.
- **Cutover (`CP03-F-03`):** Stop-all-first real cutover retiring stale M3D clients (`CP12-L-01`), schema/constraint/migration checks, and **M3D Q01** sequence existence/config/privileges/position checks. No silent reseed/recreate.
- **Hosting (`G03`/`G06`):** HTTPS/TLS, `CP12-F-03` non-POS `randomUUID`, `CP12-F-04` `Secure`-only sign-in cookies.
- **Future cleanup:** `CP12-L-02` (retain idempotency records for open visits).
- **P4 backlog:** `C08-F-01`, `C09-F-01`, and registry deferrals.
- **Browser/device limits:** Firefox, Safari, and physical tablets not tested.
