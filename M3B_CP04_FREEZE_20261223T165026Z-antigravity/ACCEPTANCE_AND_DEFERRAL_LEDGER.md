# M3B CP04 — Acceptance & Deferral Ledger

## 1. Preserved Acceptance Facts (Historical — No New Runtime Tests Run During Freeze)
- **Independent Verdict:** `CP04 INDEPENDENT ACCEPTANCE PASS — READY FOR OWNER INTERNAL FREEZE DECISION — NON-DEPLOYABLE`
- **Scope:** `7/7` MUST items, `8/8` decisions (`D-A` through `D-H`), `9/9` handoff challenges, `3/3` author choices accepted, `20/20` targeted checks.
- **Red-first (independent, `ws-base` `397f6091`):** `22 failed | 31 passed (53)`, `0` timeouts.
- **Candidate standalone:** `53/53 PASS`.
- **Race repeats:** Independent `23 × 20 = 460/460`, `0` anomalies (author separately reported `460/460`; not combined).
- **Static & Unit:** `install`, `prisma generate`, `build`, `typecheck`, `lint` all exit `0`; API unit `58/58`, Guest `90/90`, Operations `56/56`.
- **Full API integration:** Author `166/166`; **Independent `157/166`, `9` failed, exit `1`** (`CP04-R-01` — never labeled green).
- **Browser E2E (independent):** `release-e2e` `6/6`, `claim-e2e` `9/9`, adapted `T1–T8` `8/8` with exact financial match (`0` page errors, `0` HTTP 5xx). *(Admission-adapted suites are not unmodified legacy regression evidence.)*

## 2. Closed Findings (Scoped Independent Evidence)
- `F-NEW-03`, `F-NEW-07`, `CP04-P-01`, `CP04-P-02`, `CP04-P-03`, `CP04-P-04`, `CP04-P-05`, `CP03-F-02`.

## 3. Open Deferred Items & Mandatory Gates
- **`CP04-R-01` (P3, OPEN — test isolation):** Mandatory **CP05** correction (`m2c.int.test.ts:639-647` `+5000n` paise mutation without restore vs `release-pending-orders.int.test.ts:176` hardcoded `16800n`). Verify both suite orders and standalone execution.
- **`CP03-F-01` (P2, release blocker):** Legacy `POST /guest/orders/initial` route remains mounted under controlled deferral to **CP05**. Mandatory retirement/disablement, caller migration preserving assertions, safe pending-order lifecycle, staff UI recovery, and `G06` supersession cleanup.
- **`CP03-F-03` (P3):** Schema/migration status + constraint verification before cutover.
- **M3C privacy constraint:** Never forward raw `event_outbox.payload.reason` for `guest.revoked` to guest rooms or unauthorized staff views.
- **Inherited:** `R04I-C-02` (M3D), `R04I-C-04` (M3E), `R04F-A13` (M3F), `RAM-UPG-F01` / `M3-G-REG-04` & full M1/M2 gates & load repeats (M3G), `G05-REQ-11` (M4).
- **Outstanding gaps:** Physical phones/printed QR, response-time comparison, independent CP03 base negative control (`a30c4a6`), actual staff UI recovery for `CP03-F-01`, and independent QR/POS legacy browser reruns in CP04 review (author reported green).
