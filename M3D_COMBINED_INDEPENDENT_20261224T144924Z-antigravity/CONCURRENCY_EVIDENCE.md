# M3D Concurrency Evidence

- **`shared-dishes.int.test.ts` (`FRESH_INDEPENDENT`):** `8/8 PASS` (`8s`).
- **Mutant `old-lock-for-update` (`FRESH_INDEPENDENT`):** Reverting `FOR NO KEY UPDATE` → `FOR UPDATE` in `menu-quotation.service.ts:110` was **NOTICED** (`exit 1`) by `shared-dishes.int.test.ts`.
- **Two-process uniqueness (`FRESH_INDEPENDENT`, `evidence/numbers/two-processes-ind.json`):** `4` rounds × `48` concurrent guest+POS orders = **`192` orders** across 2 API processes (with mid-run restart), `192` distinct display numbers, `lastNumber: 192`, `billsExact: true`, `0` unique violations, `0` deadlocks (`10s`).
- **Author 576-order run:** Retained as `AUTHOR_VERIFIED` (not promoted to independent).
