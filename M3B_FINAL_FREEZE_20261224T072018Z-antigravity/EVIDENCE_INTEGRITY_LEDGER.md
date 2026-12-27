# M3B — Evidence Integrity Ledger

- **18 Prior M3 Sealed Packages:** **`4,494 / 4,494`** verified pre & post commit (`bad=0`, `miss=0`, `dup=0`).
  - `M3B_CP05_C02_20261224T044850Z-claude`: `859/859`, index SHA-256 `3dd6256d0b95de235e9023317d4f3ab4f32146d5b5a452dc339d5ebdc2831723`.
  - `M3B_CP05_C02_FINAL_REVIEW_20261224T064245Z-antigravity`: `153/153`, index SHA-256 `3f8a711bd56a1e06f4f52fc2d8c89204654e40eb14790aed644400a5fd890248`.
- **112 Acceptance Rows (`ACCEPTANCE_LEDGER.csv`):** `57` CP05 + `32` C01 + `23` C02.
- **Fresh Independent (C02 final review):** `780/780` race repetitions (`460` CP04, `60` CP05, `260` C01), `199/199` uncached API integration, `4/4` `m2a` isolation, `13/13` `order-number` standalone, `1/1` `@journey`, `10/10` gate controls, CP04 red-first `12` fail / `1` pass (`0` timeouts), `C5-IND-01` `26` fail / `2` pass.
- **Reused Independent (55 byte/LF-identical files from C01):** `576/576` 2-process orders, `398/398` other integration orders (`largest-first`, `smallest-first`), `212/212` unit tests (`58/91/63`), QR `7/7`, POS `9/9`, legacy `6/6`, claim `9/9`, release `6/6`, unadapted `T1–T8` `8/8` (`256,726` paise, `9` receipts, `0` unsettled), preflight `9` unit + `12` real-DB.
- **Author-Only:** Full live M3B gate `339/339` (`31/31` requirements), separate preflight `19/19`, pre-C01 red-first `12` fail / `1` pass.
- **Prior failed runs preserved honestly in their sealed packages.** No new regression runs executed during this commit-only freeze.
