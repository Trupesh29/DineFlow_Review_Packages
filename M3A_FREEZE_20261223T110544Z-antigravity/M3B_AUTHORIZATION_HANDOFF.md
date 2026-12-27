# M3B Authorization Handoff (`Trupesh2`)

**Status:** **NOT AUTHORIZED.** Separate explicit owner instruction is required before any M3B source edit, dependency install, or test run.

## Internal M3B Checkpoints (Sequential, No Unsafe Intermediate Deployment)
1. **POS Safety (Standalone First):** Reproduce `F-NEW-01` failing first (`M3-U-POS-07`, `M3-E-POS-06`) across all 3 retarget paths; implement minimal pin-draft-to-visit, no silent fallback, warning/discard, and recheck-on-send fix while preserving unresolved attempts and zero wrong-table mutations. **Independent review before QR work.** *(Full visit-scoped carts stay in M3E.)*
2. **QR Management:** Verify `qrcode.react` `4.2.0` (`M3-G-DEP-01` licence/compatibility/deps/scan) before use; preview, copy, PNG, SVG, individual/bulk print; stable locator separate from configurable HTTPS base URL (`D-07`, test-only labeling); transactional backend rotation refusal during `OPEN`/`CLOSING` (`D-05`).
3. **Direct `Start Ordering` Claim:** Public browse; explicit claim (`POST /guest/sessions/claim`), one browser credential per visit, atomic uniqueness, CSRF/reconciliation/Web Locks, stale-visit protection, rate limits (`D-11`: 40/min/IP, 10/min/table), and zero-open-visit fail-closed deployment preflight (`D-13`).
4. **Release & Pending-Order Safety (`F-NEW-03` + `F-NEW-07`):** Minimal release control (`D-02`), expired slot stays blocked until staff release (`D-03`), pending orders remain confirmable/rejectable within 15-min deadline without restoring guest access (`D-04`, `F-NEW-03`), and atomic expiry-vs-acceptance guard (`F-NEW-07`, `M3-I-SYNC-03`) with zero side effects on rejected transitions. Preserve all orders, tasks, requests, and financial records; old access denied.
5. **Integrated Verification & Independent Acceptance:** Copy `G06` into repo (do not edit `G03`), update M2 admission assertions per replacement table, run M3B targeted gate (`M3-G-RES-01/02` against 95-table baseline), and stop for independent review.

## Boundaries & Agent Roles
- **M3B is migration-free** (one additive sequence migration occurs in M3D, subject to Prisma drift and upgrade tests).
- **Claude** implements uncommitted on `Trupesh2`; **Antigravity** reviews and commits only with separate explicit authorization, preserving historical attribution.
- No remote push until separately approved.
- Future branches follow `Trupesh3`, `Trupesh4`, etc., only when authorized.
