# M3B CP05 + CP05-C01 — Findings & Deferred Gates

## Dispositions
- **`CP03-F-01` (P2):** Retired `POST /guest/orders/initial` returns `410 CLAIM_REQUIRED` with zero DB access; staff recovery (`legacy-first-order` `6/6` E2E) verified independently. **Closed within tested scope.**
- **`CP04-R-01` (P3):** Verified fixed across **all 3 uncached API integration orders** (`default`, `largest-first`, `smallest-first`: **`199/199` × 3**). **Closed.**
- **`R04I-C-02` (order-number collision symptom):** Verified closed independently (`order-number` `13/13`, `260/260` repeats, `576/576` 2-process test with `0` violations, `0` deadlocks). **D-08 DB sequence & `ORD-000123` format remain open in M3D.**
- **`M3-RES-02` / `M3-G-RES-02`:** Small M3B registry & runner implemented; **`verify-m3b.test.mjs` `10/10` PASS** independently.
- **`CP03-F-03`:** Extended cutover preflight verified `9/9` unit + `12/12` real-DB cases independently; **real DB cutover remains separately authorized**.

## Open Qualifications Requiring Bounded Retest / Owner Decision
- **Session-incomplete verification (`CONDITIONAL`):** `visit-journey-2` timed out (30s); independent C01 red-first lacked `guest-admission.ts` overlay; `C5-IND-01` (`a30c4a6`) & `460+60` non-C01 repeats not rerun in this session.
- **Pre-existing `m2a` table-selection coupling** (disclosed by author): `guest-claim`/`release`/`qr` leave open visits on tables sorting before `T1`, breaking `m2a` if run directly before it. Needs owner decision (fix `m2a` or defer).
- **Inherited milestones:** `D-08` sequence/ORD (M3D), `R04I-C-04` visit carts (M3E), `R04F-A13` logout & `F-NEW-08` receipt numbers (M3F), `RAM-UPG-F01` / `M3-G-REG-04` + full M1/M2 gates + load + real phones/QR + response-time (M3G), `G05-REQ-11` (M4), and **M3C privacy restriction** (never forward `guest.revoked` outbox `reason` to guests or unauthorized staff).
