# For the independent reviewer

- Base: `29a261535d981439c787ab9e976a36fe10792052`, tree `886229cf0a0edea67c9f1c0ffde87c5527686d66`. Candidate: 4 modified, 6 added, 0 deleted, uncommitted, nothing staged.
- Fingerprint: `7560aa5e89eef55cd71f4356c895c6ee0a51bcf1b647c2055c58976e1e81675e`
- Method: SHA-256 over sorted "sha256Lf  path" lines joined by LF, no trailing newline. Raw and LF hashes of every file: `CANDIDATE_MANIFEST.json`. Full patch: `evidence/candidate.patch`.
- Keep this folder closed to editors and formatters. It is read-only.

Start with `receipt-number.ts`: the only place that stores a receipt. Budget as ordered: one attempt and five more.

The tests decide the three random bytes of a number, so the same file runs on the frozen code; there it fails with 500 in six places.

`race-harness.ts` is test code outside the build. Its `whileHeld` waits until PostgreSQL itself reports the waiting connections; nothing sleeps.

The label AUTHOR_VERIFIED means that the author ran it. No independent result is claimed.
