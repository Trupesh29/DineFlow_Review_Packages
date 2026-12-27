# Claude Code Handoff — DineFlow M3G CP20 (Load, Polling & Performance)

- **Authoritative Base Commit:** `beb3b47b379e21687d1478543e3df8e6305237c8`
- **Tree SHA:** `689a3a2b7f87a32e811038a1ea355d4be40ea32a` (exact equivalent of C04 scratch commit `6795f6fa6ed4837d9c455ed21f38303cc2e14b8a`)
- **Branch:** `Trupesh2` (clean tracked/index, `1,118` historical untracked, `11` tags)
- **CP19 Freeze Package:** `F:\DineFlow-Review-Packages\M3G_CP19_CONTROLLED_FREEZE_20261225T102406Z-antigravity`

## Mandatory Prerequisites Before Running `W0–W9`
1. **Validated `0.7 GiB` RAM watchdog (external tooling only — NO repo edits):** Prove with a negative control that the watcher actually aborts if free RAM breaches `0.7 GiB`. Do NOT carry over the C04 one-time retrospective waiver.
2. **NO 4-core CPU cap:** Do **NOT** carry forward the M1 stage 2 `--cpuset-cpus=0-3` rule into CP20 benchmark workloads.
3. **Owned disposable PG17 & isolation proof:** Distinct `system_identifier`, refused writable protected targets, before/after 95-table DB fingerprint.
4. **Hard correctness invariants + SQL financial oracle (`MG-38`) after every load run.**
5. **No product edits, no commits, no pushes, no tags.** Measure `M3G-N-02` (4s inbox poll) and `M3G-N-04` (error log) without modifying code.
6. **Preserved obligations:** `CP21` (16 manual / 13 physical phones), `D-C02`, `C06-F-03`, `M3H`, `M4 G05-REQ-11`, `Q01`, `CP03-F-03`, `CP12-L-01`, `CP12-L-02`, hosting `G03`/`G06`, P4 (`C08-F-01`, `C09-F-01`, `M3F-N-06`, `M3F-N-07`), Firefox/Safari/tablet limits.
