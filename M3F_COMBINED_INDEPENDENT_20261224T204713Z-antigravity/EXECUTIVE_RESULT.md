# DineFlow M3F — Combined Independent Acceptance Result (CP15–CP18)

**Verdict:** `M3F COMBINED INDEPENDENT ACCEPTANCE PASS — READY FOR OWNER FREEZE DECISION — NON-DEPLOYABLE`

> Note: Independent acceptance review only. Zero repository edits, staging, commits, tags, pushes, deployments, cutovers, protected DB writes, or M3G/M3H/M4 work. `Software Engineering Intelligence` skill is not installed in this environment.

## Immutable Baseline & Candidate Provenance
- **Repository:** `F:\DineFlow`, branch `Trupesh2`
- **Frozen parent M3E:** HEAD `29a261535d981439c787ab9e976a36fe10792052`, tree `886229cf0a0edea67c9f1c0ffde87c5527686d66`, parent `04330d63f816b9db25a640db4afb5faef3447f8b`
- **Candidate digest:** `2b7c269b400dc6c18e679fd3dc9f64abc7c035e1cb25243319e4dfd1d867aa46` (`28` modified + `15` added = `43` distinct paths, `0` deleted, `0` staged, `0` mismatches)
- **Historical untracked / tags:** `1,118` paths (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`), `11` annotated tags
- **Prior M3 sealed packages (incl. 5 M3F author packages):** `58` packages, `9,739` entries, `9,737` exact, `2` acknowledged benign historical 4-space indentation incidents, `0` missing, `0` duplicates

## Fresh Independent Verification Summary
| Lane | Scope | Result |
|---|---|---|
| Build & offline install | `F:\DineFlow-m3f-ind-scratch` (clean HEAD + 43 files) | **PASS** (offline install, `prisma generate`, `pnpm build` 6/6) |
| Isolation proof | `dineflow-m3b-cp05-cf3eb003-pg` vs shared `5435` | **PASS** (`writableSessionRefused: true`, distinct `system_identifier`) |
| API integration (R1/R2 core) | `receipt-number` (12), `order-races` (8), `m2e` (5), `menu-events` (11), `route-access` 89×9 (5) | **PASS `41/41`** (`115s`, `0` failed, `0` notRun) |
| Operations & Guest unit tests | `apps/operations` (14 files, 170 tests) + `apps/guest` (11 files, 100 tests) | **PASS `270/270`** (`13.37s` + `15.17s`) |
| Clean `MF-23` mutant proof | Drop epoch check in `guestPrivacy.ts` → expected fail → byte-exact restore → green | **PASS** (`caught: true`, `restoredExact: true`, `greenExit: 0`) |
| Real-browser M3F E2E | `checkout-payment` (3), `menu-live` (6), `sign-out` (5), `role-colours` (2) | **PASS `16/16`** (`0` retries) |
| Fresh T1–T8 financial regression | Unmodified T1–T8 + `financial.mjs` | **PASS `8/8`** (`8/8` equal CP03 & CP04, `256,726` paise, `9` receipts) |
| Financial oracle & negative control | `oracle.mjs` clean + `+1 paisa` T5 mutation | **PASS** (`EXACT` clean, `DIFFERS` caught `+1 paisa` on T5) |

## Items for Owner Ratification at Freeze
1. **No `"Back to work"` button after failed sign-out (`M3F-N-02`):** Independently endorsed as **strictly safer** for shared restaurant tablets (retry-only prevents bypassing an unrevoked server session).
2. **`M3F-N-07` (cross-restaurant `reconcileStaffPosOrder` returns `NOT_COMMITTED`):** Independently classified **safe P4** (zero data leakage, zero mutation, anti-enumeration).
3. **Six author-defined negative controls (`MUTATION_LEDGER.csv`):** All six (`MF-12`, `MF-14`, `MF-33`, `MF-37`, `MF-38`, `NC-41`) audited and accepted as non-vacuous complements to the 35 sealed controls.
