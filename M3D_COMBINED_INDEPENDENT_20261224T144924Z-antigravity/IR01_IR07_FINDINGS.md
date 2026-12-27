# IR-01 through IR-07 Findings & Dispositions

No P0, P1, P2, or P3 defects are open.

- **IR-01 / IR-02 (Migration & sequence integrity):** `PASS`. Single additive LF-pinned DDL (`CREATE SEQUENCE "public"."order_display_number_seq" AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE CACHE 1;`). `prisma.config.ts` invokes `order-sequence-preflight.mjs` before every `migrate deploy`/`dev`. Collision `ORD-000005` refused (`exit 1`, history stayed at `10`). **Documented trust boundary:** once `_prisma_migrations` marks the migration applied, the preflight returns `READY` without checking whether the sequence was later dropped manually; runtime catches `42P01` and fails closed with `503 ORDER_NUMBER_UNAVAILABLE`.
- **IR-03 (Test isolation):** `PASS`. `iso-check.mjs` proved `connectionReaches (7722883243208085538) === dockerExecReaches !== sharedServer (7718487499481497634)` and `writableSessionRefused: true`. Zero writes to protected servers.
- **IR-04 (Allocator & concurrency):** `PASS`. `order-number` `18/18`, `shared-dishes` `8/8`, `two-processes` `192/192` distinct across 2 API processes + mid-run restart, `0` deadlocks, `0` unique violations. Mutants `old-lock-for-update` and `truncate-over-6-digits` both `NOTICED`.
- **IR-05 (Guest workflow & notes):** `PASS`. `note.unit` `20/20`, `guest-notes` `9/9`, guest units `100/100`, E2E `@notes`, `@states`, `@menu` all `PASS`. Mutant `raw-note-no-strip` `NOTICED`.
- **IR-06 (Kitchen station availability):** `PASS`. `kitchen-availability` `10/10`, ops units `72/72`, E2E `@soldout` `PASS`.
- **IR-07 (Evidence integrity):** `PASS`. `41/41` M3 packages (`6,888` entries) verified with `0` missing, `0` duplicates, and ONLY the known benign indentation mismatch in `M3C_FINAL_FREEZE/RESOURCE_RECONCILIATION.md`.
- **Carried older P4 findings (unchanged):** `C08-F-01` (Prisma proposes renaming one M2F FK with a long name), `C09-F-01` (unknown `status` in `GET /staff/orders` ends as 500).
