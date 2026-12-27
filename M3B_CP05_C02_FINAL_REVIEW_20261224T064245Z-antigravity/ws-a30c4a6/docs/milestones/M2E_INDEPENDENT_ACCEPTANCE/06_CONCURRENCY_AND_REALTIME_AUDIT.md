# Concurrency and Realtime Audit

## Concurrency and retry safety

The M2E integration tests exercise:

- Competing finalization requests, with exactly one winner and one conflict.
- Competing settlements, with one successful settlement and exactly one effective payment and receipt.
- Same-key idempotent replay and conflicting-key/payload rejection.
- Injected settlement failures, verifying no receipt is left behind and the bill remains FINALIZED.
- Checkout/order acceptance races and database-level financial constraints.

Source review found transaction-scoped row locks on dining session and bill before finalization/settlement mutation. Settlement validates the current immutable revision, blocks existing effective or uncertain payments, requires exact positive amount, and writes payment and receipt in the same transaction.

## Realtime isolation

The integration suite observed bill.finalized and bill.settled in the cashier room and the matching approved guest session room. It explicitly asserted that the kitchen room did not receive billing events. The independently rerun M2D Ramanam connected-operations workflow also passed. M2D remains accepted; no connected-realtime regression was demonstrated.

## Limits

This report accepts the tested delivery/reconnect scenarios, not external payment-provider settlement. UPI and card remain explicitly external recorded methods. No provider webhook, refund or reversal workflow was claimed as part of M2E.
