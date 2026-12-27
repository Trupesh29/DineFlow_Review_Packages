# For the independent reviewer

- Base: `04330d63f816b9db25a640db4afb5faef3447f8b`, tree `8bf598e593f02a76f054bd277e939b2a3111d274`. Candidate: 10 modified, 14 added, 0 deleted, uncommitted, nothing staged.
- Fingerprint: `7bdbaefb09e5229654d298b1854a6425c56068be6f736baa20470b6b2c5494e6`
- Method: SHA-256 over sorted "sha256Lf  path" lines joined by LF, no trailing newline. Raw and LF hashes of every file: `CANDIDATE_MANIFEST.json`. Full patch: `evidence/candidate.patch`.
- Keep this folder closed to editors and formatters. It is read-only.

Pictures of every screen state are in `evidence/pos-notes-lan/*/`. The notice text is in one place: `LineNote.tsx`.

Worth a close look: `toItems` in `posSubmission.ts` (a line without a note must read exactly as before) and `changeNote` with `confirm` in `WaiterPosPanel.tsx` (a note typed just before the press).

The label AUTHOR_VERIFIED means that the author ran it. No independent result is claimed.
