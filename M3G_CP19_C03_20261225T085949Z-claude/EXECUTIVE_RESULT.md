# M3G CP19 C03: fifth start of the M2 gate

**M3G CONDITIONAL — ESSENTIAL VERIFICATION REQUIRED — NON-DEPLOYABLE**

Scratch commit `6795f6fa6ed4837d9c455ed21f38303cc2e14b8a`, tree `689a3a2b7f87a32e811038a1ea355d4be40ea32a`, only in the throw-away copy.

**Stopped by the memory watch, after a restart of Windows.** Free memory at the start 3.55 GiB, lowest 0.34 GiB. This is not a test failure: in M1 stage 2, install, types, lint, build and the unit tests of API (78) and operations (170) passed; the guest tests were running.

## Why

The last step of that stage starts the tests of three packages together, each with one worker for every processor core. The container sees 12 cores (`evidence/parallelism.txt`).

## Proposal, not used

A twelfth rule for the adapter: only this one container gets four of the twelve cores (`--cpuset-cpus=0-3`). Then the test runner counts 4 instead of 12 (measured).

- **Unchanged:** the gate's files, its command, every test, every expectation, every time limit.
- **Changed:** fewer tests at the same moment, so the stage takes longer. A fault that shows only with 12 workers could stay hidden there. The same unit tests also run on the computer itself in M1 stage 3, with all cores.
- **Not shown:** that this is enough.

**Full M2 gate: NOT passed. CP19 not passed. CP20 not started.**
