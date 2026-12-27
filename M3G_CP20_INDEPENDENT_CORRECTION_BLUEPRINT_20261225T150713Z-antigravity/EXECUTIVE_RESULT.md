# DineFlow M3G CP20 — Independent Evidence & Correction Blueprint Review

**Verdict:** `M3G CP20 INDEPENDENT EVIDENCE AND CORRECTION BLUEPRINT REVIEW COMPLETE — READY FOR OWNER ARCHITECTURE DECISION — NO IMPLEMENTATION AUTHORIZED`

> Strictly read-only review. **NO** implementation, **NO** runtime tests, **NO** builds, **NO** installs, **NO** DB connections (`db fingerprints: NOT_RUN`), **NO** staging/commits/tags/pushes/deployments/cutovers, **NO** CP21/M3H/M4 work. `Software Engineering Intelligence` skill is not installed in this environment.

## Immutable Baseline & Evidence Integrity
- **Repository:** `F:\DineFlow`, branch `Trupesh2`
- **Frozen CP19 HEAD:** `beb3b47b379e21687d1478543e3df8e6305237c8` | **Tree:** `689a3a2b7f87a32e811038a1ea355d4be40ea32a` | **Parent:** `74c0753fde932b77abf9ebde396745a9d883c6dc`
- **Working state:** `0` modified, `0` staged, `1,118` historical untracked (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`), `11` annotated tags
- **Prior M3 sealed packages:** **`71` packages, `12,284` entries, `12,282` exact, `2` acknowledged historical 4-space indentation incidents, `0` missing, `0` duplicates**
- **Docker note:** 2 external DataObservability containers (`dop-postgres`, `dop-redis`) and 1 extra network (`7` vs `6`) present; left completely untouched.

## Executive Assessment (`R01`–`R06`)
- **`R01` CP20 evidence audit:** Confirmed all reported figures in `M3G_CP20_AUTHOR_20261225T102936Z-claude` (`AUTHOR_VERIFIED`): `W1` p95 read `186 ms`/write `116 ms`/screen `415 ms`, `W2` burst `32–52 s` (corrected `49–86 s` after first order), `W3` recovery `4.6–5.0 s`, `W4` `24` payments/receipts exact, `W5` `20 min` / `+10 MiB`, `W6` `300` clients `< 500 ms` (`400` → `7.2 s`, `0` 5xx), `W8` `8/17/11/14/14` staff-only 500s (`50/50` other-table phone reads passed), `W9` JS heap `256 MiB` (process RSS `311 MiB`).
- **`R02` Part A (`M3G-N-13`, P2 — confirmed architecture gap):** `ARCHITECTURE.md:111, 128` explicitly mandates scoped/coalesced invalidation. Single-flight + trailing dirty flag (`coalescedRefresh.ts`) without fixed debounce is recommended.
- **`R03` Part B (`M3G-N-14`, P2 — confirmed contract gap):** `API_CONTRACTS.md:11` explicitly mandates capped history pagination & allowlisted filters (`billing.controller.ts:46-48` currently throws raw `ZodError` → `500`!). Separate `view=active` / `view=history` (`limit=50`, stable `(updatedAt, id)` cursor) with server-authoritative all-time summary.
- **`R04` Part C1 (`M3G-N-15`, recommend P2):** `prisma.service.ts:15-22` has `connectionTimeoutMillis: 3000`, `timeout: 15_000`, **no `lock_timeout`**. Setting `lock_timeout: 2000ms` + `503 VISIT_BUSY` / `SERVICE_BUSY` is approved **with an explicit caveat**: 10 concurrent waiters can still occupy all 10 connections for up to 2 s — add a staged stop gate for `W8` and the 60-concurrent-order single-phone test (escalate to C2 if needed).
- **`R05` Part D (`M3G-N-04`, P3):** Confirmed `http-exception.filter.ts:1-46` silently discards all non-`HttpException` causes. One redacted structured error line (`api.unexpected_error`) with `requestId` closes it cleanly.
- **`R06` Scope & Estimate:** Recommend **`A + B + C1 + D`** (`16` paths: `9M + 7A`, zero schema/migration/dependency/pool changes), realistic estimate **5.5–9.25 hours** author execution.
