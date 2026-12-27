# M3F CP15: receipts, payments and races

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **F-NEW-08 is corrected in both places.** On the frozen code a taken receipt number ends in "An unexpected error occurred" (reproduced). Now the next number is tried, six attempts in all; then 503 and nothing is stored.
- **No migration, no sequence, same format.** Old numbers stay. The frozen M3E build and the new one read and answer each other's receipts.
- **M3F-N-04:** two equal requests at once both get the same receipt. The accepted test now asks for that. The code was already right.
- **Races:** guest order against checkout, and accept, reject, withdraw and cancel against each other, each way round. The frozen code already held; it is now proven at the row lock.
- **Money exact:** T1 to T8 on this build.

Results: billing and race files green in three runs; browser tests three runs; units 78, 100, 135; harness 134.
