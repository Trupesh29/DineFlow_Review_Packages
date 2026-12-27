# M3B CP05-C02 — Coverage Disposition (Fresh vs Reused Independent vs Author-Only)

## Fresh Independent Runs (This Review — Candidate `110ce1fa...`)
- `m2a-isolation-c02` (`alone`, `claim-m2a`, `qr-m2a`, `release-m2a`): **4/4 PASS** (`exit=0`).
- `order-number` standalone: **13/13 PASS** (`exit=0`, 20s).
- `number-repeats` (`13 × 20`): **260/260 PASS** (`exit=0`, 201s).
- `races-cp04-20x` (`23 × 20`): **460/460 PASS** (`exit=0`, 490 counter lines).
- `races-cp05-legacy` (`3 × 20`): **60/60 PASS** (`exit=0`, 20 each). **Total fresh races = `780/780 PASS`.**
- `@journey`: **1/1 PASS** (`exit=0`, 7s, `121` trace requests, `16` expected `401`, `0` 5xx, `0` API errors).
- C01 red-first on CP04 `d4c46dd` (+ `menu-fixture.ts`): **1/13 pass, 12/13 fail, 0 timeouts**.
- `C5-IND-01` (`guest-claim.int.test.ts` on `a30c4a6`): **2/28 pass, 26/28 fail**.
- Uncached full API integration (`run-int-tests.mjs`): **17 files, 199/199 PASS** (`exit=0`, 146.74s).
- `verify-m3b.test.mjs`: **10/10 PASS** (`exit=0`).

## Reused Valid Independent Evidence (55 Files Identical to C01 `0a858fc0...`)
- Static/unit: `install`, `prisma generate`, `build`, `typecheck`, `lint`, API unit `58/58`, Guest unit `91/91`, Operations unit `63/63`.
- Two-process concurrency: `576/576` orders (`288` QR + `288` POS, `576` distinct, `0` violations, `0` deadlocks, `billsExact: true`).
- Other uncached API integration orders: `largest-first` `199/199`, `smallest-first` `199/199`.
- Preflight: `9/9` unit, `12/12` real-DB cases (`AUTHOR_ONLY`: C02's separate `19/19` preflight matrix).
- Browser suites: `legacy-first-order` `6/6`, `claim-e2e` `9/9`, `release-e2e` `6/6`, `C5-IND-02` (`pos-draft-visit` `9/9`, `qr-e2e` `7/7`), unadapted `T1–T8` `8/8` (`256,726` paise, `9` receipts, `0` unsettled).

## Author-Only / Remaining Later-Milestone Obligations
- Full `verify-m3b.mjs` live run (`339/339`, `31/31`): **AUTHOR_ONLY** (all underlying suites independently verified).
- Pre-C01 red-first (`b8d60133`): **AUTHOR_ONLY** (`1/13 pass, 12/13 fail`; CP04 `d4c46dd` red-first was independently verified `1/13 pass, 12/13 fail`).
- Inherited milestones: `D-08` sequence/`ORD-000123` (M3D), `R04I-C-04` (M3E), `R04F-A13` & `F-NEW-08` (M3F), `RAM-UPG-F01` / `M3-G-REG-04` + full M1/M2 gates + load + physical phone/QR + response time (M3G), `G05-REQ-11` (M4), **M3C privacy restriction** (`guest.revoked` outbox `reason`), and **real DB cutover** (`CP03-F-03`).
