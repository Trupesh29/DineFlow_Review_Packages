# M3B CP05 + CP05-C01 — Executive Decision

**Verdict:** **`CP05 + CP05-C01 CONDITIONAL — TARGETED CORRECTIONS OR ESSENTIAL VERIFICATION REQUIRED — NON-DEPLOYABLE`**

*(No product defect found in CP05 or CP05-C01. Zero edits, commits, staging, tags, pushes, migrations, dependency changes, or deployment performed in `F:\DineFlow`.)*

## Why `CONDITIONAL` (Honest, Strict Evidence Bar)
Every product-correctness test we executed passed cleanly on the first try — including **all 3 uncached full API integration orders (`199/199` × 3)**, **`number-repeats` (`260/260`)**, **`two-processes.mjs` (`576/576`, `0` violations, `0` deadlocks)**, **`verify-m3b-controls` (`10/10`)**, **`C5-IND-02` (`qr-e2e` `7/7`, `pos-draft-visit` `9/9`)**, and **unadapted `T1–T8` (`8/8` exact financial match)**.

We return **`CONDITIONAL`** solely because these bounded verification items were **not** completed cleanly in this independent run:
1. **`visit-journey-2` (`@journey`):** timed out at 30s waiting for `QR code for Table T5` (`evidence/workflows/e2e-journey-2.log`).
2. **Independent C01 red-first (`ws-cp04`):** exited without running tests because `apps/api/src/testing/guest-admission.ts` (added in CP05) was not overlaid onto `ws-cp04` (`evidence/red/cp04-order-number.txt`).
3. **Independent `C5-IND-01` (CP03 base `a30c4a6`), `460+60` non-C01 repeats, and `guest-claim`/`release`/`qr` → `m2a` pair-isolation reproduction:** `NOT_RUN` in this session (author evidence preserved and cited, not claimed as independent).
4. **Pre-existing `m2a` table-selection coupling** (disclosed by author: `guest-claim`/`release`/`qr` leave open visits on tables sorting before `T1`, breaking `m2a` when run directly before it). Needs explicit owner disposition or small test-only fix.

## Exact Candidate Provenance
- **Branch / Base:** `Trupesh2` / `d4c46dd31eadd984859d4cf5938c61ce4b09edf3` (tree `0fe43f00b7d94b92fa05879f87a01b89659bd9c2`, parent `397f6091f7710143020a668afdac48d2c8800f4c`)
- **Final Candidate Fingerprint:** `0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5` (**`40` modified, `17` added, `0` deleted = `57` files**; `57/57` exact on both `sha256Bytes` and `sha256Lf`)
- **All 15 Sealed Packages Verified:** **`3,160 / 3,160`** indexed files, `0` bad, `0` missing, `0` duplicates.

## Smallest Retest Contract to Reach `PASS`
1. Re-run `visit-journey` (`@journey`) with `GUEST_PUBLIC_BASE_URL` / normal boot readiness and confirm `1/1 PASS`.
2. Overlay `apps/api/src/testing/guest-admission.ts` onto disposable `ws-cp04` (and pre-C01 snapshot) to independently reproduce `1/13 pass, 12/13 fail`.
3. Run `C5-IND-01` against `a30c4a6` and record exact exit status & fail count.
4. Owner explicitly dispositions the pre-existing `guest-claim`/`release`/`qr` → `m2a` test coupling (fix `m2a` table selection or defer with explicit record).
