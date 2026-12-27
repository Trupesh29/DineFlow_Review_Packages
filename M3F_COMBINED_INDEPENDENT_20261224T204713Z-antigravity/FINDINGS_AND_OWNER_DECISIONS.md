# Inherited Obligations, Findings & Owner Decisions

## Findings Summary
| ID | Rank | Status | Note |
|---|---|---|---|
| `M3F-N-02` | P1 | **CLOSED** | Durable logout lock + retry-only (`SignOut.test.tsx` 17/17, `sign-out.spec.ts` 5/5) |
| `M3F-N-01` | P2 | **CLOSED** | Owner realtime on all tabs (`@elsewhere` PASS) |
| `F-NEW-08`, `CP14-F-01`, `R04F-A13` | P3 | **CLOSED** | Verified fresh in CP15/CP16/CP17 |
| `M3F-N-03`, `M3F-N-04`, `M3F-N-05`, `F-NEW-11` | P3 | **CLOSED** | CSRF retained; `m2e` strengthened; 0 missing tokens |
| `C06-F-06` | P4 | **CLOSED** | `"No phone yet"` (`ReleasePhoneForm.test.tsx` 20/20) |
| `M3F-N-06` | P4 | **BACKLOG** | UTC date in receipt numbers (unchanged by design) |
| `M3F-N-07` | P4 | **SAFE P4** | Anti-enumeration `NOT_COMMITTED` on foreign visit check; recommend owner ratification |

## Inherited Obligations (Unchanged)
- **M3G:** `RAM-UPG-F01` / `M3-G-REG-04`, full unmodified M1/M2 gates, load/RAM/polling, physical QR/phone `M3-PH12`, `D-C02`, `C06-F-03`. Firefox, Safari, physical tablets untested.
- **M3H:** Final acceptance/freeze review per M3A plan (no standalone registry row).
- **M4:** `G05-REQ-11`.
- **Cutover (`CP03-F-03`):** Stop-all-first, enforceable stale-client retirement (`CP12-L-01`), **M3D Q01** sequence existence/config/privileges/position checks.
- **Hosting (`G03` / distinct hosting `G06`):** HTTPS/TLS, `CP12-F-03` non-POS `crypto.randomUUID`, `CP12-F-04` `Secure`-only cookies.
- **Future cleanup:** `CP12-L-02` (retain open-visit idempotency keys).
- **P4 backlog:** `C08-F-01`, `C09-F-01`, `M3F-N-06`, `M3F-N-07`.
