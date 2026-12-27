# State before the Windows restart (2026-12-25 21:47 UTC)
Done on candidate 94dbb8a8…: stop gate, browser spec, B-8, unit/static/harness, API normal and reverse order (372/372 each), M3 gate (second full run 647/647; first run 646/647, one unexplained 502), W0-W6, W8, W9, POLL, W2PAY, FLOOD, planted faults, NG-11.
Not done: T3 (20 + 10; the first attempt was stopped by the watchdog at 0.696 GiB before any repeat began), full M2 gate with embedded M1, T1-T8 with oracle, +1 paisa on T5, R04 mapping, placing, sealing.
After the restart: check protected containers run, fingerprint again (start times will differ), archive LATCH.json (copy in evidence/failed/t3-memory-stop), gate-up / env-up, T3, M2.
