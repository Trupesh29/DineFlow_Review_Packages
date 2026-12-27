# For the independent reviewer

- Base: `29a261535d981439c787ab9e976a36fe10792052`, tree `886229cf0a0edea67c9f1c0ffde87c5527686d66`. Candidate: 28 modified, 15 added, 0 deleted, uncommitted, nothing staged.
- Fingerprint: `2b7c269b400dc6c18e679fd3dc9f64abc7c035e1cb25243319e4dfd1d867aa46`
- Method: SHA-256 over sorted "sha256Lf  path" lines joined by LF, no trailing newline. Raw and LF hashes of every file: `CANDIDATE_MANIFEST.json`. Full patch: `evidence/candidate.patch`.
- Keep this folder closed to editors and formatters. It is read-only.

Packages in order: `M3F_CP15_20261224T181934Z-claude`, `M3F_CP16_20261224T185033Z-claude`, `M3F_CP17_20261224T191708Z-claude`, `M3F_CP18_20261224T195420Z-claude`, then this one. The final bytes are those of CP18.

**Worth your time first:**

1. Sign-out without a server: press it, reload, open a new tab, restart the browser. Nothing of a workspace may appear.
2. `receipt-number.ts`: the only accepted conflict is restaurant and number.
3. The access table in `route-access.int.test.ts`: is it what you would allow?
4. MF-23's control: look at CP17, not CP16.
5. The six controls marked "author" in `MUTATION_LEDGER.csv`: the sealed review counts 41 but names 35.

To repeat: clone the base, apply `evidence/candidate.patch`, install offline, build, add an empty `.verification-cache`.

The label AUTHOR_VERIFIED means that the author ran it. No independent result is claimed.
