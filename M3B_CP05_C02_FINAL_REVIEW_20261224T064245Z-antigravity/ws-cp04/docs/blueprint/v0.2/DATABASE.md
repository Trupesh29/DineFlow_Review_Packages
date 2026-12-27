# DineFlow — Logical Database Specification

Draft v0.2. Not a runnable Prisma schema or migration. PostgreSQL proposed; validate implementation against chosen ORM/version. IDs UUID unless a composite key is more natural. `timestamptz` for instants, exact integer minor units (BIGINT with application bounds) for money, integer quantities, boolean flags, explicit enums. All mutable records have created/updated timestamps as relevant. Foreign keys restrictive for financial/history records; archive catalog/staff instead of deleting referenced rows. Avoid cascading historical transactions. Restaurant ownership enforced in service queries and composite FKs where warranted. Single restaurant initially, not a certified multi-tenant boundary.

## Core ER model

```mermaid
erDiagram
 RESTAURANT ||--o{ DINING_AREA : owns
 DINING_AREA ||--o{ RESTAURANT_TABLE : contains
 RESTAURANT_TABLE ||--o{ DINING_SESSION : hosts
 RESTAURANT ||--o{ USER : employs
 DINING_SESSION ||--o{ WAITER_ASSIGNMENT : tracks
 USER ||--o{ WAITER_ASSIGNMENT : assigned
 DINING_SESSION ||--o{ GUEST_SESSION : grants
 RESTAURANT ||--o{ MENU_CATEGORY : owns
 MENU_CATEGORY ||--o{ MENU_ITEM : contains
 KITCHEN_STATION ||--o{ MENU_ITEM : routes
 MENU_ITEM ||--o{ MENU_VARIANT : offers
 DINING_SESSION ||--o{ ORDER : includes
 ORDER ||--|{ ORDER_ITEM : contains
 MENU_ITEM ||--o{ ORDER_ITEM : references
 ORDER_ITEM ||--o{ ORDER_ITEM_MODIFIER : snapshots
 ORDER_ITEM ||--o| KITCHEN_TASK : creates
 KITCHEN_STATION ||--o{ KITCHEN_TASK : handles
 DINING_SESSION ||--o{ SERVICE_REQUEST : includes
 SERVICE_REQUEST ||--o{ SERVICE_ASSIGNMENT : history
 DINING_SESSION ||--o| BILL : consolidates
 BILL ||--o{ BILL_ITEM : contains
 ORDER_ITEM ||--o| BILL_ITEM : charged_as
 BILL ||--o{ BILL_REVISION : snapshots
 BILL ||--o| PAYMENT : settled_by
 BILL ||--o| RECEIPT : issues
```

Cardinality reflects one full settlement and one task per accepted line. Rejected orders have no tasks or bill items. Modifier and variant snapshots retain historical names/prices. Tables below enumerate logical fields; implementation may combine history/event tables deliberately, preserving requirements.

## Data dictionary

### Identity, configuration and access

| Entity | Required fields / constraints |
|---|---|
| restaurants | id PK, name, currency (INR initial), timezone (Asia/Kolkata proposed), brand config, active |
| restaurant_settings | restaurant_id PK/FK, operating_day_cutoff, fiscal_policy_id/version (demo initially), service settings; audited version |
| users | id, restaurant_id, name, normalized login unique per restaurant, password_hash, active, version |
| roles / permissions | id, stable unique key, display_name; permissions defined by server |
| user_roles / role_permissions | composite PK pairs; FKs |
| staff_sessions | id, user_id, token_hash UNIQUE, expires_at, revoked_at, last_seen_at |
| guest_sessions | id, dining_session_id, token_hash UNIQUE, status, expires_at, approved_by/at, revoked_at; partial uniqueness on active APPROVED (revoked credentials explicitly updated, never predicate on now()) |
| receipt_grants | optional, receipt_id, token_hash UNIQUE, expires_at, revoked_at; read-only, separately approved |

### Tables and visits

| Entity | Required fields / constraints |
|---|---|
| dining_areas | id, restaurant_id, name, sort_order, active |
| restaurant_tables | id, area_id, table_number, capacity > 0, qr_identifier UNIQUE opaque public identifier, operational_status, active, version; unique restaurant table number via explicit restaurant_id or scoped model; optional floor coordinates |
| table_status_history | id, table_id, from_status, to_status, actor, occurred_at; activation/deactivation history for occupancy analytics |
| dining_sessions | id, table_id, guest_count > 0, status OPEN/CLOSING/CLOSED, opened_by, opened_at, checkout_started_at, closed_at, closed_by, version; partial unique on table_id for OPEN/CLOSING |
| waiter_assignments | id, session_id, waiter_id, assigned_by, assigned_at, ended_at; at most one primary assignment without ended_at |

