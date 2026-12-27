# M3B CP03 — Findings & Deferred Gates Ledger

## CP03 Findings
1. **`CP03-F-01` (P2, reproduced):** Legacy-first / claim-second strands a `PENDING` order. Staff acceptance returns `409 GUEST_VERIFICATION_REQUIRED` without verification fields and `409 APPROVED_CREDENTIAL_EXISTS` with them; zero kitchen tasks dispatched. Reported recovery is reject/expire + POS re-entry. **Mandatory CP05 resolution;** actual staff UI recovery verification still required. No release while unresolved.
2. **`CP03-F-02` (P3, source-confirmed):** `own` rate-limiter eligibility in `sessions.service.ts:183-185` includes revoked/expired credentials without filtering `status`/`revokedAt`. Independent runtime probe (`p1-probe-2`) hit `403 CSRF_INVALID` first when presenting the post-claim CSRF, so the suspected nuance was **not** established end-to-end. IP limit (`40/min/IP`) remains enforced and authorization remains guarded within tested scope. Assigned for targeted defensive review and resolution before M3B freeze while preserving legitimate holder recovery. No source change now.
3. **`CP03-F-03` (P3, source-confirmed):** `claim-transition-preflight.mjs` checks `0` open/closing visits and `0` other connections, not complete schema/migration state. Pair preflight with `prisma migrate status` and expected schema/constraint verification before cutover. No deployment now.

## Inherited Open Items & Future Milestones
- **`R04I-C-04`** (full visit-scoped carts): M3E.
- **`R04I-C-02`** (DB-backed order numbering): M3D.
- **`R04F-A13`** (logout polish): M3F.
- **`RAM-UPG-F01`** (unexplained T3 connection flake): M3G (`M3-G-REG-04`).
- **`G05-REQ-11`**: M4.
- **CP04 scope preserved (not implemented):** Staff release and `F-NEW-03` / `F-NEW-07` pending-order safety.
- **G06 supersession cleanup:** CP05.

## Explicit `NOT_RUN` / Verification Gaps
- Independent base negative control (author reports `26/28` failures on `a30c4a6`, not independently reproduced) — schedule for targeted independent verification.
- Actual staff UI recovery verification for `CP03-F-01`.
- Full M1/M2 regression gates (`M3G`).
- Physical phone QR/print checks (before demo/release as applicable).
- `RAM-UPG-F01` load repeats (`M3G`).
- Timing indistinguishability across holder states was not measured.
