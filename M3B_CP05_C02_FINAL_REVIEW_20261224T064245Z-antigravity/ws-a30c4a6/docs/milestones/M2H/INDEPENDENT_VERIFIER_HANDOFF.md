# M2H — Independent Verifier (Codex) Handoff

## Handoff Target

- **Status:** `M2H IMPLEMENTATION VERIFIED — READY FOR INDEPENDENT CODEX ACCEPTANCE`
- **Branch:** `feat/m2f-exceptions-closure`
- **Application / test / harness candidate SHA:** `b557f417e8d34db0f647b8cfeef67c7614dbb4d7`
- **Docs-only descendant commit:** the commit immediately following `b557f41` (contains only `docs/milestones/M2H/**`)
- **Active dataset:** `ramanam` only (`dineflow_ramanam`)
- **Tags preserved (8/8 unchanged):** `m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`, `m2e-verified`, `m2f-verified`, `m2g-verified`
- **Tags NOT created:** `m2-verified`, `m2h-verified`

## Recommended Independent Review Priorities

1. Confirm `git diff --name-only b557f41..HEAD` contains only `docs/milestones/M2H/**` (no app/test/harness changes).
2. Review the commits between `6a4a8da890d3a818154bc6830bd54cfe97249bd4` and `b557f41` listed in [FINDINGS_MATRIX.md](FINDINGS_MATRIX.md), specifically:
   - `ece48f5` (Prisma `{ maxWait: 10_000, timeout: 15_000 }`)
   - `220f806` (outbox `nextAttemptAt` DB clock default)
   - `7ca9381` (verification Nginx `keepalive 32` + Node `keepAliveTimeout`/`headersTimeout`)
   - `ff58f84` (`m2c.int.test.ts` menu availability restoration + RT-01 query filter)
   - `b557f41` (`WaiterWorkspace.tsx` shared `['staff', 'orders', 'PENDING']` query key)
3. Verify [evidence/acceptance-manifest.json](evidence/acceptance-manifest.json), [evidence/smoke-manifest.json](evidence/smoke-manifest.json), [evidence/targeted-manifest.json](evidence/targeted-manifest.json), [evidence/financial-ledger.json](evidence/financial-ledger.json), [evidence/resource-reconciliation.json](evidence/resource-reconciliation.json), and [evidence/MACHINE_EVIDENCE_INDEX.json](evidence/MACHINE_EVIDENCE_INDEX.json).
4. Confirm `m2f_upgrade` (`20261217T153140Z-fe12082c`) reuse eligibility (`0` diffs in Prisma schema/migrations/`verify-m2f-upgrade.mjs`).
5. Record independent verdict (`AC-13`) prior to any owner-authorized freeze / tag (`AC-14`).

## Hard Stops Respected

- No `m2-verified` or `m2h-verified` tag created.
- No existing tag moved or deleted.
- No remote push, hosted CI invocation, deployment, or M3 work performed.