### Menu / station configuration

| Entity | Required fields / constraints |
|---|---|
| kitchen_stations | id, restaurant_id, name, active, queue_threshold positive, version |
| kitchen_staff_assignments | user_id, station_id, composite PK; explicit active assignment policy |
| menu_categories | id, restaurant_id, name, sort_order, archived_at |
| menu_items | id, category_id, station_id, name, description, image_key, price_minor >= 0, preparation_target_seconds positive, dietary/allergen fields restaurant-verified, available, archived_at, version |
| menu_variants | id, menu_item_id, name, price_minor >= 0, active, version; absolute variant price, not surcharge |
| modifier_groups | id, menu_item_id, name, min_select >= 0, max_select >= min_select, active |
| modifier_options | id, group_id, name, additional_price_minor >= 0, active |
| availability_history | id, menu_item_id, old/new boolean, actor_id, occurred_at, reason optional |

Catalog archive/deactivate station blocked if it invalidates active menu routing, or requires explicit rerouting of menu items. Existing accepted tasks retain station and target snapshots. No ingredient stock entities.

### Orders, kitchen and service

| Entity | Required fields / constraints |
|---|---|
| orders | id, session_id, source QR/POS, submitted_by_guest_id or staff_id (source-consistent), decision_status, submitted_at, accepted_by/at, rejection/cancel reason, version; stable display number unique per restaurant |
| order_items | id, order_id, menu_item_id, variant_id nullable, name/variant snapshots, qty > 0, quoted_unit_minor, accepted_unit_minor nullable until acceptance, instructions, cancelled_at/by/reason nullable; snapshot price includes modifiers, no double count |
| order_item_modifiers | id, order_item_id, modifier_option_id, name_snapshot, delta_minor; unique option per line in initial model |
| order_status_history | id, order_id, old/new decision, actor, reason, occurred_at |
| kitchen_tasks | id, order_item_id UNIQUE, station_id, target_seconds_snapshot, status, queued_at, started_at, ready_at, served_at, cancelled_at, actor fields, version; status-timestamp constraints |
| service_requests | id, session_id, request_type WATER/NAPKINS/ASSISTANCE/BILL (P0/P1 initial allowlist), status, requested_by_guest/staff, requested_at, claimed_at, completed_at, cancelled_at, escalated_at, current_owner_id nullable, version; partial unique open request per session/type |
| service_assignments | id, request_id, staff_id, assigned_by, claimed_at, ended_at, completion/reassignment reason; one current assignment |
| service_request_history | id, request_id, action, actor, occurred_at, safe details |

A kitchen task covers the whole quantity of one line, not one task per piece. Serving state recorded by service staff on task; do not duplicate independent serving-record truth. Order readiness derived as in TRD.

### Financial records

| Entity | Required fields / constraints |
|---|---|
| bills | id, session_id UNIQUE, status, subtotal_minor, discount_minor, tax_minor, total_minor, currency, version, finalized_revision_id nullable, finalized_at, settled_at |
| bill_items | id, bill_id, order_item_id UNIQUE, description_snapshot, qty, unit_minor, amount_minor, voided_at/by/reason nullable; amount = qty × unit, voided excluded |
| bill_adjustments | id, bill_id, type, amount_minor, reason, authorized_by, created_at; approved policy only, audit all corrections |
| bill_revisions | id, bill_id, revision_number UNIQUE with bill_id, frozen line/adjustment/tax-policy snapshot, totals, finalized_by, finalized_at; immutable |
| payments | id, bill_id UNIQUE (one full settlement), bill_revision_id, method CASH/UPI_EXTERNAL/CARD_EXTERNAL, amount_minor > 0, optional cash_tender_minor/change_minor pair (P20/P22 review; CASH only, exact nonnegative arithmetic), optional safe external reference, recorded_by, recorded_at |
| receipts | id, bill_id UNIQUE, payment_id UNIQUE, receipt_number UNIQUE in restaurant, issued_at, immutable receipt_snapshot |

