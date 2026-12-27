# M3A Frozen Decisions Register

> All decisions below are **frozen for M3 planning**. Changing any decision requires a new explicit owner supersession record. Prior packages remain immutable.

## 1. Newly Settled Decisions (2026-12-23)
| ID | Frozen Decision |
|---|---|
| **D-11** | Initial configurable claim rate limits: **40/min per IP** and **10/min per table**. Must test shared Wi-Fi, bounded recovery, trusted-proxy handling, and abuse resistance; no indefinite lockout. *(Not implemented yet.)* |
| **D-15** | Sanitized verification evidence stored under `docs/evidence/verification-runs/M3` during later implementation; private backups, credentials, cookies, sensitive traces, and raw packages remain external. *(No repo writes now.)* |
| **D-16** | Approved independent findings with **`F-NEW-07` escalated P2 and moved to M3B**: `F-NEW-02/03/05/07` (**P2, M3B**); `F-NEW-04` (**P2, M3D**); `F-NEW-06/08/11` (**P3, M3F**); `F-NEW-09` (**P3, M3D only if D-09 authorizes it — otherwise explicitly deferred**); `F-NEW-10` (**P3, M3C**). **`F-NEW-01`** stays provisional P1 outside D-16 (first isolated M3B checkpoint). All findings are **source-confirmed only; runtime reproduction pending.** |
| **D-09** | **OPEN / NOT APPROVED.** Kitchen sold-out UI (`F-NEW-09`) is **deferred** unless the owner explicitly authorizes D-09 before M3D. |

## 2. Specific Technical Contracts (F-NEW-07 & F-NEW-03)
- **F-NEW-07 (P2, M3B):** Deterministic expiry-vs-acceptance race preserving the **15-minute pending-order deadline**. Require an **atomic state/version/deadline guard** verified against the actual locking/transaction contract (not merely a suggested `updateMany` patch), with **zero kitchen, billing, audit, or outbox side effects** on a rejected transition.
- **F-NEW-03 (P2, M3B, D-04):** Release or expiry of a guest device does **not** invalidate an otherwise eligible submitted order within the 15-minute waiting limit; **never restores guest access**. Both `F-NEW-03` and `F-NEW-07` ship together with minimal release in M3B.

## 3. Preserved Prior Approved Decisions
- **D-02:** Minimal **Release device** control in M3B (preserves orders, tasks, requests, bills, payments).
- **D-03:** Staff release required after 8h credential expiry before any browser may claim again.
- **D-05:** Transactional backend refusal of QR rotation during `OPEN`/`CLOSING` visits.
- **D-06:** `qrcode.react` `4.2.0` conditional on licence, compatibility, dependency, and scan checks; PNG, SVG, and individual/bulk print mandatory.
- **D-07:** Configurable guest HTTPS base URL; production domain deferred; test-only QR labeling; no hardcoded LAN IP.
- **D-10:** New record `G06` supersedes named `G03` admission clauses without rewriting history; staff order confirmation retained.
- **D-12:** `13` mandatory real-phone checks (`PH01–07, PH09–13, PH15`); `PH08, PH14, PH16` automated. All `16` retained.
- **D-13:** Zero-open-visit fail-closed deployment preflight.
- **D-17:** Accepted Ramanam upgrade (`39` tables, `10` migrations, `19` permissions, `45` grants; `95` total baseline tables).
- **D-18:** `240`-character plain-text preparation notes; no price change, no allergy guarantee.
- **Q-01:** Colour-only role accents in **M3F** on shared white/ivory surfaces (`Guest` brick red, `Kitchen` warm brown, `Waiter` sage, `Cashier` forest green, `Owner` peach, `Manager` unchanged, accessible contrast). **No visual redesign.**
- **Retained R04/M4 Follow-ups:** `R04I-C-01/C-04` (M3E), `R04I-C-02` (M3D), `R04F-A13` (M3F), `G05-REQ-11` (M4), `RAM-UPG-F01` (OPEN — `M3-G-REG-04` ≥20 load repeats in M3G).
