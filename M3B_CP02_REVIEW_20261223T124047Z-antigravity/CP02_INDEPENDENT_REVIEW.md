# M3B CP02 Independent Review (Permanent QR Management)

**Verdict:** `M3B CP02 INDEPENDENT REVIEW CONDITIONAL — ONE P3 TEST-STABILITY FLAKE (event_outbox) & OWNER DECISION ON GUEST_PUBLIC_ADDRESS_PERMANENT`

*(Review only — **not committed**, **not pushed**, **CP03 not started**, author packages untouched.)*

- **Base:** `Trupesh2` at `95f8ef713cd042d4f56b2e807b2616c0affb8657` (tree `9e0555cb39e72f9f8ff0a08884882c366b963e87`)
- **Author Package Verified:** `M3B_CP02_20261223T115635Z-claude` (`186/186` SHA-256 OK, `0` bad, `0` missing)
- **Candidate Checksums Verified:** Diff SHA-256 `65297125d2cff4943057fc3c1de3d64ea54fae97b3c9d2b2156d5952362fe797` (exact match); **11/11** modified and **5/5** added file hashes exact match; **1,118** historical untracked files intact (`6944461c...`).

## 1. Independent Verification Results (Isolated Workspace `ws`)
| Check | Result | Notes |
|---|---|---|
| `pnpm install --frozen-lockfile` | **PASS** (`+1`, `qrcode.react@4.2.0`) | `pnpm-lock.yaml` adds 12 lines only (`ISC`, zero runtime deps, peer React 16.8–19) |
| Builds (`contracts`, `api-client`, `api`, `operations`) | **PASS** | Built strictly in isolated scratch workspace |
| Original CP01 `qr-management.int.test.ts` | **7 failed / 6 passed (13)** | Reproduces `F-NEW-05` & missing `qrUrl`/`guestAddress` |
| Operations component tests (`vitest run`) | **41 / 41 PASS** | Includes `26` CP01 + `9` `TablesAndAreasPanel` |
| API unit tests (`@dineflow/api test`) | **51 / 51 PASS** | Includes `17` `guest-address.unit.test.ts` |
| Full API integration suite (`tools/int.sh`) | **81 passed / 1 failed (82)** | **Finding CP02-R-01 (P3):** `qr-management.int.test.ts:149` saw `event_outbox` hash change (`1:fa65124d...` → `1:b0f188cd...`, still `1` row) because background `OutboxDispatcherService` updated dispatch state on the pre-existing `session.opened` row between snapshots. Rotation returned `409 TABLE_HAS_ACTIVE_VISIT` with zero domain mutations. |
| QR Browser E2E (`qr-e2e.mjs` + `jsqr@1.4.0` decoder) | **7 / 7 PASS** | `test`, `permanent`, `print`, `rotate`, `states`, `missing`, `reach` |
| CP01 Spot Check (`spec-e2e.mjs`) | **3 / 3 PASS** | `path1`, `path3b`, `lost` |
| M2 Scenario T1 (`3-scenario.mjs T1`) | **PASS** | `9s`, `EFFECTIVE CASH 44100`, `pageErrors: []`, `http5xx: []` |
| Cleanup (`env-down.mjs`) | **PASS** | `dineflow-m3b-fd49c166-{pg,data,net}` removed; `remaining` empty |

## 2. Independent Findings & Challenges
1. **CP02-R-01 (P3 — Test Stability):** `qr-management.int.test.ts`'s `everything()` snapshot hashes full `event_outbox` rows including background dispatcher status/timestamp fields, causing a timing flake on `409` refusal checks (`81/82` instead of `82/82`). **Recommendation:** Either accept as documented P3 deferral or exclude dispatcher-updated columns/flush outbox before `before` snapshot.
2. **Proposed D-07 Detail (`GUEST_PUBLIC_ADDRESS_PERMANENT`):** Well-designed fail-safe default (`false`; missing URL returns `null` / no QR; HTTPS required; `permanent=true` rejects loopback, IPs, single-label names, `.local`; error messages never echo raw URL). **Requires explicit owner approval** because it is an author design choice extending D-07.
3. **Lock Order & Active Visit Guard (`rotateTableQr`):** `SELECT id FROM restaurant_tables ... FOR UPDATE` before `diningSession.count({ status: { in: ['OPEN', 'CLOSING'] } })` matches session open/close/clean lock ordering. Audit log omits `qrIdentifier`.
4. **Optional Rotation `reason` in API:** Preserves backwards compatibility with M2A callers while UI requires it — acceptable trade-off (owner may tighten later if desired).
5. **Remaining Limits:** Physical phone scans, paper prints, real print dialog, long table/area name browser tests, and full M1/M2 gates were **NOT RUN**. `RAM-UPG-F01` remains open (`M3-G-REG-04` in M3G).
6. **Before Owner Operational Use:** Remember repo root `node_modules` / `dist` were not mutated; run `pnpm install --frozen-lockfile` and `pnpm build` only when deploying/using CP02 locally, and set `GUEST_PUBLIC_BASE_URL` in `.env`.
