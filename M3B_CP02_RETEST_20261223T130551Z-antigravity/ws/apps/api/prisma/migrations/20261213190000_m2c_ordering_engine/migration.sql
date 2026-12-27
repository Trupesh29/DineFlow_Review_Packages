-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('QR', 'POS');

-- CreateEnum
CREATE TYPE "OrderDecisionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED');

-- CreateEnum
CREATE TYPE "KitchenTaskStatus" AS ENUM ('QUEUED', 'PREPARING', 'READY', 'CANCELLED');

-- CreateIndex (composite uniqueness for same-restaurant FKs)
CREATE UNIQUE INDEX "guest_credentials_id_restaurant_id_key" ON "guest_credentials"("id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "bills_id_restaurant_id_key" ON "bills"("id", "restaurant_id");

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "display_number" TEXT NOT NULL,
    "source" "OrderSource" NOT NULL,
    "submitted_by_guest_id" TEXT,
    "submitted_by_staff_id" TEXT,
    "decision_status" "OrderDecisionStatus" NOT NULL DEFAULT 'PENDING',
    "decided_by_user_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_reason" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "orders_source_actor_chk" CHECK (
        ("source" = 'QR' AND "submitted_by_guest_id" IS NOT NULL AND "submitted_by_staff_id" IS NULL)
        OR ("source" = 'POS' AND "submitted_by_staff_id" IS NOT NULL AND "submitted_by_guest_id" IS NULL)
    )
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "station_id" TEXT NOT NULL,
    "name_snapshot" TEXT NOT NULL,
    "variant_id" TEXT,
    "variant_name_snapshot" TEXT,
    "quantity" INTEGER NOT NULL,
    "quoted_unit_price_minor" BIGINT NOT NULL,
    "accepted_unit_price_minor" BIGINT,
    "accepted_line_amount_minor" BIGINT,
    "pricing_version_snapshot" INTEGER NOT NULL,
    "instructions" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by_user_id" TEXT,
    "cancel_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_items_quantity_chk" CHECK ("quantity" > 0 AND "quantity" <= 50),
    CONSTRAINT "order_items_quoted_price_chk" CHECK ("quoted_unit_price_minor" >= 0),
    CONSTRAINT "order_items_accepted_price_chk" CHECK ("accepted_unit_price_minor" IS NULL OR "accepted_unit_price_minor" >= 0),
    CONSTRAINT "order_items_accepted_line_chk" CHECK ("accepted_line_amount_minor" IS NULL OR "accepted_line_amount_minor" >= 0)
);

-- CreateTable
CREATE TABLE "order_item_modifiers" (
    "id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "modifier_option_id" TEXT NOT NULL,
    "name_snapshot" TEXT NOT NULL,
    "price_delta_minor" BIGINT NOT NULL,

    CONSTRAINT "order_item_modifiers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_item_modifiers_price_delta_chk" CHECK ("price_delta_minor" >= 0)
);

-- CreateTable
CREATE TABLE "kitchen_tasks" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "station_id" TEXT NOT NULL,
    "status" "KitchenTaskStatus" NOT NULL DEFAULT 'QUEUED',
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "blocked_reason" TEXT,
    "blocked_at" TIMESTAMP(3),
    "blocked_by_user_id" TEXT,
    "target_seconds_snapshot" INTEGER NOT NULL,
    "queued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "started_by_user_id" TEXT,
    "ready_at" TIMESTAMP(3),
    "ready_by_user_id" TEXT,
    "served_at" TIMESTAMP(3),
    "served_by_user_id" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kitchen_tasks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kitchen_tasks_target_seconds_chk" CHECK ("target_seconds_snapshot" > 0)
);

-- CreateTable
CREATE TABLE "bill_items" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "bill_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "description_snapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_minor" BIGINT NOT NULL,
    "line_amount_minor" BIGINT NOT NULL,
    "voided_at" TIMESTAMP(3),
    "voided_by_user_id" TEXT,
    "void_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bill_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bill_items_quantity_chk" CHECK ("quantity" > 0),
    CONSTRAINT "bill_items_unit_price_chk" CHECK ("unit_price_minor" >= 0),
    CONSTRAINT "bill_items_line_amount_chk" CHECK ("line_amount_minor" >= 0)
);

-- CreateIndex
CREATE INDEX "orders_session_id_submitted_at_idx" ON "orders"("session_id", "submitted_at");

-- CreateIndex
CREATE INDEX "orders_decision_status_submitted_at_idx" ON "orders"("decision_status", "submitted_at");

-- CreateIndex
CREATE INDEX "orders_restaurant_id_decision_status_submitted_at_idx" ON "orders"("restaurant_id", "decision_status", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_restaurant_id_key" ON "orders"("id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_restaurant_id_display_number_key" ON "orders"("restaurant_id", "display_number");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "order_items_menu_item_id_idx" ON "order_items"("menu_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_id_restaurant_id_key" ON "order_items"("id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_item_modifiers_order_item_id_modifier_option_id_key" ON "order_item_modifiers"("order_item_id", "modifier_option_id");

-- CreateIndex
CREATE UNIQUE INDEX "kitchen_tasks_order_item_id_key" ON "kitchen_tasks"("order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "kitchen_tasks_order_item_id_restaurant_id_key" ON "kitchen_tasks"("order_item_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "kitchen_tasks_station_id_status_queued_at_idx" ON "kitchen_tasks"("station_id", "status", "queued_at");

-- CreateIndex
CREATE INDEX "kitchen_tasks_restaurant_id_status_queued_at_idx" ON "kitchen_tasks"("restaurant_id", "status", "queued_at");

-- CreateIndex
CREATE UNIQUE INDEX "bill_items_order_item_id_key" ON "bill_items"("order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "bill_items_order_item_id_restaurant_id_key" ON "bill_items"("order_item_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "bill_items_bill_id_idx" ON "bill_items"("bill_id");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_submitted_by_guest_id_restaurant_id_fkey" FOREIGN KEY ("submitted_by_guest_id", "restaurant_id") REFERENCES "guest_credentials"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_submitted_by_staff_id_restaurant_id_fkey" FOREIGN KEY ("submitted_by_staff_id", "restaurant_id") REFERENCES "users"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_restaurant_id_fkey" FOREIGN KEY ("order_id", "restaurant_id") REFERENCES "orders"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_restaurant_id_fkey" FOREIGN KEY ("menu_item_id", "restaurant_id") REFERENCES "menu_items"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_station_id_restaurant_id_fkey" FOREIGN KEY ("station_id", "restaurant_id") REFERENCES "kitchen_stations"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item_modifiers" ADD CONSTRAINT "order_item_modifiers_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_tasks" ADD CONSTRAINT "kitchen_tasks_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_tasks" ADD CONSTRAINT "kitchen_tasks_order_item_id_restaurant_id_fkey" FOREIGN KEY ("order_item_id", "restaurant_id") REFERENCES "order_items"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_tasks" ADD CONSTRAINT "kitchen_tasks_station_id_restaurant_id_fkey" FOREIGN KEY ("station_id", "restaurant_id") REFERENCES "kitchen_stations"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_bill_id_restaurant_id_fkey" FOREIGN KEY ("bill_id", "restaurant_id") REFERENCES "bills"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_order_item_id_restaurant_id_fkey" FOREIGN KEY ("order_item_id", "restaurant_id") REFERENCES "order_items"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
