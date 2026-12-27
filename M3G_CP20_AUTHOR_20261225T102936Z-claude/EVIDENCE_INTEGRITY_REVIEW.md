# Evidence check

- Every counted run has its raw requests, memory readings, report and a separate books check. This generator refuses to write if one is missing or failed.
- Percentiles over several rounds come from the pooled raw values (`tools/load/figures.mjs`). Under 400 values, a p95 is marked as such.
- API logs hold table codes and are not in the package. The lines of all 500 answers are in `evidence/load/errors-500.txt`.
- Everything here is AUTHOR_VERIFIED: I built the tests and ran them. Nobody else has checked it yet.
- Deviations from the plan: the end of W1 took 13 to 18 s and not 1 min; W9 limits the JavaScript heap, not the whole process.
- The Software Engineering Intelligence Skill is not installed and was not used.
