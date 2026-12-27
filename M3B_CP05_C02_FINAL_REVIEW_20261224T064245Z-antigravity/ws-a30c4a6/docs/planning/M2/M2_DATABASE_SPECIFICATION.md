# DineFlow — M2 Database Specification

**ORM & Engine:** PostgreSQL 17 + Prisma 7 (`@prisma/adapter-pg`)  
**Rule:** Never modify historical M1 migrations (`20261212183405_m1b_foundation_init`, `20261212184924_m1c_identity_rbac_sessions`). All M2 schema changes are strictly additive migrations.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  Restaurant ||--o{ DiningArea : owns
  Restaurant ||--o{ RestaurantTable : owns
  DiningArea ||--o{ RestaurantTable : groups
  RestaurantTable ||--o{ DiningSession : hosts
  DiningSession ||--o{ WaiterAssignment : tracks
  User ||--o{ WaiterAssignment : serves_as_primary
  DiningSession ||--o{ GuestCredential : authorizes
  Restaurant ||--o{ MenuCategory : owns
  MenuCategory ||--o{ MenuItem : contains
  KitchenStation ||--o{ MenuItem : routes
  MenuItem ||--o{ MenuVariant : offers
  MenuItem ||--o{ ModifierGroup : configures
  ModifierGroup ||--o{ ModifierOption : contains
  DiningSession ||--o{ Order : includes
  Order ||--|{ OrderItem : contains
  OrderItem ||--o{ OrderItemModifier : snapshots
  OrderItem ||--o| KitchenTask : schedules
  KitchenStation ||--o{ KitchenTask : prepares
  DiningSession ||--o{ ServiceRequest : includes
  DiningSession ||--o| Bill : consolidates
  Bill ||--o{ BillItem : charges
  OrderItem ||--o| BillItem : maps_to
  Bill ||--o{ BillAdjustment : adjusts
  Bill ||--o{ BillRevision : snapshots
  Bill ||--o{ Payment : settles
  Payment ||--o| Receipt : issues
  Restaurant ||--o{ ExceptionRecord : logs
  Restaurant ||--o{ OperationalEvent : emits
  OperationalEvent ||--o| EventOutbox : dispatches
```

---

## 2. M1 Model Extensions & F-03 Closure

### `Restaurant` (additions)
- `demoCgstBps Int @default(250) @map("demo_cgst_bps")`
- `demoSgstBps Int @default(250) @map("demo_sgst_bps")`
- `taxPolicyLabel String @default("DEMO_NON_FISCAL_5PCT") @map("tax_policy_label")`
- Relations to all new M2 entities.

### `AuditActorType` (enum extension)
- Add `GUEST` alongside `STAFF` and `SYSTEM`.

### `F-03` Same-Restaurant Station Integrity (`KitchenStaffAssignment`)
Before any M2A station-assignment write endpoint is exposed:
1. Add `@@unique([id, restaurantId])` on `User` and `KitchenStation`.
2. Add `restaurantId String @map("restaurant_id")` on `KitchenStaffAssignment` with composite foreign keys:
   - `user RestaurantUserRef` → `User(id, restaurantId)`
   - `station RestaurantStationRef` → `KitchenStation(id, restaurantId)`
3. Validate `user.restaurantId === station.restaurantId === actor.restaurantId` inside the assignment transaction.

---

## 3. Proposed M2 Prisma Models

### 3.1 Tables & Dining Areas (`M2A`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `DiningArea` | `id` UUID, `restaurantId` UUID, `name` String, `sortOrder` Int, `active` Boolean | `@@unique([restaurantId, name])`, `@@unique([id, restaurantId])` |
| `RestaurantTable` | `id` UUID, `restaurantId` UUID, `areaId` UUID, `tableNumber` String, `capacity` Int, `qrIdentifier` String, `operationalStatus` (`AVAILABLE`/`OCCUPIED`/`CLEANING`/`DISABLED`), `active` Boolean, `gridX` Int?, `gridY` Int?, `version` Int | `@@unique([restaurantId, tableNumber])`, `@@unique([qrIdentifier])`, `@@unique([id, restaurantId])`, composite FK `(areaId, restaurantId)` → `DiningArea(id, restaurantId)`, `CHECK (capacity > 0)` |

### 3.2 Menu & Station Routing (`M2A`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `MenuCategory` | `id` UUID, `restaurantId` UUID, `name` String, `sortOrder` Int, `archivedAt` DateTime? | `@@unique([restaurantId, name])`, `@@unique([id, restaurantId])` |
| `MenuItem` | `id` UUID, `restaurantId` UUID, `categoryId` UUID, `stationId` UUID, `name` String, `description` String?, `imageKey` String?, `basePriceMinor` BigInt, `prepTargetSeconds` Int, `dietaryTags` String[], `allergens` String[], `available` Boolean, `archivedAt` DateTime?, `pricingVersion` Int, `version` Int | Composite FKs `(categoryId, restaurantId)` → `MenuCategory(id, restaurantId)` & `(stationId, restaurantId)` → `KitchenStation(id, restaurantId)`, `CHECK (base_price_minor >= 0)` |
| `MenuVariant` | `id` UUID, `menuItemId` UUID, `name` String, `priceMinor` BigInt, `active` Boolean, `version` Int | `@@unique([menuItemId, name])`, `CHECK (price_minor >= 0)` |
| `ModifierGroup` | `id` UUID, `menuItemId` UUID, `name` String, `minSelect` Int, `maxSelect` Int, `active` Boolean | `CHECK (min_select >= 0 AND max_select >= min_select)` |
| `ModifierOption` | `id` UUID, `groupId` UUID, `name` String, `priceDeltaMinor` BigInt, `active` Boolean | `@@unique([groupId, name])`, `CHECK (price_delta_minor >= 0)` |

### 3.3 Dining Sessions & Guest Access (`M2B`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `DiningSession` | `id` UUID, `restaurantId` UUID, `tableId` UUID, `guestCount` Int, `status` (`OPEN`/`CLOSING`/`CLOSED`), `closureOutcome` (`SETTLED`/`NO_CHARGE`/`UNPAID_EXCEPTION`)?, `closureReason` String?, `departureConfirmedAt` DateTime?, `cgstBpsSnapshot` Int, `sgstBpsSnapshot` Int, `taxPolicyLabel` String, `openedByUserId` UUID, `openedAt` DateTime, `checkoutStartedAt` DateTime?, `closedByUserId` UUID?, `closedAt` DateTime?, `version` Int | **Partial unique index:** `ON dining_sessions(table_id) WHERE status IN ('OPEN', 'CLOSING')`. Composite FK to `RestaurantTable(id, restaurantId)`. `CHECK (guest_count > 0)` |
| `WaiterAssignment` | `id` UUID, `sessionId` UUID, `waiterId` UUID, `assignedByUserId` UUID, `assignedAt` DateTime, `endedAt` DateTime? | **Partial unique index:** `ON waiter_assignments(session_id) WHERE ended_at IS NULL` |
| `GuestCredential` | `id` UUID, `restaurantId` UUID, `sessionId` UUID, `status` (`PROVISIONAL`/`APPROVED`/`REVOKED`/`EXPIRED`), `tokenHash` String, `csrfTokenHash` String, `correlationRef` String, `promotionAuthorizedAt` DateTime?, `promotionExpiresAt` DateTime?, `promotionConsumedAt` DateTime?, `approvedByUserId` UUID?, `approvedAt` DateTime?, `revokedByUserId` UUID?, `revokedAt` DateTime?, `revokeReason` String?, `expiresAt` DateTime, `lastSeenAt` DateTime | `@@unique([tokenHash])`. **Partial unique index:** `ON guest_credentials(session_id) WHERE status = 'APPROVED'` (`G03-REQ-09`) |

### 3.4 Orders, Kitchen & Service (`M2C`–`M2D`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `Order` | `id` UUID, `restaurantId` UUID, `sessionId` UUID, `displayNumber` String, `source` (`QR`/`POS`), `submittedByGuestId` UUID?, `submittedByStaffId` UUID?, `decisionStatus` (`PENDING`/`ACCEPTED`/`REJECTED`/`WITHDRAWN`/`EXPIRED`), `decidedByUserId` UUID?, `decidedAt` DateTime?, `decisionReason` String?, `submittedAt` DateTime, `expiresAt` DateTime?, `version` Int | `@@unique([restaurantId, displayNumber])`, `@@index([sessionId, submittedAt])`, `@@index([decisionStatus, submittedAt])` |
| `OrderItem` | `id` UUID, `orderId` UUID, `menuItemId` UUID, `stationId` UUID, `nameSnapshot` String, `variantId` UUID?, `variantNameSnapshot` String?, `quantity` Int, `quotedUnitPriceMinor` BigInt, `acceptedUnitPriceMinor` BigInt?, `acceptedLineAmountMinor` BigInt?, `pricingVersionSnapshot` Int, `instructions` String?, `cancelledAt` DateTime?, `cancelledByUserId` UUID?, `cancelReason` String? | `CHECK (quantity > 0)` |
| `OrderItemModifier` | `id` UUID, `orderItemId` UUID, `modifierOptionId` UUID, `nameSnapshot` String, `priceDeltaMinor` BigInt | `@@unique([orderItemId, modifierOptionId])` |
| `KitchenTask` | `id` UUID, `restaurantId` UUID, `orderItemId` UUID, `stationId` UUID, `status` (`QUEUED`/`PREPARING`/`READY`/`CANCELLED`), `isBlocked` Boolean, `blockedReason` String?, `blockedAt` DateTime?, `blockedByUserId` UUID?, `targetSecondsSnapshot` Int, `queuedAt` DateTime, `startedAt` DateTime?, `startedByUserId` UUID?, `readyAt` DateTime?, `readyByUserId` UUID?, `servedAt` DateTime?, `servedByUserId` UUID?, `cancelledAt` DateTime?, `version` Int | `@@unique([orderItemId])`, `@@index([stationId, status, queuedAt])` |
| `ServiceRequest` | `id` UUID, `restaurantId` UUID, `sessionId` UUID, `requestType` (`WATER`/`NAPKINS`/`ASSISTANCE`/`BILL`), `status` (`OPEN`/`ACKNOWLEDGED`/`COMPLETED`/`DISMISSED`), `notes` String?, `requestedByGuestId` UUID?, `requestedByStaffId` UUID?, `acknowledgedByUserId` UUID?, `acknowledgedAt` DateTime?, `completedByUserId` UUID?, `completedAt` DateTime?, `dismissedByUserId` UUID?, `dismissedAt` DateTime?, `dismissReason` String?, `version` Int | **Partial unique index:** `ON service_requests(session_id, request_type) WHERE status IN ('OPEN', 'ACKNOWLEDGED')` |

### 3.5 Billing, Payments, Receipts & Exceptions (`M2E`–`M2F`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `Bill` | `id` UUID, `restaurantId` UUID, `sessionId` UUID, `status` (`DRAFT`/`FINALIZED`/`SETTLED`/`PAYMENT_UNCERTAIN`/`PAYMENT_REVERSED`/`NO_CHARGE`/`UNPAID_EXCEPTION`), `currentRevisionId` UUID?, `subtotalMinor` BigInt, `adjustmentMinor` BigInt, `cgstMinor` BigInt, `sgstMinor` BigInt, `totalMinor` BigInt, `currency` String, `version` Int | `@@unique([sessionId])` |
| `BillItem` | `id` UUID, `billId` UUID, `orderItemId` UUID, `descriptionSnapshot` String, `quantity` Int, `unitPriceMinor` BigInt, `lineAmountMinor` BigInt, `voidedAt` DateTime?, `voidedByUserId` UUID?, `voidReason` String? | `@@unique([orderItemId])`, `CHECK (line_amount_minor >= 0)` |
| `BillAdjustment` | `id` UUID, `billId` UUID, `billItemId` UUID?, `type` (`PRE_PREP_CANCEL`/`POST_PREP_WAIVER`/`SERVED_WAIVER`), `amountMinor` BigInt, `reason` String, `authorizedByUserId` UUID, `createdAt` DateTime | **Partial unique index:** `ON bill_adjustments(bill_item_id) WHERE bill_item_id IS NOT NULL` (`G05-REQ-04`), `CHECK (amount_minor >= 0)` |
| `BillRevision` | `id` UUID, `billId` UUID, `revisionNumber` Int, `status` (`CURRENT`/`SUPERSEDED`), `subtotalMinor` BigInt, `adjustmentMinor` BigInt, `cgstMinor` BigInt, `sgstMinor` BigInt, `totalMinor` BigInt, `snapshotJson` Json, `finalizedByUserId` UUID, `finalizedAt` DateTime | `@@unique([billId, revisionNumber])` |
| `Payment` | `id` UUID, `restaurantId` UUID, `billId` UUID, `billRevisionId` UUID, `status` (`EFFECTIVE`/`UNCERTAIN`/`FAILED`/`REVERSED`), `method` (`CASH`/`UPI_EXTERNAL`/`CARD_EXTERNAL`), `amountMinor` BigInt, `cashTenderMinor` BigInt?, `changeMinor` BigInt?, `externalReference` String?, `recordedByUserId` UUID, `recordedAt` DateTime, `reversedByUserId` UUID?, `reversedAt` DateTime?, `reversalReason` String? | **Partial unique index:** `ON payments(bill_id) WHERE status = 'EFFECTIVE'` (`G04-REQ-10`), **Partial unique index:** `ON payments(bill_id) WHERE status = 'UNCERTAIN'` (`G05-REQ-06`), `CHECK (amount_minor > 0)` |
| `Receipt` | `id` UUID, `restaurantId` UUID, `billId` UUID, `paymentId` UUID, `receiptNumber` String, `status` (`EFFECTIVE`/`REVERSED`), `snapshotJson` Json, `issuedAt` DateTime | `@@unique([paymentId])`, `@@unique([restaurantId, receiptNumber])` |
| `ExceptionRecord` | `id` UUID, `restaurantId` UUID, `sessionId` UUID?, `resourceType` String, `resourceId` UUID, `exceptionType` String, `status` (`OPEN`/`RESOLVED`), `reason` String, `actorId` UUID, `resolvedByUserId` UUID?, `resolvedAt` DateTime?, `details` Json, `createdAt` DateTime | `@@index([restaurantId, status, createdAt])` |

### 3.6 Outbox & Idempotency (`M2B`–`M2D`)
| Model | Key Fields & Types | Constraints & Indexes |
| --- | --- | --- |
| `OperationalEvent` | `id` UUID, `restaurantId` UUID, `eventType` String, `aggregateType` String, `aggregateId` UUID, `aggregateVersion` Int, `payload` Json, `actorType` AuditActorType, `actorId` UUID?, `occurredAt` DateTime | `@@index([aggregateId, occurredAt])` |
| `EventOutbox` | `id` UUID, `eventId` UUID, `status` (`PENDING`/`LEASED`/`SENT`/`FAILED`), `attempts` Int, `nextAttemptAt` DateTime, `leaseUntil` DateTime?, `publishedAt` DateTime?, `lastError` String? | `@@unique([eventId])`, `@@index([status, nextAttemptAt])` |
| `IdempotencyRecord` | `id` UUID, `actorScope` String, `operation` String, `idempotencyKey` String, `requestHash` String, `responseStatus` Int, `responseBody` Json, `createdAt` DateTime, `expiresAt` DateTime | `@@unique([actorScope, operation, idempotencyKey])` |

---

## 4. Additive Migration & Seed Strategy

- **Migration Sequence (`R01` Corrected):**
  1. `m2a_restaurant_menu_tables_f03`: `DiningArea`, `RestaurantTable`, `MenuCategory`, `MenuItem`, `MenuVariant`, `ModifierGroup`, `ModifierOption`, `Restaurant` tax columns, `KitchenStaffAssignment` `F-03` composite FKs (inspecting existing records before backfill; fail if cross-restaurant mismatch).
  2. `m2b_sessions_guest_credentials_bill`: `DiningSession`, `WaiterAssignment`, `GuestCredential`, `IdempotencyRecord`, `OperationalEvent`, `EventOutbox`, `AuditActorType.GUEST`, and minimum `Bill` persistence.
  3. `m2c_orders_tasks_bill_items`: `Order`, `OrderItem`, `OrderItemModifier`, `KitchenTask` persistence, and `BillItem` persistence.
  4. `m2d_service_requests_exceptions`: `ServiceRequest`, `ExceptionRecord` (`B-R07`: introduced before blocked preparation in `M2D` and payment uncertainty in `M2E`).
  5. `m2e_billing_revisions_payments_receipts`: `BillRevision` (partial unique `CURRENT` per bill), `Payment`, `Receipt`.
  6. `m2f_adjustments_and_corrections`: `BillAdjustment` and payment-method correction history.
- **Seed Strategy (`apps/api/src/database/seed.ts`):** Ramanam demo seed (guarded by `DEMO_SEED_ENABLED=true`, non-production DB allowlist) with 2 `DiningArea`s ("Main Hall", "Courtyard"), 8 `RestaurantTable`s (`T1`–`T8` with deterministic dev `qrIdentifier`s), 4 `KitchenStation`s (`Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages`), and 106 source-derived menu items with modifier groups/options.
- **Retention:** Zero hard deletes for `DiningSession`, `Order`, `OrderItem`, `KitchenTask`, `Bill`, `BillRevision`, `BillAdjustment`, `Payment`, `Receipt`, `ExceptionRecord`, or `AuditLog`. Menu items/tables/areas use `archivedAt` or `active = false`.
