# For the independent reviewer

- Base: `04330d63f816b9db25a640db4afb5faef3447f8b`, tree `8bf598e593f02a76f054bd277e939b2a3111d274`. Candidate: 8 modified, 9 added, 0 deleted, uncommitted, nothing staged.
- Fingerprint: `fc5ac4b98f7d326dff42380548d4788cd66d89c8e5b0b0fa69eb4a7a48bc08ce`
- Method: SHA-256 over sorted "sha256Lf  path" lines joined by LF, no trailing newline. Raw and LF hashes of every file: `CANDIDATE_MANIFEST.json`. Full patch: `evidence/candidate.patch`.
- Keep this folder closed to editors and formatters. It is read-only.

Where to look first:

1. `posStorage.ts`: one function, `exclusively`. Everything rests on IndexedDB letting only one read-write transaction run at a time across tabs.
2. `posSubmission.ts`: `beginSubmission` is the only place that decides to send.
3. `posCarts.ts`: `withoutSent` takes out entries by their own number, never by dish.

To repeat G0: build `evidence/g0/entry.ts` with `bundle.mjs`, then `node probe.mjs <workspace> http-lan out.json`. The addresses in it are of this computer (host-only adapter).

`tests/e2e/m3e/pos-tabs.spec.ts` is part of this candidate but is first run and counted in CP13.

The label AUTHOR_VERIFIED means that the author ran it. No independent result is claimed.
