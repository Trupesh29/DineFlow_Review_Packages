# Owner handoff: R04 final acceptance

**Verdict: R04 FINAL ACCEPTANCE PASS — READY FOR EXPLICIT OWNER FREEZE AUTHORIZATION**

- **Candidate:** `469ebad` (tree `284ee972`). Nothing was changed, committed, tagged, pushed or frozen. M3 was not started.
- **A13:** P3 noise. During sign-out, the server's revoke event reaches the open billing view a few milliseconds
  before the logout reply, so the view asks once more and is correctly refused (401). No data shows after sign-out
  or to the next user, nothing retries, and nothing crashes. A fix is optional, for M3.
- **Phone test:** core T3 lifecycle confirmed against the database. Four recovery branches were not tried on the
  phone; they were checked in the desktop browser.
- **Resources:** everything protected is unchanged. Backups are intact. The handoff environment is stopped, with
  its data kept. My temporary test environment was removed with nothing left behind.

## Decisions for you (each one separately)

1. **Freeze.** Authorize the R04 freeze docs (FREEZE_READINESS.md §2) and a local annotated tag `r04-verified` on
   `469ebad` (§3). There is no push.
2. **M3 register.** Add R04F-A13 (P3) to `docs/milestones/R04/M3_FOLLOWUP_REGISTER.md`.
3. **M2-UX-02.** Accept it as "partially satisfied" with the stated scope, or ask for a focused phone retest of the four
   untested branches. I do not consider the retest essential.
4. **Optional work** (none is recommended for freeze):
   - an isolated restore test of `post-phone.dump` into a new owned DB;
   - restoring the frozen-M2 build into the repo;
   - cleanup of retained stopped runtimes.
5. **GitHub publication.** This is a separate decision on consent, rights, policy, privacy and licence. R04
   readiness does not approve it.

The temporary demo passwords shared in chat belong to the stopped fixture environment. Treat them as burned, and do
not reuse or publish them.
