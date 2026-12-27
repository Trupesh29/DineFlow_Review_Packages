# M2F final closure report

**M2F CONDITIONAL — Specific reproducible material defects or essential verification gaps remain.**

The tested application and tests are at `775a525402915b85fab1b1454509f747c7dbfbf2`. Policy implementation and documentation were committed separately as `ab48a81efd91f30801f1d033fa31d6047908e133`, followed by the test fixture correction at `775a525`. The corrected documentation checkpoint was `57a857c3d55a4bb54ab5d1f51dd31e73adcef7c1`. This evidence is independent of the original audit.

## Remaining material defects

1. **A04 — unpaid closure permits open work.** Run `20261216T094946Z-0ab284ab` returned 200 for Manager unpaid closure with an OPEN WATER request. The database held CLOSED / UNPAID_EXCEPTION / CLEANING and the request remained OPEN. Mark-clean returned 200. The concurrent race also admitted both actions. In `SessionsService.closeSession`, include `activeServiceRequests` in the unpaid branch's rejection condition, as in the other branches. Test OPEN and ACKNOWLEDGED requests and the concurrent case.
2. **A03 / G05-A03 — closed unpaid visits lack a frozen obligation and usable historical controls.** Closing a served unpaid visit left the bill DRAFT with no current revision. The Manager browser had no finalize or settlement action. Direct API finalization followed by authorized settlement, reversal and re-settlement succeeded. `SessionsService.closeSession` records the outcome without finalizing or updating the bill. `BillingService` exposes historical eligibility only for UNPAID_EXCEPTION with a revision, and `CashierBillingFeature` does not render that eligibility. Require a valid immutable payable revision before closing unpaid, record the unpaid bill state atomically, and expose the historical settlement action only with historical permission. Preserve CLOSED, the original outcome and revoked credentials. Add a closed-unpaid UI and persistence regression.
3. **V05 — successful cancellation remains actionable.** Browser run `browser-20261216T085411Z-2ebf261c` showed QUEUED and an enabled Cancel item after success. Normal data later converged. A delayed stale response restored the action and a duplicate submission returned 409. `WaiterFloorPanel.cancelItemMutation` announces success before reconciling the matching order cache. Reconcile the returned line before success and reject older cache responses.

4. **V03 — table turnover fails after closure.** In responsive run responsive-20261216T104134Z-2c0b92c7, mark-clean and retry both returned 409. Focused run clean-version-20261216T105508Z-1e950005 observed table version 3, but both requests sent 2, including after a successful refresh. The close mutation preserves the old version. Return the committed table version and reconcile it in the floor cache, then protect newer data from stale responses.

The supplemental browser run `recovery-20261216T093931Z-27d1b6fe` also received “Table was modified. Refresh and retry” on immediate mark-clean. The close cache update retains the old table version until refetch. A different controlled run sent the current version and succeeded, so the problem is timing-dependent. The focused retry also failed. Preserve the server version check.

The original committed Ramanam browser workflow failed at closure with a stale session version. Supplemental runs reached the financial recovery states and captured evidence, but did not establish a complete passing workflow. The standard and alternative integration runs also timed out. See the regression report for actual results and the interrupted clean install.

No M2F tag was created. M2G was not started. No remote push or hosted CI was performed.

## Verification and resource limitations

The full M1 command, standard and alternate integration, M2E browser workflow and committed M2F Ramanam browser workflow did not pass at this checkpoint. The M1 browser stage passed its three HTTP browser tests on retry but stalled during TLS setup. The separately executed M1A stage wrote and removed its own test record on the persistent M1A database because the harness omitted an explicit owned database URL. The before snapshot did not fingerprint that table. This limits any claim of complete persistent-data preservation. See REGRESSION_RESULTS.md and RESOURCE_AND_CLEANUP.md.
