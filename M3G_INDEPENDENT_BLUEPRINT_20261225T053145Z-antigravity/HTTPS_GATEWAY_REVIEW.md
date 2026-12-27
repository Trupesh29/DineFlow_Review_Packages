# CP21 — HTTPS WebSocket Gateway & Physical Phone Plan Review

- **`M3G-N-01` CONFIRMED:** `infrastructure/verification/nginx-https.conf.template` (lines 1–38) has **zero `location /socket.io/` proxy block**. Phones routed through that template will receive zero live Socket.IO updates, breaking `PH07` and `PH13` for harness reasons.
- **Mitigation:** External owned HTTPS test gateway forwarding `/`, `/ops/`, `/api/v1/`, and `/socket.io/` (with `Upgrade`/`Connection` headers) to `127.0.0.1` API/PG17, binding only one owner-approved private-network port for the test window.
- **16 manual checks (`M3-MAN-01`):** `13` mandatory on real phones (`PH01–PH07`, `PH09–PH13`, `PH15`); `3` eligible for browser automation (`PH08`, `PH14`, `PH16`). `M3-PH12` is one check (old phone isolation), not shorthand for all 16.
- **Certificates:** Option A (self-signed) for Android; Option B (owned temporary CA installed & removed afterwards) if an iPhone participates. Never bypass TLS validation globally.
- **Limits:** Desktop emulation never substitutes for physical phone checks; untested OS/browsers must be reported `NOT_TESTED`.
