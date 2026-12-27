# Prioritized Improvement Plan

## Final R03 disposition — 2026-12-14

R03-F001 and R03-F003 are closed by the accepted source commit. R03-F002 remains a documented non-blocking residual risk: the historical slow-run failure was not reproduced in two final complete integrations or the targeted M2D-before-M2C fixture-order probe, but three PostgreSQL `client.query()` deprecation warnings persist. The exact tests and evidence are in [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md).

No required R03 correction remains open. Do not treat this as authorization to start M2E; separate milestone authorization and owner acceptance still govern that work.

## Historical priorities before final stabilization (superseded)

This table supersedes the preliminary F001 migration recommendation below. Persistent Ramanam is now at the approved current migration set; the remaining blocker is reproducible `.env` loading and local proxy readiness.

| Order | Finding | Required stabilization | Acceptance evidence |
|---:|---|---|---|
| 1 | R03-F001 (P1) | Make the documented local API startup load the ignored `.env` and fail clearly once when configuration is missing; remove/guard the `dineflow_dev` fallback for normal development. Keep `TEST_DATABASE_URL` separate. | From a fresh PowerShell shell with `.env` only, `pnpm dev:api` starts against `dineflow_ramanam`; health ready is 200; guest/ops routes and the intended same-origin proxy are reachable. |
| 2 | R03-F003 (P3) | Make Owner Menu catalog fit or scroll within its own content region at narrow widths, keeping Availability actions discoverable. | Browser checks and screenshots at 320, 390, 768, 1024, 1440, 1920; no page-level horizontal overflow obscuring controls; keyboard and touch reachability. |
| 3 | R03-F002 (P2) | Investigate the intermittent slow integration retry/fixture failure with controlled diagnostics. | Repeated full `pnpm test:int` runs under representative constrained load; retry count deterministic; no FK residue/timeouts; preserve all assertions. |

No stabilization change was made or approved in this review.

## Correct before M2E

| Finding | Scope | Benefit / acceptance | Regression risk | Dependencies | Effort |
|---|---|---|---|---|---|
| R03-F001 | Confirm Ramanam local target and migrate the development DB using the approved procedure; document startup env | Clean start reaches API `/health/ready`, guest, ops and proxy on current source; migration count is current; inspect/readiness stays on Ramanam | Existing development data/schema upgrade | Owner confirms backup and target | Small |
| R03-F002 | Reproduce outbox retry variance under constrained load and separate dispatcher timer from assertion | Repeat full suite with deterministic retry count, no fixture residue or timeouts | Avoid masking legitimate at-least-once retry behavior | None | Small |

## Schedule in future approved work

- Cashier finalization, payment recording and receipts in M2E per approved financial policy; no gateway.
- Exception/recovery flows in M2F per G05.
- Usability refinements (duplicate banners, navigation, kitchen ticket hierarchy and touch-target checks) in R03 follow-up/M3/M4 after visible walkthrough.
- Restaurant Pulse and analytics remain later scope; use existing event/domain records and explainable rules only.
- Update current docs index/status so it links M2D freeze while retaining historical reports. Small; do not rewrite history.

No architecture replacement or new infrastructure is justified by evidence in this review. Relative effort is qualitative, not an estimate commitment.
