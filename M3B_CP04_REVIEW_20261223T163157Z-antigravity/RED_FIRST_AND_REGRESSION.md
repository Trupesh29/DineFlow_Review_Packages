# M3B CP04 — Red-First, Regression & Financial Reconciliation

## 1. Red-First vs Candidate Comparison (`release-pending-orders.int.test.ts`)
- **Unmodified CP03 baseline (`ws-base`, `397f6091`):** **`22 failed | 31 passed (53)`**, 22.60s, **`0` timeouts** (`evidence/workflows/red-baseline.log`).
- **Candidate standalone (`ws`, clean DB):** **`53 passed (53)`**, 17.31s, exit `0` (`evidence/workflows/green-standalone.log`).
- **Independent 20× race repeats (`run-repeats.sh`):** **`53 passed (53)`** with **`23` cases × `20` = `460` counted runs** (+30 single-run cases = `490` lines), `0` anomalies, 123.77s, exit `0` (`evidence/int-races-20x-count.txt`, `evidence/workflows/int-races-20x.log`). Reconciled identically against author's `490` lines / `460` counted runs.

## 2. Full Candidate Suites (`evidence/candidate-suites.jsonl`)
- `pnpm install --frozen-lockfile`: exit `0` (10.9s)
- `prisma generate`: exit `0` (3.4s)
- `pnpm build`: exit `0` (24.6s)
- `pnpm typecheck`: exit `0` (13.7s)
- `pnpm lint`: exit `0` (8.6s)
- API unit: **`58/58`** (`9` files, 3.3s)
- Guest unit: **`90/90`** (`9` files, 12.9s)
- Operations unit: **`56/56`** (`7` files, 6.1s)
- Full 166-test API integration (`run-int-tests.mjs`): **`157/166` passed, `9` failed** (exit `1`, 160.9s) — **all 9 failures are `CP04-R-01`** (`bill: 22050n` vs hardcoded `16800n` because `m2c.int.test.ts:639-647` mutated `ram-item-rasam` `+5000n` paise without restoring it). **Zero product defects.**

## 3. Browser E2E & Financial Reconciliation
- `release-e2e.mjs`: **`6/6 PASS`** (`swap`, `decide`, `expired`, `stale`, `checkout`, `keyboard`)
- `claim-e2e.mjs`: **`9/9 PASS`** (`claim`, `race`, `tabs`, `nolocks`, `lost`, `r04`, `turnover`, `expired`, `widths`)
- Adapted `3-scenario.mjs` (`T1–T8`): **`8/8 PASS`**, **`8/8` exact financial match vs author/CP03** (`0` page errors, `0` HTTP 5xx).
- *(Unedited legacy specs requiring old admission remain expected to fail until CP05.)*

## 4. Prior Failures Preserved & Explicit `NOT_RUN`
- Preserved author's prior failed attempts in sealed `M3B_CP04_IMPLEMENTATION_20261223T154529Z-claude/evidence/failed` (`setup-wrong-import.log`, `red-run-with-slow-tests.log`, timeout runs under load), `@checkout` missing cashier confirm test fix, and initial uncounted repeat run.
- **Not run in this review:** `qr-e2e.mjs` / `spec-e2e.mjs` (unchanged CP02/CP01/M2 browser suites — author reported green), full M1/M2 gates (`M3G`), `RAM-UPG-F01` load repeats (`M3G`), physical phones/printed QR, response-time comparison, independent CP03 base negative control (`a30c4a6`), and actual staff UI recovery for `CP03-F-01`.
