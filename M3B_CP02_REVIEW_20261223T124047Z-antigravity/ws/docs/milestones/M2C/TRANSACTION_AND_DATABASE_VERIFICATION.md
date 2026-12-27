# M2C — Transaction & Database Verification

## 1. Atomic Acceptance & Consolidated Draft Bill

`OrderAcceptanceService` (`apps/api/src/modules/orders/order-acceptance.service.ts`) executes both QR acceptance and Staff POS creation inside one `PrismaService.$transaction`:
1. Locks `dining_sessions` `FOR UPDATE` and validates `status === 'OPEN'`.
2. Validates order `PENDING` state, `expiresAt > now`, `version === expectedVersion`, and guest verification.
3. Locks `menu_items` in deterministic `ORDER BY id ASC` order and revalidates pricing, availability, and `pricingVersion`.
4. Marks `Order` `ACCEPTED` and persists immutable `OrderItem` snapshots.
5. Creates `1` `KitchenTask(QUEUED)` and `1` `BillItem` per accepted line.
6. Recalculates consolidated draft `Bill` (`subtotalMinor`, `cgstMinor`, `sgstMinor`, `totalMinor`) using `G04-REQ-07`.
7. Writes `AuditLog`, `OperationalEvent`, `EventOutbox(PENDING)`, and `IdempotencyRecord`.

## 2. Verified Invariants (`m2c.int.test.ts` & `verify:m2c:ramanam`)

- **Pending / Rejected / Withdrawn / Expired Orders:** Create `0` `KitchenTask`s and `0` `BillItem`s.
- **Controlled Failure Injection:** Test-only `setTestFailureHook('AFTER_KITCHEN_TASK')` rolled back the entire transaction: `0` `KitchenTask`s, `0` `BillItem`s, `0` `order.accepted` outbox events, `Order` remained `PENDING`.
- **Concurrency Races:**
  - Concurrent `accept` (`Promise.all`) → `[200, 409]`, `1` `KitchenTask`, `1` `BillItem`.
  - Concurrent `accept` vs `withdraw` (`Promise.all`) → `[200, 409]`.
- **Historical Snapshot Immutability:** Editing `MenuItem.basePriceMinor` after acceptance did not alter accepted `OrderItem` or `Bill.subtotalMinor`.
- **Ramanam DB Proof (`20261213T194933Z-544d8de2`):** `orders = 2` (`ACCEPTED`), `tasks_queued = 3`, `bill_items = 3`, `bills = 1`, `subtotal_minor = "50000"`, `cgst_minor = "1250"`, `sgst_minor = "1250"`, `total_minor = "52500"`.
