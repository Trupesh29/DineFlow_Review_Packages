# M3B — Inherited Obligations & Non-Deployable Status

- **M3C:** Retire legacy staff verify/replace/promote routes + realtime coordination; **never** forward raw `event_outbox.payload.reason` for `guest.revoked` to guests or unauthorized staff.
- **M3D:** `D-08` dedicated DB sequence, `ORD-000123` format, and `M3-MIG-01` remain open (migration-free C01 collision fix closes the symptom only).
- **M3E:** `R04I-C-04` visit-scoped carts.
- **M3F:** `R04F-A13` logout polish and `F-NEW-08` receipt numbers.
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full M1/M2 gates, load repeats, physical phone/QR, and response-time verification.
- **M4:** `G05-REQ-11`.
- **Cutover (`CP03-F-03`):** Real DB cutover requires separate owner authorization and follows the stop-all-first contract.
- **Git / Release:** Local-only commit; no push, no tag, no deployment, no M3C planning/implementation started.
