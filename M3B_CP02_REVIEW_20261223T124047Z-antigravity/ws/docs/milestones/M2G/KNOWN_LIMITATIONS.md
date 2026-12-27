# M2G Known Limitations — Final

M2G is locally verified and frozen on application/test commit `6a4a8da890d3a818154bc6830bd54cfe97249bd4`.

The formerly open F02 report directory/contract, F03 full M1 timeouts, F05 cleanup exit propagation and F06 waiter stale-cache behavior were corrected and passed the required final checks. The historical `CANDIDATE_ACCEPTANCE_REPORT.md` and its older limitations remain as a time-stamped candidate record; final closure evidence is indexed at `docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/`.

Remaining boundaries are a physical phone QR/LAN rehearsal before live presentation, the unproven initiating cause of the first T6 missing-card symptom despite deterministic coverage of the confirmed cache defect, one non-reproduced proxy 504, the existing single-instance Socket.IO deployment scope, and the accepted M4 deferral for the historical T4-A unpaid-departure record. None blocks the authorized software freeze. Remote CI/deployment was not run.

Warnings observed during verification included the existing `pg` query-overlap deprecation and Playwright color-variable warning. They did not fail assertions or the final commands.
