# M3B CP01 Independent Review (`F-NEW-01` POS Safety)

**Verdict:** `M3B CP01 INDEPENDENT REVIEW PASS — READY FOR OWNER COMMIT AUTHORIZATION`

*(Review only — NOT committed, NOT pushed, CP02 NOT started.)*

- **Base:** `Trupesh2` at `6f15076bfbf62ee243dd88793ddfbe07f1de7569` (tree `96ea2501bc8a4b93e69c51ba8dcd0a3b806d0310`)
- **Candidate:** `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx` (diff SHA-256 `ed6871f4c993d911ac12429b997bd2a050833c4500ab2f9f83e8c5b1addb4942`, exact match)
- **New Tests:** `WaiterPosPanel.draftVisit.test.tsx`, `tests/e2e/m3b/pos-draft-visit.spec.ts`

## 1. Independent Verification Results
- **Component Tests (`vitest run --cache=false src/features/waiter-pos`):** **26 / 26 PASS** (`7` `lostAnswer` + `19` `draftVisit`).
- **Typecheck & Lint:** `pnpm --filter @dineflow/operations typecheck` → exit `0`; `eslint apps/operations/src/features/waiter-pos` → exit `0`.
- **Isolated E2E — Corrected (`ops-corrected` built externally):** **9 / 9 PASS** (`path1`, `path2`, `path3`, `path3b`, `stale`, `lost`, `discard`, `access`, `widths`), exit `0`.
- **Isolated E2E — Original (`F:/DineFlow/apps/operations/dist`):** **4 / 4 FAIL** reproducing wrong-visit order submission on `path1`, `path2`, `path3`, `path3b`, exit `1`.
- **Cleanup (`env-down.mjs`):** Removed `dineflow-m3b-34612fdd-pg`, `dineflow-m3b-34612fdd-data`, `dineflow-m3b-34612fdd-net`; `remaining` empty, exit `0`.

## 2. Independent Challenges (1–6)
1. **Two quick floor changes:** `heldVisit` pins `draftVisit` while `cart.length > 0 || customizingItem || draftUnanswered`. Even back-to-back floor changes (`T5 OPEN -> CLOSING -> T6 OPEN` or `none -> T6`) keep `activeVisit` pinned to `T5` with `visitOpen === false`, disabling quote/confirm/select.
2. **Send-time check:** Client re-checks `stillOpen` against `['staff', 'floor']` cache + `onScreen.current.sessionId === sessionId` + payload equality before network call; server visit-row lock remains authoritative.
3. **Unanswered pin stuck check:** Waiter cannot get stuck — if `cart` is empty and `draftUnanswered` is set, `<select>` stays enabled and clears `draftVisit`; if `!visitOpen && cart.length > 0`, **Discard these dishes** clears `cart` and re-enables `<select>`.
4. **Late-answer guard:** `onScreen.current.sessionId === sessionId` in `submitPosMutation.onSuccess` and `checkMutation.onSuccess` is minimal and belongs in CP01 (prevents another visit's late response from corrupting the active cart).
5. **Unlisted behavior changes:** None found. (`quoteQuery` gating on `visitOpen` and `onError` floor invalidation are both documented and appropriate.)
6. **Disabled button dimming (proposed P3):** Agree — keep as a **separate P3** outside CP01.

## 3. Limits & Next Action
- Full M1/M2 gates not run. `RAM-UPG-F01` remains open (`M3-G-REG-04` in M3G).
- Awaiting separate owner authorization to commit CP01 on `Trupesh2` (and separately to start CP02).
