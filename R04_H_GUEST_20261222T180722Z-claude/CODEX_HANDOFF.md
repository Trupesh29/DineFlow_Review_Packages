# Codex independent acceptance handoff

Candidate: `fix/r04-h-correction` @ `72869fe98764a0dceffd66388afac14b12538239`. Local only.
Review range for this cycle: `git diff 72d1af4..72869fe`. Full R04-H range: `git diff 9ce0f7c..72869fe`.

Please verify independently rather than relying on `FINAL_REPORT.md`:
1. Privacy boundary in `apps/guest/src/lib/guestPrivacy.ts` (`handleUnauthorized`, `rotateGuestCredential`,
   `retireEarlierVisits`): can any revoked, expired or turned-over visit keep private data or a cart?
2. The visit record in `localStorage` holds `qrId::sessionId`, no secret. Confirm it grants nothing.
3. A 401 overlapping promotion is ignored. Probe a hung promotion and revocation during promotion.
4. `refetchAfterChange` under rapid event bursts (cancel then invalidate).
5. `showCreatedServiceRequest`: version ordering and privacy epoch.
6. Decide whether the concurrent same-key order 500 blocks acceptance.
7. Provision your own R04 audit runtime. The original audit database and visits T1-T8 were not recreated.

Reproduction tools: `tools/verify-guest.mjs` (needs `tools/runtime.mjs up`; it creates its own container,
volume and ports, and `down` removes them), `tools/diag-m2f.mjs <label> --latency 100-400`.
The tools carry this run's IDs; retarget them in a copy instead of editing this package.
