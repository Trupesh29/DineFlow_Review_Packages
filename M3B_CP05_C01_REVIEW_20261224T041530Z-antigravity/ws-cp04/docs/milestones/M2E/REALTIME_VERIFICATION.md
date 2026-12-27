# Realtime Verification

- **Gateway Room Routing (`apps/api/src/realtime/realtime.gateway.ts`)**:
  - `bill.checkout_started`, `bill.finalized`, and `bill.settled` emit to `restaurant:<id>:role:CASHIER`, `role:MANAGER`, `role:OWNER`, `role:WAITER`, and `guest:session:<sessionId>`.
  - `kitchen.task.*` and `order.*` also route to `restaurant:<id>:role:CASHIER` so Cashier live blockers and bill items refresh automatically without manual reload.
- **Browser Proof (`verify:m2e:ramanam`, run `20261214T190502Z-ab65960a`)**:
  - Guest `T1` automatically transitioned from running bill -> finalized bill (`Bill finalized. Our team will assist with payment.`) -> settled receipt (`Payment recorded`) without manual page reload.
  - Cashier automatically cleared blockers after kitchen preparation and waiter serving without manual refresh.
