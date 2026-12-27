-- CreateEnum
CREATE TYPE "MenuItemPricingStatus" AS ENUM ('FIXED', 'PRICE_REQUIRED');

-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN "tagline" TEXT;

-- AlterTable
ALTER TABLE "menu_items"
  ADD COLUMN "external_key" TEXT,
  ADD COLUMN "pricing_status" "MenuItemPricingStatus" NOT NULL DEFAULT 'FIXED',
  ADD COLUMN "source_price_type" TEXT NOT NULL DEFAULT 'FIXED',
  ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "menu_items_restaurant_id_external_key_key" ON "menu_items"("restaurant_id", "external_key");

-- CheckConstraint: PRICE_REQUIRED items cannot be marked available
ALTER TABLE "menu_items"
  ADD CONSTRAINT "menu_items_price_required_not_available_chk"
  CHECK ("pricing_status" <> 'PRICE_REQUIRED' OR "available" = false);
