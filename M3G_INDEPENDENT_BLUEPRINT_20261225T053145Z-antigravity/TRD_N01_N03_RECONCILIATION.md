# CP20 — TRD N01–N03, Load Scenarios, Pool & Polling Review

- **TRD targets verified (`docs/blueprint/v0.2/TRD.md:79-83`):**
  - `N01`: 100 concurrent connected test clients
  - `N02`: p95 operational REST latency `< 500 ms` under agreed normal load
  - `N03`: p95 committed-change to receiving-client refresh `< 2 s` healthy network
  - **Status:** Listed under `"## Non-functional requirements / proposed tests"` — **not** registered M3G requirements. Owner decides via `OD-M3G-05`.
- **Unconditional inbox polling confirmed (`M3G-N-02`):** `apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx:54` runs `window.setInterval(..., 4000)` regardless of socket connectivity, opening a write transaction on each read (pending-order expiry). Measure first; zero change approved now.
- **10 proposed workloads (`W0`–`W9`, ~100 min):** Structurally sound; open-loop generation, separate read/write percentiles, minimum sample sizes (`>= 1,000` reads / `>= 400` writes for p95), SQL financial oracle after every run (`MG-38`).
- **Host resource risk:** Start threshold `>= 1.5 GiB` free RAM (`1.8 GiB` currently observed), abort `< 0.7 GiB` for 30s, strictly one heavy lane at a time. Recommend closing unrelated desktop apps before `W1–W6`.
