# Inherited Obligations (Preserved Unchanged)

- **M3F (this blueprint):** `R04F-A13`, `F-NEW-08`, `C06-F-06`, `CP14-F-01` / `F-NEW-06` (rest), `F-NEW-11`, 9 registry requirements.
- **M3G:** `M3-REG-01` (full M1/M2/R04 regression gates), `M3-REG-03` (`RAM-UPG-F01` / `M3-G-REG-04`), `M3-MAN-01` (`PH01–PH16` real devices incl. `M3-PH12`), `M3-T12`, load/RAM/polling, `D-C02`, `C06-F-03`.
- **M3H:** No registry row; per M3A plan requires independent rerun & freeze review identifying author vs reviewer.
- **M4:** `G05-REQ-11`.
- **Real cutover (`CP03-F-03`):** Stop-all-first, enforceable retirement of stale M3D clients (`CP12-L-01`), schema/constraint/migration checks, and **M3D Q01** sequence existence/config/privileges/position checks (no silent repair).
- **Hosting (`G03` / distinct hosting `G06`):** HTTPS/TLS, `CP12-F-03` non-POS `crypto.randomUUID`, `CP12-F-04` `Secure`-only sign-in cookies.
- **Future cleanup:** `CP12-L-02` (retain open-visit idempotency keys).
- **P4 backlog:** `C08-F-01`, `C09-F-01`, `M3F-N-06` (UTC receipt date).
- **Browser/device limits:** Firefox, Safari, and physical tablets not tested.
