-- M2F Exception Management, Financial Adjustments & Payment-Method Corrections (Additive)

CREATE TYPE "BillAdjustmentType" AS ENUM ('PRE_PREP_CANCEL', 'POST_PREP_WAIVER', 'SERVED_WAIVER');
CREATE TYPE "ExceptionStatus" AS ENUM ('OPEN', 'RESOLVED');
CREATE TYPE "ExceptionType" AS ENUM (
  'BLOCKED_PREPARATION',
  'POST_PREP_CANCELLATION',
  'SERVED_WAIVER',
  'PAYMENT_UNCERTAINTY',
  'SETTLEMENT_REVERSAL',
  'PAYMENT_METHOD_CORRECTION',
  'UNPAID_DEPARTURE'
);

ALTER TABLE "kitchen_tasks"
  ADD COLUMN "unblocked_at" TIMESTAMP(3),
  ADD COLUMN "unblocked_by_user_id" TEXT,
  ADD COLUMN "cancelled_by_user_id" TEXT;

ALTER TABLE "payments"
  ADD COLUMN "resolved_by_user_id" TEXT,
  ADD COLUMN "resolved_at" TIMESTAMP(3);

ALTER TABLE "bill_items"
  ADD CONSTRAINT "bill_items_id_restaurant_id_key" UNIQUE ("id", "restaurant_id");

CREATE TABLE "bill_adjustments" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "bill_id" TEXT NOT NULL,
  "bill_item_id" TEXT NOT NULL,
  "adjustment_type" "BillAdjustmentType" NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "reason" TEXT NOT NULL,
  "adjusted_by_user_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "bill_adjustments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bill_adjustments_amount_positive" CHECK ("amount_minor" > 0),
  CONSTRAINT "bill_adjustments_bill_item_id_key" UNIQUE ("bill_item_id"),
  CONSTRAINT "bill_adjustments_bill_item_id_restaurant_id_key" UNIQUE ("bill_item_id", "restaurant_id"),
  CONSTRAINT "bill_adjustments_restaurant_id_fkey"
    FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bill_adjustments_bill_id_restaurant_id_fkey"
    FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bill_adjustments_bill_item_id_restaurant_id_fkey"
    FOREIGN KEY ("bill_item_id", "restaurant_id") REFERENCES "bill_items"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "bill_adjustments_bill_id_created_at_idx" ON "bill_adjustments"("bill_id", "created_at");
CREATE INDEX "bill_adjustments_restaurant_id_created_at_idx" ON "bill_adjustments"("restaurant_id", "created_at");

CREATE TABLE "exception_records" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "session_id" TEXT,
  "resource_type" TEXT NOT NULL,
  "resource_id" TEXT NOT NULL,
  "exception_type" "ExceptionType" NOT NULL,
  "status" "ExceptionStatus" NOT NULL DEFAULT 'OPEN',
  "reason" TEXT NOT NULL,
  "reported_by_user_id" TEXT NOT NULL,
  "reported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_by_user_id" TEXT,
  "resolved_at" TIMESTAMP(3),
  "outcome" TEXT,
  "details_json" JSONB,

  CONSTRAINT "exception_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "exception_records_restaurant_id_fkey"
    FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "exception_records_session_id_restaurant_id_fkey"
    FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exception_records_restaurant_id_status_reported_at_idx" ON "exception_records"("restaurant_id", "status", "reported_at");
CREATE INDEX "exception_records_session_id_reported_at_idx" ON "exception_records"("session_id", "reported_at");
CREATE INDEX "exception_records_resource_type_resource_id_status_idx" ON "exception_records"("resource_type", "resource_id", "status");

CREATE TABLE "payment_method_corrections" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "bill_id" TEXT NOT NULL,
  "payment_id" TEXT NOT NULL,
  "previous_method" "PaymentMethod" NOT NULL,
  "corrected_method" "PaymentMethod" NOT NULL,
  "reason" TEXT NOT NULL,
  "corrected_by_user_id" TEXT NOT NULL,
  "corrected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "payment_method_corrections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_method_corrections_method_changed" CHECK ("previous_method" <> "corrected_method"),
  CONSTRAINT "payment_method_corrections_restaurant_id_fkey"
    FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_method_corrections_bill_id_restaurant_id_fkey"
    FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_method_corrections_payment_id_bill_id_restaurant_id_fkey"
    FOREIGN KEY ("payment_id", "bill_id", "restaurant_id") REFERENCES "payments"("id", "bill_id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "payment_method_corrections_payment_id_corrected_at_idx" ON "payment_method_corrections"("payment_id", "corrected_at");
CREATE INDEX "payment_method_corrections_bill_id_corrected_at_idx" ON "payment_method_corrections"("bill_id", "corrected_at");
