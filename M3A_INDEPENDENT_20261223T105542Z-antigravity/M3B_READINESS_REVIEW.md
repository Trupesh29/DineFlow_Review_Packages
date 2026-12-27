# M3B Readiness Review

**Verdict:** Ready for owner authorization once D-16 (including `F-NEW-07` recommendation) and M3B start are approved.

## 1. Scope Assessment (21 Requirements)
- **Recommendation:** Treat **F-NEW-01 (POS safety correction)** as the **first standalone, independently reviewed step** inside M3B before starting QR/claim changes. That keeps a P1 financial-integrity fix tightly isolated from admission-flow edits and makes its failing-then-passing proof (`M3-U-POS-07`, `M3-E-POS-06`) unmistakable.
- **Boundary Check (M3B vs M3C):** Minimal **Release device** control + `F-NEW-03` (D-04 pending-order confirmation after release/expiry) + `D-03` (expired slot stays blocked) + `D-05` (transactional QR rotation refusal) all ship together in M3B. This leaves **no unsafe intermediate release workflow**.

## 2. Pre-Implementation Gates Required in M3B
1. Confirm `HEAD` `6f15076bfbf62ee243dd88793ddfbe07f1de7569` on `Trupesh2` and verify 95-table baseline via read-only fingerprint.
2. Reproduce **F-NEW-01** failing first, then implement minimal pin/no-fallback/discard/recheck fix in `WaiterPosPanel.tsx`.
3. Verify `qrcode.react` 4.2.0 licence, compatibility, dependencies, and scanning (`M3-G-DEP-01`) **before** installing/using it.
4. Keep M3B **migration-free** (no schema changes; no visual redesign).
5. Ensure deployment preflight (`M3-I-MIG-04`) fails closed on any `OPEN`/`CLOSING` visit, timeout, or DB error.
6. Update M2 admission test assertions strictly per the replacement table in `M3A_VERIFICATION_PLAN.md`, recording each edit.

## 3. Blockers vs Deliberately Deferred Items
- **Blockers to Starting M3B:** Owner decision on D-16, final M3A acceptance, and explicit M3B authorization.
- **Deliberately Deferred (Not Blocking M3B):** `F-NEW-04` (M3D), `F-NEW-07` (M3F, or optional early pull-in to M3D), `F-NEW-10` (M3C), `R04I-C-01`/`C-04` (M3E), `R04F-A13`/`F-NEW-06`/`08`/`11` (M3F), `RAM-UPG-F01` (`M3-G-REG-04` in M3G), and physical phone checks `D-12` (M3G).
