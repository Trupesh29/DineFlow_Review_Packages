# G05 traceability

| Requirement | Evidence and status |
| --- | --- |
| G05-REQ-01 | PARTIAL. Role and audit code inspected. Cashier closure permission fails matrix reconciliation. |
| G05-REQ-02 | PASS for executed AT-06 and AT-07 API tests. UI cancellation entry point missing in source search. |
| G05-REQ-03 | PASS for blocked QUEUED rejection and unblock in integration. PREPARING UI and direct rejection remain unverified. |
| G05-REQ-04 | PARTIAL. Waiver and totals pass. Cross-bill SQL relationship fails probe A06. |
| G05-REQ-05 | FAIL. AT-08 path accepts reversed payment and returns session to OPEN. |
| G05-REQ-06 | PARTIAL. Integration covers uncertain then failed and later confirmed settlement. Independent confirmation and competing resolutions remain unverified. |
| G05-REQ-07 | PASS for executed method correction and reversal flow. Full concurrent and rollback coverage remains unverified. |
| G05-REQ-08 | PARTIAL. Fully cancelled zero balance closes in integration. Empty visit API probe passes. Guest rejection and zero-after-checkout sequence not independently executed. |
| G05-REQ-09 | PARTIAL. AT-12 integration closes unpaid and checks cashier denial and manager collection. Subsequent family and connected isolation remain unverified. |
| G05-REQ-10 | PARTIAL. Browser closes and cleans T1. Cashier permission defect and incomplete delayed-response checks remain. |
| G05-REQ-11 | SOURCE INSPECTION. Explicit operations and structured records observed. No generic workflow engine introduced in reviewed changes. |

AT-06 through AT-12 map to the rows above. The full scenario requirements exceed the assertions in the three combined M2F integration tests. PASS applies only to the stated executed portions.
