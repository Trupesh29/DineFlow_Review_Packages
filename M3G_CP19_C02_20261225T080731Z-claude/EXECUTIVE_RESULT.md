# M3G CP19 C02: gates on a scratch commit

**M3G CONDITIONAL — ESSENTIAL VERIFICATION REQUIRED — NON-DEPLOYABLE**

Commit `6795f6fa6ed4837d9c455ed21f38303cc2e14b8a`, only in the throw-away copy: frozen `74c0753` plus the one line proven in C01. The owner allowed this commit there. The repository does not contain it.

| Gate | Result |
|---|---|
| Whole M3 gate | **647 of 647** |
| 55 frozen requirements bound to its checks | 55 of 55 |
| Reverse-order stage of the M2 gate, which failed before | **pass**, 9 files, 56 tests |
| **Whole M2 gate with M1 inside** | **NOT_RUN** |

**Why M2 was not started:** one step needs about 4 GiB of free memory. There were 2.7 to 2.9 GiB. Four starts in CP19, at up to 3.35 GiB, were stopped by the memory watch. A fifth would have ended the same way.

**What is known about M2:** every stage has passed alone, on `74c0753` or on this commit, except stage 2 of M1. That is not a full gate. M3-REG-01 stays open, CP19 has not passed, CP20 was not started.
