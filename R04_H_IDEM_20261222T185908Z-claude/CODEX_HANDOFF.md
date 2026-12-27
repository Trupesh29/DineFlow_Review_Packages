# Codex independent acceptance handoff

Candidate: `fix/r04-h-correction` @ `08d8c29645e43e13444621644b77205d09763489`. Local only.
Cycle 3: `git diff 72869fe..08d8c29`. Cycles 2 and 3: `git diff 72d1af4..08d8c29`. All of R04-H:
`git diff 9ce0f7c..08d8c29`. Earlier cycle notes are in `..\R04_H_GUEST_20261222T180722Z-claude`.

Please verify independently rather than relying on `FINAL_REPORT.md`:
1. `common/idempotency/find-idempotency-record.ts`: ordering versus row locks, READ COMMITTED assumption,
   the 5 s interactive-transaction timeout for a waiting duplicate under load.
2. Any mutation with an Idempotency-Key that the audit missed.
3. `requestReplacement` now holds one transaction across lookup, issue and record.
4. Replays answer from the stored response without re-checking later state changes. Is any stored response
   sensitive after revocation or turnover?
5. `submitFirstOrder` and the persisted attempt: the bootstrap CSRF token is kept in `localStorage`
   (useless without the HttpOnly bootstrap cookie). Confirm that is acceptable.
6. Store migration to version 1 and `unrecordedScopes`.
7. Guest privacy boundary in `lib/guestPrivacy.ts`, including a hung promotion or recovery.
8. Provision your own R04 audit runtime. The original audit database and visits T1-T8 were not recreated.

Reproduction tools: `tools/int-one.mjs <test file>` (own disposable database), `tools/runtime.mjs up|down`
with `tools/verify-guest.mjs <label> <sections>` (own container, volume and ports), `tools/diag-m2f.mjs
<label> --latency 100-400`. They carry this run's IDs; retarget them in a copy.
