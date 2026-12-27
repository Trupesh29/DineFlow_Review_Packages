# M3A Independent Readiness Acceptance Review

**Verdict:** `M3A INDEPENDENT REVIEW PASS — READY FOR OWNER DECISION AND M3B AUTHORIZATION`

*(This is an independent read-only readiness review — NOT feature implementation, NOT runtime acceptance, NOT an M3A freeze, and NOT M3B authorization.)*

- **Reviewer:** Antigravity (Helium Medium), read-only
- **Timestamp:** `2026-12-23T10:55:42Z` (`2026-12-23T16:25+05:30`)
- **Workspace / Baseline:** `F:\DineFlow`, branch `Trupesh2`, `HEAD` `6f15076bfbf62ee243dd88793ddfbe07f1de7569`, tree `96ea2501bc8a4b93e69c51ba8dcd0a3b806d0310`, `0` tracked/staged modifications, `1,118` untracked files, `11` annotated tags (`r04-verified` → `469ebadd5271a622ea0c83f8c7517f015b1380f7`).
- **Reviewed Package:** `F:\DineFlow-Review-Packages\M3A_20261223T093930Z-claude` (`EVIDENCE_INDEX.json`: **45/45 SHA-256 OK**, `0` bad, `0` missing; `tools/validate.mjs`: **334 citations, 67 links, 823 ID references, 62 files cited, 0 possible credentials, 0 errors**).
- **Upgrade Packages Reviewed:** `RAMANAM_REHEARSAL_20261223T100801Z-claude`, `RAMANAM_ROLLBACK_20261223T101723Z-claude`, `RAMANAM_ORIGINAL_UPGRADE_20261223T102323Z-claude` (accepted 95-table baseline confirmed).

## 1. Gate-by-Gate Independent Assessment
1. **Requirements, Tests & Scenarios:** Verified `REQUIREMENTS_REGISTRY.json`: **58** unique requirements (`M3B: 21`, `M3C: 2`, `M3D: 16`, `M3E: 7`, `M3F: 9`, `M3G: 3`), **109** unique planned tests (all `NOT_RUN`), and **21** sync test IDs (`M3-S01..M3-S21`) covering all **17** `SYNC` scenarios plus `S04`/`S10`. Blueprint reconstruction matches owner-approved decisions (`D-02..D-07`, `D-10`, `D-12`, `D-13`, `D-17`, `D-18`, `Q-01`). Note limit `240` chars (`D-18`), colour-only theme rule (`Q-01`), and `13` physical phone checks (`D-12`) are faithfully preserved.
2. **D-16 Findings (`F-NEW-02..11`) & R04 Follow-ups:** All 10 findings independently checked in source — see [D16_INDEPENDENT_FINDINGS.md](D16_INDEPENDENT_FINDINGS.md). **Key independent change recommendation:** upgrade **`F-NEW-07` from P3 → P2** because `order-acceptance.service.ts:209-217` updates by `id` without conditional `decisionStatus: 'PENDING', version: params.expectedVersion`, allowing silent overwrite of `EXPIRED` → `ACCEPTED` on a kitchen/billing-feeding state transition.
3. **F-NEW-01 (Provisional P1) & F-NEW-03 (D-04):** **CONFIRMED in source.** All three retarget paths in `WaiterPosPanel.tsx:59,84-86,278-287` are real. Minimal M3B fail-closed fix (pin cart to visit on first dish, disable fallback when non-empty, warning banner + discard action, re-check on send) closes all three paths. `order-acceptance.service.ts:137-146` confirms `F-NEW-03` blocks pending-order acceptance after release/expiry; shipping the D-04 fix together with minimal release in M3B prevents an unsafe intermediate workflow.
4. **Security, Concurrency & Migration Design:**
   - **Direct Claim (`POST /guest/sessions/claim`):** Visit row `FOR UPDATE`, bootstrap re-read, holder check including expired-unreleased (`D-03`), `one_approved_credential_per_session` DB backstop, Web Lock around bootstrap+claim, and pre-bootstrap settlement of unanswered attempts are sound.
   - **F-NEW-04 Deadlock Mechanism Independently Confirmed:** Although `menu-quotation.service.ts:101-111` sorts `uniqueMenuItemIds` before `ORDER BY id ASC FOR UPDATE`, guest order submission paths (`orders.service.ts:346,542`) pass `lockMenuItems: false` and insert `order_items`, taking FK `FOR KEY SHARE` locks on `menu_items` in unsorted order (`mig:20261213190000_m2c_ordering_engine/migration.sql:197`). Changing `FOR UPDATE` → **`FOR NO KEY UPDATE`** eliminates the conflict cleanly.
   - **Migration:** One additive migration in M3D (`CREATE SEQUENCE "order_display_number_seq" AS BIGINT START WITH 1`) is sufficient; `order_items.instructions` already exists. Verify Prisma 7.10.1 does not flag unmanaged sequence as drift in M3D.
   - **R04 Follow-ups:** `R04I-C-01` (warning placement, M3E), `R04I-C-02` (DB sequence numbering, M3D), `R04I-C-04` (late POS response after switch, M3E), `R04F-A13` (post-logout 401 noise, M3F) are accurately scoped.
5. **Verification & RAM-UPG-F01:** Deterministic PostgreSQL lock-view barrier plan avoids sleep/retry-to-green. Replacement table for admission tests preserves all CSRF, stale-visit, hijack, secrecy, and row-count assertions. `RAM-UPG-F01` (1 unexplained T3 `fetch failed`, 9/9 repeats passed) remains **OPEN** and scheduled for `M3-G-REG-04` (≥20 load repeats in M3G).
6. **Resource Integrity:** Read-only check confirmed `dineflow_ramanam` (`39` tables, `10` migrations), `dineflow_dev` (`27`), `dineflow_test` (`27`); `dineflow-m1a-postgres` (`5433`) Up/healthy (`2` tables in `databases-95.json`; table count not re-queried here without assuming credentials). Free space: C `54.93 GiB`, D `57.66 GiB`, F `53.79 GiB`. **Reminder:** C:/D:/F: share one physical disk; offline external backup copy remains an owner action.

## 2. Explicit Owner Decisions Awaited Before M3B Authorization
1. Approve/adjust **D-16** list — specifically whether to accept our recommendation upgrading **`F-NEW-07` from P3 → P2** (milestone stays M3F, or optionally M3D).
2. Confirm **D-11** (shared-IP claim rate limits; default 40/min per IP, 10/min per table) and **D-15** (evidence directory; default `docs/evidence/verification-runs/M3`).
3. Confirm whether to split **F-NEW-01 POS safety correction** as a standalone first PR/commit inside M3B before QR/claim work (recommended — see [M3B_READINESS_REVIEW.md](M3B_READINESS_REVIEW.md)).
4. Issue separate explicit authorization to start **M3B** on `Trupesh2`.
