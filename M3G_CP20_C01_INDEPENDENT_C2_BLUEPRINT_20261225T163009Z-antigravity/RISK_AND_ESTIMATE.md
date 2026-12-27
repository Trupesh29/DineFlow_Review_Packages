# Risk and Effort Estimate (Reassessed)

## Key Risks
1. **Multi-phone / multi-process saturation (Residual under `C2-a` / `C2-a+S`):** Per-process caps (`3` guest / `4` staff) guarantee single-phone & single-terminal safety on a 10-connection pool in single-instance SGP deployment, **but** 4+ distinct valid phones held simultaneously (or `N` API processes sharing one DB pool) can still exceed 10 connections. Requires hosting-layer edge rate limiting for production scaling.
2. **Invalid-cookie spray:** Pre-DB `tokenHash` bucketing cannot distinguish fake cookies from valid ones. Documented as requiring hosting IP rate limiting.
3. **Browser draft gaps:** `billing-live.spec.ts` is unrun and lacks legacy `409 PAGE_RELOAD_REQUIRED` and payment-during-burst checks.
4. **Watchdog test race:** `1800 ms` fixed wait in `watchdog-test.mjs:7` left 3/21 checks unrun in C1. Must pass 21/21 before next runtime.
5. **Slow-host `2000 ms` lock timeout:** Legitimate waits rarely exceed `100 ms`, but extreme CPU pressure could trigger safe `503 VISIT_BUSY` retries.

## Independent Time Estimate (Remaining Work)

| Phase | Author Estimate | Independent Reassessment | Notes |
|---|---:|---:|---|
| C2 (`C2-a+S` or `C2-a`) + unit/int tests + 3 probes × 5 | 45–80 min | **60–100 min** | Includes response-lifecycle release tests & red control |
| Watchdog fix (21/21), `billing-live.spec.ts` additions, `B-8` 9k/10k/50k | 40–70 min | **55–90 min** | Adds legacy 200/201 browser check + payment-during-burst |
| `W0–W9` + polling + `T1–T8` SQL oracle | 1h50–2h30 | **2h00–3h00** | Full 60s W1 drain + W9 RSS cap |
| Full M1/M2/R04/M3 gates | 55–80 min | **65–95 min** | Single-lane, detached scratch commit |
| Seal & handoff | 20–30 min | **25–35 min** | — |
| **Total Author** | **~4.5–7.0 h** | **~5.5–9.0 h** | Excludes independent Antigravity acceptance, commit, and CP21 physical testing |
