# M3B CP04 — Verification Plan Audit (17 Planned Checks + 2 Proposed Additions)

**Status:** Every check below is **`NOT_RUN`**. No tests were executed in this blueprint review.

## 1. Seventeen Original Planned Checks (from `VERIFICATION_STRATEGY.md`)

| # | Check ID / Name | Requirement / Decision | Layer | Expected Outcome | Preconditions / Isolation | Adequacy Verdict | Status |
|---|---|---|---|---|---|---|---|
| 1 | `M3-I-ACC-08` | `D-02`, `G06-REQ-07` | API + DB | 401 on every private guest route; socket closed; bootstrap revoked; one audit row with actor & reason | Fresh disposable DB; live claimed credential | **ADEQUATE** | `NOT_RUN` |
| 2 | `Release roles` *(new)* | `G06-REQ-07` | API | Waiter/Manager/Owner `200`; Cashier/Kitchen/guest/signed-out refused; nothing written | Disposable DB | **ADEQUATE** | `NOT_RUN` |
| 3 | `Release repeated` *(new)* | `G06-REQ-07` | API | Repeat with old version writes nothing (`409 STALE_VERSION`); replaced phone never hit | Disposable DB | **ADEQUATE** | `NOT_RUN` |
| 4 | `M3-I-ACC-07` | `D-03` | API + UI | Floor shows `EXPIRED`; claim refused until release; claim works after release | Disposable DB + expired credential | **ADEQUATE** | `NOT_RUN` |
| 5 | `M3-I-ACC-09` | `D-04`, `F-NEW-03` | API + DB | Orders/items/tasks/requests/bills/payments identical before & after release; pending order accepted once or rejected | Full-table snapshots + negative control | **ADEQUATE** | `NOT_RUN` |
| 6 | `Unverified stays refused` *(new)* | `CP03-F-01` | API | Legacy unverified `PROVISIONAL` order still refused after release/expiry | Disposable DB | **ADEQUATE** | `NOT_RUN` |
| 7 | `M3-S05` | `D-04` | API (2 orders) | Release first: `401`, no order row. Submission first: order stays and can be decided | Deterministic barrier, separate connections | **ADEQUATE** | `NOT_RUN` |
| 8 | `M3-I-SYNC-03` | `F-NEW-07` | API (2 orders) | Expiry first: refused, zero task/charge/audit/event. Accept first: accepted, **no** `order.expired` | Deterministic barrier, non-tx watcher | **ADEQUATE** | `NOT_RUN` |
| 9 | `Deadline while waiting` *(new)* | `D-C` | API | Deadline passes while accept waits on lock → `409 ORDER_EXPIRED`, nothing written | Deterministic barrier + menu/visit lock | **ADEQUATE** | `NOT_RUN` |
| 10 | `Two sweeps` *(new)* | `F-NEW-07` | API | Concurrent expiry sweeps emit exactly one `order.expired` event | Separate connections | **ADEQUATE** | `NOT_RUN` |
| 11 | `Reject and withdraw against expiry` *(new)* | `D-E` | API | One terminal state; zero side effects on refusal | Deterministic barrier | **ADEQUATE** | `NOT_RUN` |
| 12 | `M3-T03` | `D-02`, `G06-REQ-09` | Browser | Old page clears; new phone claims, sees committed orders & bill; cart not moved | Isolated app + disposable DB | **ADEQUATE** | `NOT_RUN` |
| 13 | `Staff decide after release` *(new)* | `F-NEW-03` | Browser | Release then accept in Orders; one kitchen task; exact bill total | Real screens, disposable DB | **ADEQUATE** | `NOT_RUN` |
| 14 | `Release form` *(new)* | `D-A`, `D-D` | Component | Reason required; pending orders listed; stale phone message; checkout warning; lost answer recovers | Component harness | **ADEQUATE** | `NOT_RUN` |
| 15 | `Widths and keyboard` *(new)* | Design §7 | Browser | Usable 320–1440 px, keyboard-only (Escape/Enter/focus return) | Isolated build | **ADEQUATE** | `NOT_RUN` |
| 16 | `Reason stays private` *(new)* | `D-F` | API | Fixed word on guest socket; staff reason never reaches guest | Live socket listener | **ADEQUATE** (see `CP04-ADD-01`) | `NOT_RUN` |
| 17 | `Limiter` *(new)* | `D-G` | API | Table limit applies to released/expired phone; live phone still recovers; IP limit always applies | Disposable DB | **ADEQUATE** | `NOT_RUN` |

## 2. Separately Proposed Additions (Require Owner Approval)
- **`CP04-ADD-01` (Privacy / D-F):** Assert that `guest.revoked` `event_outbox` / `operational_events` payloads containing the staff-entered `reason` are **never** forwarded raw to any guest socket room.
- **`CP04-ADD-02` (UI / D-A, D-D):** Verify `ReleasePhoneForm` handles `409 STALE_VERSION` cleanly when an `APPROVED` credential transitions to `EXPIRED` between opening the form and pressing Confirm.

## 3. Regressions & Deferred Verification
- Full M1/M2 regression gates and `RAM-UPG-F01` load repeats remain scheduled for **M3G** (not silently replaced).
- Physical phone QR/print checks remain outstanding.
- Independent base negative control for CP03 (author reports `26/28` failures on `a30c4a6`) and actual staff UI recovery for `CP03-F-01` remain **`NOT_RUN`**.
- Timing indistinguishability across holder states was **not** measured.
