-- M2A: Restaurant Domain Foundation & F-03 Same-Restaurant Station Integrity

-- 1. F-03 Pre-Backfill Integrity Guard (abort if any cross-restaurant assignment exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "kitchen_staff_assignments" ksa
    JOIN "users" u ON u."id" = ksa."user_id"
    JOIN "kitchen_stations" ks ON ks."id" = ksa."station_id"
    WHERE u."restaurant_id" <> ks."restaurant_id"
  ) THEN
    RAISE EXCEPTION 'F-03 migration aborted: cross-restaurant kitchen_staff_assignments detected';
  END IF;
END $$;

-- CreateEnum
CREATE TYPE "TableOperationalStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'CLEANING', 'DISABLED');

-- DropForeignKey
ALTER TABLE "kitchen_staff_assignments" DROP CONSTRAINT "kitchen_staff_assignments_station_id_fkey";

-- DropForeignKey
ALTER TABLE "kitchen_staff_assignments" DROP CONSTRAINT "kitchen_staff_assignments_user_id_fkey";

-- AlterTable: safe nullable add -> backfill -> NOT NULL
ALTER TABLE "kitchen_staff_assignments" ADD COLUMN "restaurant_id" TEXT;

UPDATE "kitchen_staff_assignments" ksa
SET "restaurant_id" = ks."restaurant_id"
FROM "kitchen_stations" ks
WHERE ks."id" = ksa."station_id";

ALTER TABLE "kitchen_staff_assignments" ALTER COLUMN "restaurant_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "kitchen_stations" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "restaurants"
ADD COLUMN "demo_cgst_bps" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN "demo_sgst_bps" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN "tax_policy_label" TEXT NOT NULL DEFAULT 'DEMO_NON_FISCAL_5PCT';

-- CreateTable
CREATE TABLE "dining_areas" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dining_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_tables" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "table_number" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "qr_identifier" TEXT NOT NULL,
    "operational_status" "TableOperationalStatus" NOT NULL DEFAULT 'AVAILABLE',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "grid_x" INTEGER,
    "grid_y" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "restaurant_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "station_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_key" TEXT,
    "base_price_minor" BIGINT NOT NULL,
    "prep_target_seconds" INTEGER NOT NULL DEFAULT 900,
    "dietary_tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "available" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMP(3),
    "pricing_version" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_variants" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price_minor" BIGINT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modifier_groups" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "min_select" INTEGER NOT NULL DEFAULT 0,
    "max_select" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modifier_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modifier_options" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price_delta_minor" BIGINT NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modifier_options_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dining_areas_id_restaurant_id_key" ON "dining_areas"("id", "restaurant_id");
CREATE UNIQUE INDEX "dining_areas_restaurant_id_name_key" ON "dining_areas"("restaurant_id", "name");

CREATE UNIQUE INDEX "restaurant_tables_qr_identifier_key" ON "restaurant_tables"("qr_identifier");
CREATE INDEX "restaurant_tables_restaurant_id_area_id_idx" ON "restaurant_tables"("restaurant_id", "area_id");
CREATE UNIQUE INDEX "restaurant_tables_id_restaurant_id_key" ON "restaurant_tables"("id", "restaurant_id");
CREATE UNIQUE INDEX "restaurant_tables_restaurant_id_table_number_key" ON "restaurant_tables"("restaurant_id", "table_number");

CREATE UNIQUE INDEX "menu_categories_id_restaurant_id_key" ON "menu_categories"("id", "restaurant_id");
CREATE UNIQUE INDEX "menu_categories_restaurant_id_name_key" ON "menu_categories"("restaurant_id", "name");

CREATE INDEX "menu_items_restaurant_id_category_id_idx" ON "menu_items"("restaurant_id", "category_id");
CREATE INDEX "menu_items_restaurant_id_station_id_idx" ON "menu_items"("restaurant_id", "station_id");
CREATE UNIQUE INDEX "menu_items_id_restaurant_id_key" ON "menu_items"("id", "restaurant_id");

