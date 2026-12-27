# Owner-Approved Decisions & Retained Finding Dispositions

- **OD-E1–OD-E7:** Approved as implemented and independently verified.
- **IndexedDB-only atomic coordination (`IR01`):** Approved without Web Locks based on strict IndexedDB read-write transactions, dual-stored `TURN` counter, `crypto.getRandomValues` 128-bit IDs, and 20-round real-browser two-tab simultaneous Confirm passing on plain HTTP LAN `192.168.56.1`.
- **CP14-F-01:** Live price edits emit no realtime price event (`menu.service.ts:350` vs `:700`). Deferred to M3F/M3G scope decision; stale-price refusal and safe recovery verified.
- **CP12-F-03 & CP12-F-04:** Non-POS `crypto.randomUUID` and production `Secure`-only sign-in cookies remain release-blocking hosting obligations under `G03`/`G06`.
- **CP12-L-01:** Mixed-version M3D tabs bypass coordination. `CP03-F-03` real cutover must enforce stale-client retirement.
- **CP12-L-02:** Preserve idempotency records for open visits in any future cleanup job.