No partial payments. Zero-total/abandoned visit policy unresolved. No unapproved voids/refunds/reversals. Receipt is a demo transaction record until fiscal review. Use exact arithmetic and bounded amounts; database cached totals reconciled from immutable final revision and active draft lines. Cross-row sum and same-session foreign-key consistency verified transactionally (or explicit composite FKs), not a CHECK referencing other rows.

### Intelligence and operational records

| Entity | Required fields / constraints |
|---|---|
| operational_events | id UUID, restaurant_id, type, aggregate_type/id, aggregate_version or event sequence, occurred_at, safe internal payload, actor_id nullable; append-only |
| event_outbox | id, event_id UNIQUE FK, status PENDING/LEASED/SENT/FAILED, attempts, next_attempt_at, lease_until, published_at, last_error redacted |
| alert_rules | id, restaurant_id, rule_key unique per scope, threshold_seconds/count, severity, enabled, revision |
| alerts | id, rule_id, target_type/id, status, detected_at, acknowledged_at/by, resolved_at, evidence snapshot; partial unique active rule/target condition |
| audit_logs | id, restaurant_id, actor_type/id, action, target_type/id, occurred_at, request_id, redacted changes, reason; append-only |
| idempotency_keys | actor_scope + operation + key UNIQUE, request_hash, resource_id, response_status, safe response snapshot or reconstruction policy, created_at, expires_at |
| feedback | optional id, session_id UNIQUE, rating 1–5, comment, created_at; no mandatory personal info |

Idempotency record committed with business effect; same key+hash returns original result, different payload gives 409. Retention must cover retry window; never rely on short TTL for financial uniqueness. Expiry cleanup does not permit double settlement. Actor scope derived server-side; credential revocation still blocks unauthorized replay.

## Critical indexes and constraints

Use primary/foreign keys, NOT NULL, enums, quantity/money bounds and unique constraints. Proposed SQL illustration (adapt names/types in migration):

```sql
CREATE UNIQUE INDEX one_active_visit_per_table
ON dining_sessions(table_id) WHERE status IN ('OPEN','CLOSING');
CREATE UNIQUE INDEX one_primary_waiter_per_visit
ON waiter_assignments(session_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX one_open_request_per_type
ON service_requests(session_id, request_type)
WHERE status IN ('REQUESTED','CLAIMED','IN_PROGRESS');
CREATE UNIQUE INDEX one_active_alert
ON alerts(rule_id, target_type, target_id)
WHERE status IN ('OPEN','ACKNOWLEDGED');
```

Add indexes on orders(session_id, submitted_at), orders(decision_status, submitted_at), tasks(station_id,status,queued_at), requests(current_owner_id,status,requested_at), payments(recorded_at), sessions(opened_at/closed_at), outbox(status,next_attempt_at), events(aggregate_id,occurred_at), and FK columns where needed. Evaluate actual query plans; not every suggested index is necessary. Use migration SQL for constraints not representable in selected Prisma version. Consistent locking/transaction policy in ARCHITECTURE.md. Validate all constraints in real PostgreSQL tests, not SQLite-only substitutes.

## Migration, seed and lifecycle

Version schema/migrations in Git, apply clean DB migration in CI, no destructive reset outside disposable environment. Seed labeled fictional restaurant, 3–4 stations, ~8–12 tables, menu, role accounts and optional controlled scenario history; never hardcode real credentials or mix demo data into production. Reset demo via explicit environment guard. Store UTC instants; reports use restaurant business-day boundaries. Retention and backup/restore policy subject to review. No hard delete of accepted orders/payments/audit; archive nonfinancial configuration, redact personal data according to approved retention obligations. Verify backups by actual restore. This file is a logical draft, not evidence of implemented schema.


## v0.2 data-review notes

Bill request is one service request of type BILL, visible in cashier queue; begin-checkout completes it in the same transaction. Do not add a competing bill-request status column. Extra cutlery and clear table are proposed additional request types only after allowlist approval; P1 may reuse ASSISTANCE with structured reason, not freeform unvalidated enum. Optional shift scheduling and employee ranking have no schema in release scope. Floor coordinates are simple bounded grid slots per dining area, not geometry editor; validate nonoverlap. Historical occupancy requires a recorded initial status and active/config changes from the start of collection. For proposed cash tender/change: tender >= total, change = tender − total, payment amount remains exact finalized total; no tender/change for external methods. Do not enable reconciliation, financial reversals or Day Close mutation until policies and schema reviewed. Receipt grant optional G03, no live session privileges.
