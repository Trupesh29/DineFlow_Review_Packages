# Policy and permissions

G05-REQ-05 permits reopening finalized unpaid bills with manager authority. It explicitly keeps ordering closed after settlement reversal. The implementation plan and M2F test include PAYMENT_REVERSED in reopening. The test asserts OPEN after reversal. This is a production policy defect.

The canonical permission matrix grants sessions:close to Waiter, Manager and Owner. The state machine's settled row also lists Cashier, creating documentation drift. The matrix is the governing permission source for this review. The role map grants Cashier sessions:close and the controller relies on it. Probe 20261216T061032Z-4310283c returned HTTP 200 and persisted CLOSED, NO_CHARGE and CLEANING. Cashier does not have tables:mark_clean or sessions:close_unpaid in the role map.

Historical collection requires manager authority in the service even for reversed closed bills. The state machine allows reversed closed re-settlement while G05-REQ-09 explicitly describes unpaid departure. Confirm the intended scope with the owner before expanding authority. Payment method correction uses the manager reversal permission, a documented implementation choice.
