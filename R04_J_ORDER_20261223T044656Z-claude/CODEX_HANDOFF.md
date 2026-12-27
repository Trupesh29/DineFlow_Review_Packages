# Codex targeted reacceptance: R04-I-01

Candidate: `fix/r04-h-correction` @ `469ebadd5271a622ea0c83f8c7517f015b1380f7`. Local only.
Diff to review: `git diff 08d8c29..469ebad`.

**Build before any browser probe** (`pnpm build`): the ignored `dist` directories are restored to the old
frozen-M2 output after each cycle, which is what invalidated your first attempts last time.

Your scenario now needs the guest's actions: after editing the cart there is no Submit button; press
"Check earlier order", then "Yes, order these too", then Submit. A probe that only presses Submit will not
find it.

Please challenge independently:
1. `settleIdempotencyKey`: the race between a check and a late original; READ COMMITTED assumptions.
2. Whether any route to a new key remains while a record is PENDING or UNKNOWN (guest and POS).
3. Two tabs without Web Locks (serve over a LAN IP): `bootstrapFor` and the shared record.
4. UNVERIFIABLE handling: bootstrap expiry, replaced bootstrap cookie, credential revocation.
5. Privacy: what the submission records keep, and `orphanSubmission` on turnover.
6. Staff POS: two staff on one terminal; a manual dismissal while the original is still in flight.
7. Notice wording and accessibility (not reviewed).

Tools (retarget in a copy): `tools/runtime.mjs up|down`, `tools/verify-guest.mjs <label> <sections>`,
`tools/int-one.mjs <test files>`, `tools/diag-m2f.mjs <label> --latency 100-400`, `tools/preflight.mjs`.
