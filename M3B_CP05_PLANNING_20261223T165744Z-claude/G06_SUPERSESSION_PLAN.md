# G06: from draft to record

**Source found:** `M3A_20261223T093930Z-claude\G06_DIRECT_CLAIM_PROPOSED.md`, hash-verified. Approved as D-10; supersession map: `M3A_FREEZE_20261223T110544Z-antigravity\M3A_SUPERSESSION_MAP.md:11`.

**Not usable unchanged.** It calls itself "PROPOSED TEXT", its row for G03 rule 13 conflicts with D5-1, and `DECISIONS.md` already uses G06 for something else (D5-7).

## Rule by rule

| G03 rule | G06 | Active places | Action | Proof |
|---|---|---|---|---|
| 01 to 04 table code, staff-opened visits, browsing, no login | Kept | – | None | C5-REG-07, 09 |
| 05 unverified access from the first order | Superseded by 01, 04 | Route; `m2c:313`, `idempotency:239, 404` | Close; replace | C5-LEG-01, C5-G06-02 |
| 06, 07 waiter checks the phone | Superseded; order decision stays | Browser specs; storyboard line 15; inbox | Specs and storyboard now; inbox in M3C | C5-MIG-02, C5-G06-03 |
| 08 approved access | Kept, without verification | Setup of 30 tests | Claim | C5-MIG-01 |
| 09 one phone | Kept as 02 | – | None | C5-REG-02 |
| 10 verified replacement | Superseded by release, then claim | `m2b:176`, `m2c:757`, `m2d:672`, `realtime:482` | Tests stay while the routes do (M3C, D5-8) | C5-REG-02 |
| 11 lifetimes | 8 hours kept; 15-minute stage ends | `m2d:892` | Fixture | C5-PEND-05 |
| 12 token safety | Kept | – | None | C5-REG-02 |
| 13 safe retry, stale pages | Kept; **last sentence per D5-1** | `reconciliation:240`, R04 tests | Check kept | C5-LEG-04 |
| 14, 15 limits, realtime | Kept | – | None | C5-REG-02 |

## The three replaced admission tests

| Test | Old assertion | Replacement | Carried over |
|---|---|---|---|
| `m2c.int.test.ts:313` | First order gives an unverified phone; staff verify; phone promotes | Claim gives access; second phone refused; route answers 410 | CSRF, stolen cookie, wrong visit, token secrecy, own orders only, one phone, recovery: **every one, listed by line** |
| `idempotency.int.test.ts:239` | Two equal first orders at once are one | Same, for `POST /guest/orders` | One order, one record, conflict on a changed body |
| `guest-claim.int.test.ts:551` | `409 CLAIM_REQUIRED` once claimed | `410 CLAIM_REQUIRED` always | Nothing written |

## Documents

| Document | Action |
|---|---|
| `docs/decisions/G06_DIRECT_CLAIM.md` | New |
| `docs/blueprint/v0.2/DECISIONS.md` | Pointer; one line on the two meanings of G06 |
| `docs/demonstrations/SGP_DEMO_STORYBOARD.md` | Start Ordering and Accept order |
| `docs/decisions/G03_GUEST_ACCESS.md` | **Untouched** |
| `docs/blueprint/v0.2/API_CONTRACTS.md`, `TRD.md` | Untouched; the pointer says G06 prevails on admission |
| `v0.1`, `frontend-handoff`, `planning/M2`, milestone records, evidence | **Untouched** |
