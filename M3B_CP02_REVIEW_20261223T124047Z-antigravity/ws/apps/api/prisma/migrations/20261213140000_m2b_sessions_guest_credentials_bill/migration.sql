-- CreateEnum
CREATE TYPE "DiningSessionStatus" AS ENUM ('OPEN', 'CLOSING', 'CLOSED');

-- CreateEnum
CREATE TYPE "DiningSessionClosureOutcome" AS ENUM ('SETTLED', 'NO_CHARGE', 'UNPAID_EXCEPTION');

-- CreateEnum
CREATE TYPE "GuestCredentialStatus" AS ENUM ('PROVISIONAL', 'APPROVED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BillStatus" AS ENUM ('DRAFT', 'FINALIZED', 'SETTLED', 'PAYMENT_UNCERTAIN', 'PAYMENT_REVERSED', 'NO_CHARGE', 'UNPAID_EXCEPTION');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'LEASED', 'SENT', 'FAILED');

-- AlterEnum
ALTER TYPE "AuditActorType" ADD VALUE 'GUEST';

-- CreateTable
CREATE TABLE "dining_sessions" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "guest_count" INTEGER NOT NULL,
    "status" "DiningSessionStatus" NOT NULL DEFAULT 'OPEN',
    "closure_outcome" "DiningSessionClosureOutcome",
    "closure_reason" TEXT,
    "departure_confirmed_at" TIMESTAMP(3),
    "cgst_bps_snapshot" INTEGER NOT NULL,
    "sgst_bps_snapshot" INTEGER NOT NULL,
    "tax_policy_label" TEXT NOT NULL,
    "opened_by_user_id" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkout_started_at" TIMESTAMP(3),
    "closed_by_user_id" TEXT,
    "closed_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dining_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waiter_assignments" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "waiter_id" TEXT NOT NULL,
    "assigned_by_user_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "waiter_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_bootstraps" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "csrf_token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_bootstraps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_credentials" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "bootstrap_id" TEXT,
    "status" "GuestCredentialStatus" NOT NULL DEFAULT 'PROVISIONAL',
    "token_hash" TEXT NOT NULL,
    "csrf_token_hash" TEXT NOT NULL,
    "correlation_ref" TEXT NOT NULL,
    "is_replacement" BOOLEAN NOT NULL DEFAULT false,
    "promotion_authorized_at" TIMESTAMP(3),
    "promotion_expires_at" TIMESTAMP(3),
    "promotion_consumed_at" TIMESTAMP(3),
    "recovery_expires_at" TIMESTAMP(3),
    "approved_by_user_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "revoked_by_user_id" TEXT,
    "revoked_at" TIMESTAMP(3),
    "revoke_reason" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "status" "BillStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal_minor" BIGINT NOT NULL DEFAULT 0,
    "adjustment_minor" BIGINT NOT NULL DEFAULT 0,
    "cgst_minor" BIGINT NOT NULL DEFAULT 0,
    "sgst_minor" BIGINT NOT NULL DEFAULT 0,
    "total_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" TEXT NOT NULL,
    "actor_scope" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "response_status" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operational_events" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "aggregate_type" TEXT NOT NULL,
    "aggregate_id" TEXT NOT NULL,
    "aggregate_version" INTEGER NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "actor_type" "AuditActorType" NOT NULL,
    "actor_id" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operational_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_outbox" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lease_until" TIMESTAMP(3),
    "lease_owner" TEXT,
    "published_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dining_sessions_restaurant_id_status_idx" ON "dining_sessions"("restaurant_id", "status");

-- CreateIndex
CREATE INDEX "dining_sessions_table_id_status_idx" ON "dining_sessions"("table_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "dining_sessions_id_restaurant_id_key" ON "dining_sessions"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "waiter_assignments_session_id_ended_at_idx" ON "waiter_assignments"("session_id", "ended_at");

-- CreateIndex
CREATE INDEX "waiter_assignments_waiter_id_ended_at_idx" ON "waiter_assignments"("waiter_id", "ended_at");

-- CreateIndex
CREATE UNIQUE INDEX "guest_bootstraps_token_hash_key" ON "guest_bootstraps"("token_hash");

-- CreateIndex
CREATE INDEX "guest_bootstraps_session_id_idx" ON "guest_bootstraps"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_bootstraps_id_restaurant_id_key" ON "guest_bootstraps"("id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_credentials_token_hash_key" ON "guest_credentials"("token_hash");

-- CreateIndex
CREATE INDEX "guest_credentials_session_id_status_idx" ON "guest_credentials"("session_id", "status");

-- CreateIndex
CREATE INDEX "guest_credentials_expires_at_idx" ON "guest_credentials"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "bills_session_id_key" ON "bills"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "bills_session_id_restaurant_id_key" ON "bills"("session_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "idempotency_records_expires_at_idx" ON "idempotency_records"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_records_actor_scope_operation_idempotency_key_key" ON "idempotency_records"("actor_scope", "operation", "idempotency_key");

-- CreateIndex
CREATE INDEX "operational_events_aggregate_id_occurred_at_idx" ON "operational_events"("aggregate_id", "occurred_at");

-- CreateIndex
CREATE INDEX "operational_events_restaurant_id_occurred_at_idx" ON "operational_events"("restaurant_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "event_outbox_event_id_key" ON "event_outbox"("event_id");

-- CreateIndex
CREATE INDEX "event_outbox_status_next_attempt_at_idx" ON "event_outbox"("status", "next_attempt_at");

-- AddForeignKey
ALTER TABLE "dining_sessions" ADD CONSTRAINT "dining_sessions_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dining_sessions" ADD CONSTRAINT "dining_sessions_table_id_restaurant_id_fkey" FOREIGN KEY ("table_id", "restaurant_id") REFERENCES "restaurant_tables"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waiter_assignments" ADD CONSTRAINT "waiter_assignments_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waiter_assignments" ADD CONSTRAINT "waiter_assignments_waiter_id_restaurant_id_fkey" FOREIGN KEY ("waiter_id", "restaurant_id") REFERENCES "users"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_bootstraps" ADD CONSTRAINT "guest_bootstraps_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_credentials" ADD CONSTRAINT "guest_credentials_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_credentials" ADD CONSTRAINT "guest_credentials_bootstrap_id_restaurant_id_fkey" FOREIGN KEY ("bootstrap_id", "restaurant_id") REFERENCES "guest_bootstraps"("id", "restaurant_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_events" ADD CONSTRAINT "operational_events_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_outbox" ADD CONSTRAINT "event_outbox_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "operational_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- M2B Partial Unique Indexes & CHECK Constraints
CREATE UNIQUE INDEX "one_active_visit_per_table"
  ON "dining_sessions"("table_id")
  WHERE "status" IN ('OPEN', 'CLOSING');

CREATE UNIQUE INDEX "one_primary_waiter_per_visit"
  ON "waiter_assignments"("session_id")
  WHERE "ended_at" IS NULL;

CREATE UNIQUE INDEX "one_approved_credential_per_session"
  ON "guest_credentials"("session_id")
  WHERE "status" = 'APPROVED';

CREATE UNIQUE INDEX "one_pending_promotion_per_session"
  ON "guest_credentials"("session_id")
  WHERE "status" = 'PROVISIONAL' AND "promotion_authorized_at" IS NOT NULL AND "promotion_consumed_at" IS NULL;

ALTER TABLE "dining_sessions"
  ADD CONSTRAINT "dining_sessions_guest_count_check" CHECK ("guest_count" > 0);

ALTER TABLE "bills"
  ADD CONSTRAINT "bills_nonnegative_amounts_check" CHECK (
    "subtotal_minor" >= 0 AND "adjustment_minor" >= 0 AND "cgst_minor" >= 0 AND "sgst_minor" >= 0 AND "total_minor" >= 0
  );
