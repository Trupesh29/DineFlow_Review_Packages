# Memory watchdog

Same files as in CP20. The validation (`evidence/watchdog/validation-1.log`) passed 18 of 21 checks. Then it looked for a process 1.8 s after its start, which was not up yet because the computer was busy, and ended. The last three checks, about the death of the watchdog itself, **did not run here**. They passed in CP20 with the same files.

In the seven counted runs: least free memory 2.648 GiB, longest gap 269 ms, nothing left behind. No processor limit.
