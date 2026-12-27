# M3C Final Freeze — Findings & Owner Dispositions

No P0, P1, or P2 defects remain open.

- **C07-F-01 (P2, resolved):** New release events store literal `'released'`; raw staff text retained ONLY in `audit_logs.details` and `guest_credentials.revoke_reason`; historical raw rows retained unchanged and projected clean via strict 8-key allowlist.
- **C07-F-02 (P2, resolved):** `guest.revoked` routed to same-restaurant `WAITER`/`CASHIER`/`MANAGER`/`OWNER` only.
- **C06-F-02 (P3, resolved):** Exact two approved G06 wording edits (lines `42` and `47`).
- **C07-F-03 (P4, owner-accepted):** Release form conflict hint deferred to frontend refinement (`staleTime: Infinity` safety proven).
- **C06-F-03 (P4, owner-accepted):** Ignored accept-request fields reassessed in M3G.
- **C06-F-04 (P4, owner-accepted):** Unused `guest.promotion.ready` rule retained for future controlled cleanup.
- **C06-F-05 (P4, owner-accepted):** Outdated test label `"stays until M3C"` retained for gate matcher compatibility.
- **C06-F-06 (P4, owner-accepted):** Floor label `"Not yet verified"` → `"No phone yet"` scheduled for M3F (not changed here).
- **IND-01 (Info, preserved):** `int-r1` low-RAM timeout artifact (`0.96 GiB`) vs `int-grs-rerun` `16/16` (`1.81 GiB`); RAM obligation preserved for M3G.
