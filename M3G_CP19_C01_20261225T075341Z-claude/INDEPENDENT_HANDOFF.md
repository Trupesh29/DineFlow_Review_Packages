# For the independent reviewer

1. The patch changes one word in one test. Is any expectation weaker? Lines 236 to 238 are untouched.
2. **Two words around it are now misleading**, and I left them because only one line was approved: the comment in line 224 still says "The seeded T1 by name", and the variable is still called `t1`. A better comment: "The seeded T8 by name: no earlier file, in either order of the gate, leaves a visit there open."
3. Rule M3-QR-04 (no new code during a visit) stays tested by `qr-management.int.test.ts`, which passed in the usual order.
4. T8 is free in the two orders the gates use. In another order that is not guaranteed.

## After the review

1. The change is committed by whoever you authorise.
2. The full M2 gate, with M1 inside, runs on that commit with about 4 GiB of free memory.
3. The M3 gate runs again on it: its source hash covers the test files.
4. Only then can CP19 pass and CP20 start.

T3, T12, the requirement map and the isolation proof of CP19 do not depend on this file. Whether they may be reused on the new commit is for you and the owner to decide.
