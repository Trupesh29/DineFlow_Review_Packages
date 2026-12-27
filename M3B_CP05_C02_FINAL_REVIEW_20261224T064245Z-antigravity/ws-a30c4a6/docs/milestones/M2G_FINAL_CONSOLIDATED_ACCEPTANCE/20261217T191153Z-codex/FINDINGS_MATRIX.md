# M2G Findings Matrix — Final Status

Accepted source/test SHA: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`.

| ID | Final status | Evidence and remaining boundary |
|---|---|---|
| F01 | Closed | Both historical protected-table fingerprint methods reproduce 89/89 values on consistent read-only snapshots. Final post-run comparison has zero row fingerprint mismatches. An older M1A disposable DB present in the immediate final baseline was preserved. |
| F02 | Closed | Required report directory now reaches the actor harness; observed reports are written atomically and validated before success. Page/console/HTTP diagnostics are captured. Exact-source master and responsive reports are present and schema-valid; report negative controls passed. |
| F03 | Closed | Auth, M2C seed, M1A ownership probe and API readiness budgets were bounded from measurements without changing assertions or security behavior. The complete committed `pnpm verify:m1` passed on the accepted SHA, including patched Node 24.24.0 and cleanup. |
| F04 | Closed | Exact-source machine ledger and independent paise arithmetic agree: ₹2,567.26 payable and paid, 9 receipts, zero discrepancy. T8 is a slot, not a visit. |
| F05 | Closed | Scenario and master runners preserve failure evidence and return nonzero on status/report/cleanup failure. Positive and injected negative controls passed; all isolated scenarios and final master report cleanup truthfully. |
| F06 | Closed within the required tested flow | Accepted orders leave the PENDING projection coherently; the confirmed stale-cache issue has a controlled held-refetch component test. The Rasam unblock assertion is scoped to its task card. Exact-source master, responsive, M2D/E/F and alternate-order regression checks passed. The earlier T6-card symptom's precise initiating cause remains unproven and is documented as residual uncertainty. |
| F07 | Preserved and closed within scope | Realtime auth/revocation integration passed 10/10 in alternate order and in prior focused checks. The accepted deployment boundary remains single-instance Socket.IO. |
| F08 | Preserved, accepted M4 deferral | The historical T4-A unpaid-departure record is approved policy history, later settled with zero outstanding liability; no M2G policy redesign was made. |
| F09 | Closed | Seven previously verified annotated tag objects and peeled commits are unchanged. New local `m2g-verified` points to the accepted SHA; no prior tag was moved. |
| F10 | Manual item pending, not a software-freeze blocker | Physical phone QR/LAN rehearsal remains before live demonstration. Follow `MANUAL_PHONE_CHECKLIST.md`; no simulated result is labeled a physical test. |

No material M2G blocker remains. The one transient proxy 504 and the unproven initiating cause of the earlier T6 symptom are retained transparently; neither reproduced in the two final successful master runs after the relevant browser correction.