CREATE UNIQUE INDEX "menu_variants_menu_item_id_name_key" ON "menu_variants"("menu_item_id", "name");
CREATE UNIQUE INDEX "modifier_groups_id_restaurant_id_key" ON "modifier_groups"("id", "restaurant_id");
CREATE UNIQUE INDEX "modifier_groups_menu_item_id_name_key" ON "modifier_groups"("menu_item_id", "name");
CREATE UNIQUE INDEX "modifier_options_group_id_name_key" ON "modifier_options"("group_id", "name");

CREATE INDEX "kitchen_staff_assignments_restaurant_id_idx" ON "kitchen_staff_assignments"("restaurant_id");
CREATE UNIQUE INDEX "kitchen_stations_id_restaurant_id_key" ON "kitchen_stations"("id", "restaurant_id");
CREATE UNIQUE INDEX "users_id_restaurant_id_key" ON "users"("id", "restaurant_id");

-- AddForeignKey
ALTER TABLE "kitchen_staff_assignments" ADD CONSTRAINT "kitchen_staff_assignments_user_id_restaurant_id_fkey" FOREIGN KEY ("user_id", "restaurant_id") REFERENCES "users"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "kitchen_staff_assignments" ADD CONSTRAINT "kitchen_staff_assignments_station_id_restaurant_id_fkey" FOREIGN KEY ("station_id", "restaurant_id") REFERENCES "kitchen_stations"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "dining_areas" ADD CONSTRAINT "dining_areas_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "restaurant_tables" ADD CONSTRAINT "restaurant_tables_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "restaurant_tables" ADD CONSTRAINT "restaurant_tables_area_id_restaurant_id_fkey" FOREIGN KEY ("area_id", "restaurant_id") REFERENCES "dining_areas"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_id_restaurant_id_fkey" FOREIGN KEY ("category_id", "restaurant_id") REFERENCES "menu_categories"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_station_id_restaurant_id_fkey" FOREIGN KEY ("station_id", "restaurant_id") REFERENCES "kitchen_stations"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "menu_variants" ADD CONSTRAINT "menu_variants_menu_item_id_restaurant_id_fkey" FOREIGN KEY ("menu_item_id", "restaurant_id") REFERENCES "menu_items"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "modifier_groups" ADD CONSTRAINT "modifier_groups_menu_item_id_restaurant_id_fkey" FOREIGN KEY ("menu_item_id", "restaurant_id") REFERENCES "menu_items"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "modifier_options" ADD CONSTRAINT "modifier_options_group_id_restaurant_id_fkey" FOREIGN KEY ("group_id", "restaurant_id") REFERENCES "modifier_groups"("id", "restaurant_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Domain CHECK constraints
ALTER TABLE "restaurants"
  ADD CONSTRAINT "restaurants_demo_cgst_bps_check" CHECK ("demo_cgst_bps" >= 0 AND "demo_cgst_bps" <= 5000),
  ADD CONSTRAINT "restaurants_demo_sgst_bps_check" CHECK ("demo_sgst_bps" >= 0 AND "demo_sgst_bps" <= 5000);

ALTER TABLE "restaurant_tables"
  ADD CONSTRAINT "restaurant_tables_capacity_check" CHECK ("capacity" > 0);

ALTER TABLE "menu_items"
  ADD CONSTRAINT "menu_items_base_price_minor_check" CHECK ("base_price_minor" >= 0),
  ADD CONSTRAINT "menu_items_prep_target_seconds_check" CHECK ("prep_target_seconds" > 0);

ALTER TABLE "menu_variants"
  ADD CONSTRAINT "menu_variants_price_minor_check" CHECK ("price_minor" >= 0);

ALTER TABLE "modifier_groups"
  ADD CONSTRAINT "modifier_groups_selection_bounds_check" CHECK ("min_select" >= 0 AND "max_select" >= "min_select");

ALTER TABLE "modifier_options"
  ADD CONSTRAINT "modifier_options_price_delta_minor_check" CHECK ("price_delta_minor" >= 0);
