# IA04 — External Isolation Adapter, 4-Core Rule & Failure Provenance

- **Adapter audit (`C04/evidence/isolation/adapter.jsonl`):** `634` logged Docker invocations, **`0` refused**, **`2` hits** of `--cpuset-cpus=0-3` (exactly 1 per M1 stage 2 attempt: 1 failed Vite-lock attempt + 1 full passing restart). Scoped exclusively to the owned M1 stage 2 unit-test container; zero leakage to API runtime, T12, T3, or CP20 benchmarks.
- **Stale Vite preview locks (`C04/evidence/stale-locks.json`):** 4 scratch-only lock files removed before full restart:
  - `apps/guest` (PID `14880` — dead)
  - `apps/operations` (PID `11928` — dead)
  - `engineering/spikes/m1a/apps/guest-test` (PID `2972` — reused by Windows `svchost.exe` after restart)
  - `engineering/spikes/m1a/apps/operations-test` (PID `9232` — dead)
  - Zero active processes killed; zero main-repo files touched.
- **C03 inventory `"NO"` correction:** Confirmed as a C03 list-tool omission that excluded C02 in the second pass. Canonical rehash across all **67** M3 packages (`11,314` entries) confirms **`11,312` exact, `2` known historical incidents, `0` missing, `0` duplicates**.
