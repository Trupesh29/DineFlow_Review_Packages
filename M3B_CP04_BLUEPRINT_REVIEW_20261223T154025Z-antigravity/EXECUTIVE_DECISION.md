# M3B CP04 Blueprint Review — Executive Decision

**Verdict:** **`CP04 BLUEPRINT REVIEW PASS — OWNER SCOPE APPROVAL REQUIRED`**

*(Read-only blueprint review. Scope remains UNAPPROVED. Zero production/test edits, runtime tests, DB connections, migrations, Docker changes, staging, commits, tags, pushes, or deployment performed.)*

## Review Summary
- **Reviewed Package:** `F:\DineFlow-Review-Packages\M3B_CP04_PLANNING_20261223T153308Z-claude` (`11/11` indexed files verified, `0` mismatches)
- **Baseline:** `F:\DineFlow`, branch `Trupesh2`, commit `397f6091f7710143020a668afdac48d2c8800f4c` (tree `fe177c1f6002e7c65150b62e6a79e28bb5a624d5`, parent `a30c4a650020d1c03db7f77d5741faa18b54f2ea`), `0` modified, `0` staged, `11` annotated tags, `1,118` historical untracked files (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`)
- **Six Historical Sealed Packages Reconciled:** **`1,143 / 1,143`** indexed files verified, `0` mismatches, `0` missing.
- **Architecture & Traceability Assessment:** Every requirement quote and source citation checked against `M3A_FREEZE_20261223T110544Z-antigravity` and commit `397f6091` matched accurately. The proposed design is minimal, migration-free, dependency-free, adheres to the approved lock hierarchy (`visit → order → menu items → bill`), and cleanly separates `F-NEW-03`/`F-NEW-07` from CP05/M3C/M3D–M3G.

## Recommended Owner Scope & Decisions
- Approve all 7 `MUST` items (all required by frozen M3A decisions).
- Recommended answers on the 8 owner decision gates (`D-A` through `D-H`) — **not approved on the owner's behalf**:
  - **D-A:** Approve with checkout warning (keeps lost/wrong phone releasable during checkout; warns no phone can sign in again).
  - **D-B:** Approve **with explicit clarification** (`approvedAt IS NOT NULL` as order-provenance criterion only, never restores access; distinguish from legacy unverified `PROVISIONAL` orders in CP05).
  - **D-C:** Approve **guarded in-transaction decision time** (fresh clock read *after* visit + order locks; strict `< expiresAt` / `expiresAt > now`).
  - **D-D:** Approve (list pending orders at release; staff decide individually in Orders).
  - **D-E:** Approve (consistent terminal-state guard for reject and withdraw).
  - **D-F:** Approve **plus** confirm `guest.revoked` outbox payload is never forwarded raw to guest sockets (staff audit log retains reason).
  - **D-G:** Approve (resolve `CP03-F-02` limiter eligibility in CP04 alongside release; preserve live-holder recovery).
  - **D-H:** **Owner policy choice** — preserving existing visit-level withdrawal is compatible with current code (`orders.service.ts:786`); switching to device-scoped withdrawal requires explicit owner policy change.

## Effort Estimate (Estimate Only)
- **Implementation, tests, and author package:** ~1 to 1.5 hours (consistent with CP03 scope delta).
- **Independent Antigravity review:** ~20 to 35 minutes (includes deterministic barrier checks and race repeats).

## Release Blockers & Next Action
- **`POST /guest/orders/initial`** remains a **release blocker** under `CONTROLLED DEFERRAL TO CP05`. Neither CP03 nor CP04 is deployable as a release candidate.
- **Next step:** Owner issues explicit scope approval + answers to `D-A` through `D-H` and separately authorizes CP04 implementation.
