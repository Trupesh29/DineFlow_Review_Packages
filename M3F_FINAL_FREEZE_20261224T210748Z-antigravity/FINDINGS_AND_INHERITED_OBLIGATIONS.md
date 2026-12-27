# Findings & Inherited Obligations (Preserved Unchanged)

## M3F Findings Closed / Retained
- **Closed:** `M3F-N-02` (P1), `M3F-N-01` (P2), `F-NEW-08`, `CP14-F-01`, `R04F-A13`, `M3F-N-03`, `M3F-N-04`, `M3F-N-05`, `F-NEW-11` (P3), `C06-F-06` (P4 `"No phone yet"`).
- **Retained P4:** `M3F-N-06` (UTC receipt date), `M3F-N-07` (anti-enumeration `NOT_COMMITTED` on foreign visit check, owner-ratified safe P4).

## Inherited Obligations (Unchanged)
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full unmodified M1/M2 regression gates, load/RAM/response-time and polling (incl. minute guest-menu & CP16 reconnect/waiting refetch), `M3-PH12` physical phones/QR/LAN, `D-C02`, `C06-F-03`. Firefox, Safari, physical tablets untested.
- **M3H:** Final acceptance obligations per authoritative M3A plan (no standalone registry row).
- **M4:** `G05-REQ-11`.
- **CP03-F-03 (real cutover):** Stop-all-first, backup/restore, enforceable stale-client retirement (`CP12-L-01`), **M3D Q01** post-migration sequence integrity (existence, config, privileges, position).
- **CP12-L-02:** Future idempotency cleanup must retain keys for open visits and unresolved attempts.
- **Hosting `G03` / distinct `G06`:** TLS/HTTPS, `CP12-F-03` non-POS `crypto.randomUUID`, `CP12-F-04` `Secure`-only sign-in cookies, sequence least-privilege USAGE.
- **P4 backlog:** `C08-F-01`, `C09-F-01`, `M3F-N-06`, `M3F-N-07`.
