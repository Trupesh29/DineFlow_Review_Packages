# Owner policy and attribution

The owner authorized G05-A03 and G05-A08 in the acceptance request. Canonical `docs/decisions/G05_EXCEPTION_POLICY.md`, M2 API contracts and state machines now record both decisions.

- A03 permits authorized historical reversal and re-settlement while preserving CLOSED, original departure outcome, credentials, revisions and reversed records. It records a correction without initiating an external refund. The controller requires reversal permission and the service checks historical settlement authority for closed bills.
- A08 preserves COMPLETED BILL requests and dismisses outstanding requests with `CHECKOUT_REOPENED` in the reopening transaction. Generic waiter completion and dismissal remain prohibited.

The application change is `ab48a81efd91f30801f1d033fa31d6047908e133`. The final test fixture correction is `775a525402915b85fab1b1454509f747c7dbfbf2`. The application tree is unchanged between those commits. The latter supplies the actor metadata required by the existing service-request constraint.

Checkpoints in ancestry are M2E `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`, original M2F `f508533b7607f02489ea2f1fe79fa3d2bbd9dc12`, independent audit `52f9cf47a3b49b91db7020f7f14dca9a2a57f1fa`, corrected application/tests `c9d55c65a3a701038a623f4f1207a484cfd16453`, and correction documentation `57a857c3d55a4bb54ab5d1f51dd31e73adcef7c1`.

The branch is `feat/m2f-exceptions-closure`. The six existing verified tags were inspected and preserved. The migration diff against M2E contains only the two additive M2F migrations.
