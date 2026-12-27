# M2H independent findings

The full committed acceptance command failed. These findings are limited to the demonstrated acceptance gaps; previously frozen M0–M2G functionality remains accepted within its verified scope.

## F-H01 — P1 — Intermittent proxied Kitchen GET returns HTTP 504

- **Reproduction:** Run the committed `pnpm verify:m2` default acceptance command. Parent `20261221T042529Z-8e58b14d` exited 1. Child isolated T1 `20261221T044301Z-0ac6f4d0` observed one browser `504` on `GET /api/v1/kitchen/stations/:stationId/tasks`; the zero-5xx assertion at `tests/e2e/m2g/m2g-scenarios.spec.ts:52` failed. The route is served through `infrastructure/verification/nginx-http.conf.template:9-25`. That template is a relevant boundary, not a proven root cause.
- **Expected / observed:** No unexpected 5xx in the six-role workflow. T1 business controls and ₹441.00 settlement passed, but the browser received a real 504 and the child/parent final status is FAIL. Isolated T2–T8 did not run.
- **Impact:** Intermittent Kitchen task refresh can fail, weakening connected-operations reliability and blocking AC08/AC13. The earlier historical M2H 504 and this fresh recurrence prevent treating it as a unique harmless event.
- **Diagnosis:** The child API logged 249 completed HTTP requests, zero API 5xx, maximum handler duration 630 ms; its 13 Kitchen tasks GETs returned 9×200 and 4×304, maximum 135 ms. PostgreSQL containers stayed healthy with restart count zero. Nginx upstream error/access timings were not retained, so connect timeout, stale upstream reuse, Docker NAT, and other proxy-path explanations remain hypotheses. See `HTTP_504_DIAGNOSIS.md`.
- **Required correction / retest:** Preserve Nginx error/access and upstream timing/request-correlation evidence in the disposable runner, reproduce under the same role-polling load, fix the identified path without weakening zero-5xx checks, then rerun the complete committed acceptance command and require T1–T8 and cleanup to pass.

## F-H02 — P1 — Requirement matrix omits failed isolated-scenario gate

- **Reproduction:** The same failed parent's `coverage-matrix.json` reports `VERIFIED_FRESH: 50`, `mandatoryBlockingGapsCount: 0` while its `manifest.json` reports `status: FAIL`, `m2g_isolated_scenarios: FAIL`. No entry among the 52 requirements in `docs/milestones/M2H/requirements-registry.json` binds `m2g_isolated_scenarios`. `scripts/verification/m2h/requirements-registry.mjs:173-204` computes disposition only from configured bindings.
- **Expected / observed:** A failed mandatory isolated-scenario gate should prevent an all-mandatory-verified coverage claim. The controller correctly returned exit 1; the row summary nevertheless says all 50 mandatory requirements were freshly verified.
- **Impact:** The machine matrix can mislead a freeze review even though the top-level command fails closed. `REQUIREMENTS_COVERAGE.md` gives corrected independent scoped dispositions (46 fresh, 2 mixed, 2 partial, 1 approved deferral, 1 manual pending).
- **Required correction / retest:** Bind the isolated T1–T8 gate to affected requirements or introduce an explicit global mandatory coverage gate. Add a negative control that fails an isolated child and asserts the matrix cannot report all mandatory rows verified. Keep the top-level nonzero exit on failure.

## UX observation — P3, non-blocking

At 390px, keyboard tabbing reaches the last guest category, “Ayyoo Beverages,” but 54px of its button is beyond the horizontal strip's right edge (`lastRight=428`, `stripRight=374`). Explicit strip scrolling makes it fully visible; Enter filters to all nine corresponding dishes. At 320px, keyboard focus reveals it fully. The Waiter Requests section is reachable by four tabs at 320px and opens with Enter. This is a bounded focus-visibility refinement for a later UI pass, not a lost control or an M2H freeze blocker. See the final `targeted-mobile-reachability-20261221T044856Z-dd0f0657.json`; the earlier probe failures remain preserved as diagnostic-script mistakes.

## Resolved environmental incident, not an application finding

The first full command `20261221T040944Z-45b516c0` failed at M1 Stage 5 when Docker Desktop restarted and HTTP browser navigation returned `ERR_CONNECTION_REFUSED`. Its cryptographic cleanup secret was lost with the process. The owner approved exceptional cleanup of exactly three databases after baseline-absence and resident-marker checks; their proof preimages were **not** revalidated. The recovery run passed complete M1 with ownership-aware cleanup. Baseline resources, protected rows/schema, historical artifacts and tags remain unchanged.
