# M3D Migration Blueprint Review (Static Only — Nothing Executed)

- **Prisma version:** `7.10.1` (`apps/api/package.json`).
- **Proposed additive DDL:**
  ```sql
  CREATE SEQUENCE "public"."order_display_number_seq" AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE CACHE 1;
  ```
- **No `IF NOT EXISTS`:** Fail closed if a foreign sequence already occupies the name.
- **No `OWNED BY`:** Prevents table/column changes from silently dropping or resetting the sequence.
- **LF line endings:** Pin migration file to LF to preserve checksum stability.
- **CP08 Mandatory First Experiment (Stop Condition):** Run on a **disposable** PostgreSQL database:
  1. Fresh replay + upgrade from frozen M3C (`10` → `11` migrations).
  2. `prisma migrate status` and `prisma migrate diff` from migrated DB to `schema.prisma`.
  3. If Prisma `7.10.1` reports the sequence as drift or proposes dropping it, **STOP** and escalate for architecture decision (do NOT add dummy models or suppress drift).
- **Cutover / Preflight Interaction:** Existing `claim-transition-preflight.mjs` checks exact migration count (`10` → `11`). Apply migration **before** running the new version's preflight (under separate `CP03-F-03` stop-all-first owner authorization).
- **Privileges (Hosted DB note for G06):** Separate least-privilege app roles require `GRANT USAGE ON SEQUENCE "public"."order_display_number_seq"`. No `GRANT` is needed on local owner role, but carry to hosting gate G06.
- **Backup/Restore:** Restoring DB data + sequence state together is safe; restoring data without sequence state requires operator-approved `setval` strictly above max existing `^ORD-[0-9]{6,}$` (never automatic on app startup).
- **Rollback (`M3-MIG-02`):** Old M3C application ignores the sequence and keeps writing `ORD-HHMMSS-nnn`, which cannot collide with `ORD-000001`.
