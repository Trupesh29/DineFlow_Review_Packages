-- M2E: Billing Revisions, Manual Payments & Immutable Receipts

CREATE TYPE "BillRevisionStatus" AS ENUM ('CURRENT', 'SUPERSEDED');
CREATE TYPE "PaymentStatus" AS ENUM ('EFFECTIVE', 'UNCERTAIN', 'FAILED', 'REVERSED');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI_EXTERNAL', 'CARD_EXTERNAL');
CREATE TYPE "ReceiptStatus" AS ENUM ('EFFECTIVE', 'REVERSED');

ALTER TABLE "bills"
  ADD COLUMN "current_revision_id" TEXT;

CREATE UNIQUE INDEX "bills_current_revision_id_key" ON "bills"("current_revision_id");
CREATE UNIQUE INDEX "bills_current_revision_id_id_restaurant_id_key" ON "bills"("current_revision_id", "id", "restaurant_id");

CREATE TABLE "bill_revisions" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "bill_id" TEXT NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "status" "BillRevisionStatus" NOT NULL DEFAULT 'CURRENT',
  "subtotal_minor" BIGINT NOT NULL,
  "adjustment_minor" BIGINT NOT NULL DEFAULT 0,
  "cgst_minor" BIGINT NOT NULL,
  "sgst_minor" BIGINT NOT NULL,
  "total_minor" BIGINT NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "finalized_by_user_id" TEXT NOT NULL,
  "finalized_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "bill_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bill_revisions_revision_number_chk" CHECK ("revision_number" >= 1),
  CONSTRAINT "bill_revisions_amounts_nonneg_chk" CHECK (
    "subtotal_minor" >= 0 AND
    "adjustment_minor" >= 0 AND
    "cgst_minor" >= 0 AND
    "sgst_minor" >= 0 AND
    "total_minor" >= 0
  )
);

CREATE UNIQUE INDEX "bill_revisions_bill_id_revision_number_key" ON "bill_revisions"("bill_id", "revision_number");
CREATE UNIQUE INDEX "bill_revisions_id_bill_id_restaurant_id_key" ON "bill_revisions"("id", "bill_id", "restaurant_id");
CREATE INDEX "bill_revisions_restaurant_id_finalized_at_idx" ON "bill_revisions"("restaurant_id", "finalized_at");
CREATE UNIQUE INDEX "bill_revisions_one_current_per_bill" ON "bill_revisions"("bill_id") WHERE "status" = 'CURRENT';

ALTER TABLE "bill_revisions"
  ADD CONSTRAINT "bill_revisions_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bill_revisions"
  ADD CONSTRAINT "bill_revisions_bill_id_restaurant_id_fkey"
  FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bills"
  ADD CONSTRAINT "bills_current_revision_id_id_restaurant_id_fkey"
  FOREIGN KEY ("current_revision_id", "id", "restaurant_id") REFERENCES "bill_revisions"("id", "bill_id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payments" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "bill_id" TEXT NOT NULL,
  "bill_revision_id" TEXT NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'EFFECTIVE',
  "method" "PaymentMethod" NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "cash_tender_minor" BIGINT,
  "change_minor" BIGINT,
  "external_reference" TEXT,
  "recorded_by_user_id" TEXT NOT NULL,
  "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reversed_by_user_id" TEXT,
  "reversed_at" TIMESTAMP(3),
  "reversal_reason" TEXT,

  CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payments_amount_positive_chk" CHECK ("amount_minor" > 0),
  CONSTRAINT "payments_cash_tender_change_chk" CHECK (
    ("method" = 'CASH' AND "cash_tender_minor" IS NOT NULL AND "change_minor" IS NOT NULL AND "cash_tender_minor" >= "amount_minor" AND "change_minor" = "cash_tender_minor" - "amount_minor")
    OR
    ("method" <> 'CASH' AND "cash_tender_minor" IS NULL AND "change_minor" IS NULL)
  )
);

CREATE UNIQUE INDEX "payments_id_bill_id_restaurant_id_key" ON "payments"("id", "bill_id", "restaurant_id");
CREATE INDEX "payments_restaurant_id_recorded_at_idx" ON "payments"("restaurant_id", "recorded_at");
CREATE INDEX "payments_bill_id_recorded_at_idx" ON "payments"("bill_id", "recorded_at");
CREATE UNIQUE INDEX "payments_one_effective_per_bill" ON "payments"("bill_id") WHERE "status" = 'EFFECTIVE';
CREATE UNIQUE INDEX "payments_one_uncertain_per_bill" ON "payments"("bill_id") WHERE "status" = 'UNCERTAIN';

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_bill_id_restaurant_id_fkey"
  FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_bill_revision_id_bill_id_restaurant_id_fkey"
  FOREIGN KEY ("bill_revision_id", "bill_id", "restaurant_id") REFERENCES "bill_revisions"("id", "bill_id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "receipts" (
  "id" TEXT NOT NULL,
  "restaurant_id" TEXT NOT NULL,
  "bill_id" TEXT NOT NULL,
  "payment_id" TEXT NOT NULL,
  "receipt_number" TEXT NOT NULL,
  "status" "ReceiptStatus" NOT NULL DEFAULT 'EFFECTIVE',
  "snapshot_json" JSONB NOT NULL,
  "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "receipts_payment_id_key" ON "receipts"("payment_id");
CREATE UNIQUE INDEX "receipts_payment_id_bill_id_restaurant_id_key" ON "receipts"("payment_id", "bill_id", "restaurant_id");
CREATE UNIQUE INDEX "receipts_restaurant_id_receipt_number_key" ON "receipts"("restaurant_id", "receipt_number");
CREATE INDEX "receipts_bill_id_issued_at_idx" ON "receipts"("bill_id", "issued_at");

ALTER TABLE "receipts"
  ADD CONSTRAINT "receipts_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "receipts"
  ADD CONSTRAINT "receipts_bill_id_restaurant_id_fkey"
  FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "receipts"
  ADD CONSTRAINT "receipts_payment_id_bill_id_restaurant_id_fkey"
  FOREIGN KEY ("payment_id", "bill_id", "restaurant_id") REFERENCES "payments"("id", "bill_id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
